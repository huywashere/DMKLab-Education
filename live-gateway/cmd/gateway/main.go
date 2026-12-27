package main

import (
	"context"
	"crypto/subtle"
	"encoding/json"
	"log"
	"net/http"
	"os"
	"os/signal"
	"slices"
	"syscall"
	"time"

	"github.com/gorilla/websocket"
	"github.com/huywashere/dmklab-live-gateway/internal/aggregator"
	"github.com/huywashere/dmklab-live-gateway/internal/auth"
	"github.com/huywashere/dmklab-live-gateway/internal/config"
	"github.com/huywashere/dmklab-live-gateway/internal/hub"
)

var startTime = time.Now()

// newUpgrader chỉ nhận kết nối từ các trang trong danh sách; danh sách trống thì dùng mặc định của gorilla
// (Origin phải cùng tên miền với gateway). Trước đây nhận mọi trang, nên trang lạ cũng mở được kết nối.
func newUpgrader(allowedOrigins []string) websocket.Upgrader {
	u := websocket.Upgrader{ReadBufferSize: 1024, WriteBufferSize: 1024}
	if len(allowedOrigins) > 0 {
		u.CheckOrigin = func(r *http.Request) bool { return slices.Contains(allowedOrigins, r.Header.Get("Origin")) }
	}
	return u
}

// authenticate: tin đầu tiên phải là {"type":"AUTH","token":"<access token>"} trong 10 giây.
// Token không đi qua URL để không lọt vào log truy cập của nginx.
func authenticate(ctx context.Context, conn *websocket.Conn, v *auth.Verifier) (auth.Identity, error) {
	conn.SetReadLimit(8192)
	_ = conn.SetReadDeadline(time.Now().Add(10 * time.Second))
	var msg struct {
		Type  string `json:"type"`
		Token string `json:"token"`
	}
	if err := conn.ReadJSON(&msg); err != nil || msg.Type != "AUTH" {
		return auth.Identity{}, auth.ErrUnauthorized
	}
	ctx, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()
	return v.Verify(ctx, msg.Token)
}

// newWSHandler: chỉ người đã đăng nhập mới vào được; id người dùng lấy từ backend, không lấy từ URL
// (trước đây ai cũng tự đặt userId và gửi tiến độ học thay người khác).
func newWSHandler(upgrader websocket.Upgrader, roomHub *hub.RoomHub, verifier *auth.Verifier) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		conn, err := upgrader.Upgrade(w, r, nil)
		if err != nil {
			log.Printf("[WS_UPGRADE_ERR] Failed to upgrade WebSocket: %v", err)
			return
		}
		id, err := authenticate(r.Context(), conn, verifier)
		if err != nil {
			_ = conn.WriteControl(websocket.CloseMessage,
				websocket.FormatCloseMessage(4401, "unauthorized"), time.Now().Add(time.Second))
			_ = conn.Close()
			return
		}
		_ = conn.WriteJSON(hub.OutboundMessage{Type: "AUTH_OK"})

		client := &hub.Client{Hub: roomHub, Conn: conn, Send: make(chan []byte, 256), UserID: id.UserID}
		roomHub.RegisterClient(client)
		if lessonID := r.URL.Query().Get("lessonId"); lessonID != "" {
			roomHub.JoinRoom(client, lessonID)
		}
		// Hết hạn token (tối đa 1 giờ): đóng, client kết nối lại với token mới và được kiểm tra lại.
		time.AfterFunc(time.Until(id.Expires), func() { _ = conn.Close() })

		go client.WritePump()
		go client.ReadPump()
	}
}

func main() {
	log.Println("==================================================================")
	log.Println(" DMKLab Education - Live Gateway & Heartbeat Aggregator (Golang) ")
	log.Println(" High-Concurrency WebSocket Hub + Write-Behind Progress Cache     ")
	log.Println("==================================================================")

	cfg := config.LoadConfig()

	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()

	// 1. Initialize Aggregator & RoomHub
	agg := aggregator.NewHeartbeatAggregator(cfg)
	agg.StartFlushTicker(ctx)

	roomHub := hub.NewRoomHub(agg)
	go roomHub.Run()

	// 2. HTTP & WebSocket Routes
	mux := http.NewServeMux()

	// WebSocket Gateway: /ws or /api/v1/live/ws
	verifier := &auth.Verifier{MeURL: cfg.BackendMeURL, Client: &http.Client{Timeout: 5 * time.Second}}
	handleWS := newWSHandler(newUpgrader(cfg.AllowedOrigins), roomHub, verifier)

	mux.HandleFunc("/ws", handleWS)
	mux.HandleFunc("/api/v1/live/ws", handleWS)

	// GET /health
	mux.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		hubStats := roomHub.GetStats()
		aggStats := agg.GetStats()

		res := map[string]interface{}{
			"status":            "UP",
			"service":           "dmklab-live-gateway",
			"language":          "Golang 1.23 / 1.27",
			"uptime":            time.Since(startTime).String(),
			"webSocketStats":    hubStats,
			"writeBehindCache":  aggStats,
			"backendSyncTarget": cfg.BackendSyncURL,
		}
		_ = json.NewEncoder(w).Encode(res)
	})

	// GET /stats
	mux.HandleFunc("/stats", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]interface{}{
			"hub":        roomHub.GetStats(),
			"aggregator": agg.GetStats(),
		})
	})

	// GET /api/v1/live/presence?lessonId=...
	mux.HandleFunc("/api/v1/live/presence", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Access-Control-Allow-Origin", "*")

		lessonID := r.URL.Query().Get("lessonId")
		count := roomHub.GetPresence(lessonID)

		_ = json.NewEncoder(w).Encode(map[string]interface{}{
			"lessonId":       lessonID,
			"activeStudents": count,
			"timestamp":      time.Now().UTC(),
		})
	})

	// POST /api/v1/live/flush
	mux.HandleFunc("/api/v1/live/flush", func(w http.ResponseWriter, r *http.Request) {
		// Chỉ dịch vụ nội bộ (có INTERNAL_API_KEY) được ép đẩy tiến độ về backend.
		key := r.Header.Get("X-Internal-Api-Key")
		if r.Method != http.MethodPost || cfg.InternalAPIKey == "" ||
			subtle.ConstantTimeCompare([]byte(key), []byte(cfg.InternalAPIKey)) != 1 {
			http.Error(w, "forbidden", http.StatusForbidden)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		count := agg.Flush(r.Context())
		_ = json.NewEncoder(w).Encode(map[string]interface{}{
			"flushedCount": count,
			"message":      "Write-Behind cache flushed successfully to backend.",
		})
	})

	server := &http.Server{
		Addr:         ":" + cfg.Port,
		Handler:      mux,
		ReadTimeout:  15 * time.Second,
		WriteTimeout: 15 * time.Second,
	}

	go func() {
		log.Printf("[LIVE_GATEWAY] Listening on http://localhost:%s (WS: ws://localhost:%s/ws)", cfg.Port, cfg.Port)
		if err := server.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Fatalf("[FATAL] HTTP server error: %v", err)
		}
	}()

	// 3. Graceful Shutdown
	stopChan := make(chan os.Signal, 1)
	signal.Notify(stopChan, os.Interrupt, syscall.SIGTERM)

	<-stopChan
	log.Println("\n[SHUTDOWN] Received termination signal, shutting down Live Gateway...")

	cancel()

	// Final flush before exit
	agg.Flush(context.Background())

	shutdownCtx, shutdownCancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer shutdownCancel()

	_ = server.Shutdown(shutdownCtx)
	log.Println("[SHUTDOWN] Live Gateway stopped cleanly.")
}
