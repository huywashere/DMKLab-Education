package main

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/gorilla/websocket"
	"github.com/huywashere/dmklab-live-gateway/internal/aggregator"
	"github.com/huywashere/dmklab-live-gateway/internal/auth"
	"github.com/huywashere/dmklab-live-gateway/internal/config"
	"github.com/huywashere/dmklab-live-gateway/internal/hub"
)

const origin = "https://dmklab.test"

// fakeBackend: /me nhận đúng một token; /sync ghi lại lô tiến độ gateway gửi về.
func fakeBackend(t *testing.T, synced chan<- string) *httptest.Server {
	return httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/me":
			if r.Header.Get("Authorization") != "Bearer good-token" {
				w.WriteHeader(http.StatusUnauthorized)
				return
			}
			_, _ = io.WriteString(w, `{"success":true,"data":{"id":"student-42"}}`)
		case "/sync":
			b, _ := io.ReadAll(r.Body)
			synced <- string(b)
		}
	}))
}

func startGateway(t *testing.T, backend string) (*httptest.Server, *aggregator.HeartbeatAggregator) {
	agg := aggregator.NewHeartbeatAggregator(&config.Config{BackendSyncURL: backend + "/sync"})
	h := hub.NewRoomHub(agg)
	go h.Run()
	v := &auth.Verifier{MeURL: backend + "/me", Client: &http.Client{Timeout: 2 * time.Second}}
	srv := httptest.NewServer(newWSHandler(newUpgrader([]string{origin}), h, v))
	t.Cleanup(srv.Close)
	return srv, agg
}

func dial(t *testing.T, srv *httptest.Server, from string) (*websocket.Conn, *http.Response, error) {
	url := "ws" + strings.TrimPrefix(srv.URL, "http") + "/ws"
	return websocket.DefaultDialer.Dial(url, http.Header{"Origin": {from}})
}

func readType(t *testing.T, c *websocket.Conn) (string, error) {
	_ = c.SetReadDeadline(time.Now().Add(3 * time.Second))
	var m struct {
		Type string `json:"type"`
	}
	err := c.ReadJSON(&m)
	return m.Type, err
}

func TestAuthenticatedHeartbeatIsRecordedUnderBackendUserID(t *testing.T) {
	synced := make(chan string, 1)
	backend := fakeBackend(t, synced)
	defer backend.Close()
	srv, agg := startGateway(t, backend.URL)

	c, _, err := dial(t, srv, origin)
	if err != nil {
		t.Fatal(err)
	}
	defer c.Close()
	_ = c.WriteJSON(map[string]string{"type": "AUTH", "token": "good-token"})
	if typ, err := readType(t, c); err != nil || typ != "AUTH_OK" {
		t.Fatalf("want AUTH_OK, got %q %v", typ, err)
	}
	// Client không còn tự khai userId được: mọi trường lạ đều bị bỏ qua.
	_ = c.WriteJSON(map[string]any{"type": "HEARTBEAT", "lessonId": "lesson-1", "positionSeconds": 30, "userId": "victim"})
	if typ, err := readType(t, c); err != nil || typ != "HEARTBEAT_ACK" {
		t.Fatalf("want HEARTBEAT_ACK, got %q %v", typ, err)
	}
	agg.Flush(context.Background())
	select {
	case body := <-synced:
		var p struct {
			Records []aggregator.HeartbeatRecord `json:"records"`
		}
		if err := json.Unmarshal([]byte(body), &p); err != nil || len(p.Records) != 1 || p.Records[0].UserID != "student-42" {
			t.Fatalf("progress must be saved for the authenticated user only, got %s", body)
		}
	case <-time.After(3 * time.Second):
		t.Fatal("batch was not sent to backend")
	}
}

func TestConnectionWithoutValidAuthIsClosed(t *testing.T) {
	backend := fakeBackend(t, make(chan string, 1))
	defer backend.Close()
	srv, _ := startGateway(t, backend.URL)

	cases := map[string]any{
		"wrong token":       map[string]string{"type": "AUTH", "token": "stolen-or-expired"},
		"no auth first":     map[string]any{"type": "HEARTBEAT", "lessonId": "lesson-1", "positionSeconds": 30},
		"empty token":       map[string]string{"type": "AUTH"},
		"chat before auth":  map[string]string{"type": "CHAT", "lessonId": "lesson-1", "text": "hi"},
	}
	for name, first := range cases {
		c, _, err := dial(t, srv, origin)
		if err != nil {
			t.Fatalf("%s: %v", name, err)
		}
		_ = c.WriteJSON(first)
		_, err = readType(t, c)
		if !websocket.IsCloseError(err, 4401) {
			t.Errorf("%s: want close 4401, got %v", name, err)
		}
		c.Close()
	}
}

func TestOtherSitesCannotOpenAConnection(t *testing.T) {
	backend := fakeBackend(t, make(chan string, 1))
	defer backend.Close()
	srv, _ := startGateway(t, backend.URL)

	_, res, err := dial(t, srv, "https://evil.example")
	if err == nil || res == nil || res.StatusCode != http.StatusForbidden {
		t.Fatalf("want 403 for a foreign origin, got %v", err)
	}
}
