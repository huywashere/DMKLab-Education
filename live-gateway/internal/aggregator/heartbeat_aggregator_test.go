package aggregator

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/huywashere/dmklab-live-gateway/internal/config"
)

func TestRecordHeartbeatDeduplication(t *testing.T) {
	cfg := &config.Config{
		FlushIntervalSeconds: 60,
		MaxBatchSize:         100,
	}
	agg := NewHeartbeatAggregator(cfg)

	userID := "user-student-123"
	lessonID := "lesson-math-456"

	// Simulate 10 heartbeats sent every 15s by student watching video from 15s to 150s
	for sec := 15; sec <= 150; sec += 15 {
		agg.RecordHeartbeat(HeartbeatRecord{
			UserID:          userID,
			LessonID:        lessonID,
			PositionSeconds: sec,
			DurationSeconds: 180,
			IsCompleted:     sec >= 150,
			LastUpdated:     time.Now(),
		})
	}

	stats := agg.GetStats()
	if stats.HeartbeatsReceived != 10 {
		t.Errorf("Expected 10 received heartbeats, got %d", stats.HeartbeatsReceived)
	}

	// But in pending buffer, there must be only 1 aggregated record!
	if stats.PendingRecords != 1 {
		t.Errorf("Expected 1 deduplicated record in buffer, got %d", stats.PendingRecords)
	}

	// Flush and inspect the single record
	flushedCount := agg.Flush(context.Background())
	if flushedCount != 1 {
		t.Errorf("Expected 1 flushed record, got %d", flushedCount)
	}

	afterStats := agg.GetStats()
	if afterStats.BatchesFlushed != 1 {
		t.Errorf("Expected 1 batch flushed, got %d", afterStats.BatchesFlushed)
	}
	if afterStats.DatabaseWritesSaved != 9 {
		t.Errorf("Expected 9 database writes saved, got %d", afterStats.DatabaseWritesSaved)
	}
	if afterStats.ReductionPercent < 90.0 {
		t.Errorf("Expected >= 90%% database load reduction, got %.2f%%", afterStats.ReductionPercent)
	}
}

// Backend lỗi 5xx: lô được giữ lại và gửi lại ở lần flush sau, không mất tiến độ.
func TestFlushKeepsBatchWhenBackendFails(t *testing.T) {
	status := http.StatusServiceUnavailable
	var got []HeartbeatRecord
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var body struct {
			Records []HeartbeatRecord `json:"records"`
		}
		_ = json.NewDecoder(r.Body).Decode(&body)
		if status == http.StatusOK {
			got = body.Records
		}
		w.WriteHeader(status)
	}))
	defer srv.Close()
	agg := NewHeartbeatAggregator(&config.Config{BackendSyncURL: srv.URL})

	agg.RecordHeartbeat(HeartbeatRecord{UserID: "u1", LessonID: "l1", PositionSeconds: 40})
	if n := agg.Flush(context.Background()); n != 0 {
		t.Fatalf("backend down: flushed %d, want 0", n)
	}
	if p := agg.GetStats().PendingRecords; p != 1 {
		t.Fatalf("backend down: pending %d, want 1 (batch kept)", p)
	}

	// Học sinh xem tiếp trong lúc chờ: lần gửi lại mang vị trí mới nhất.
	agg.RecordHeartbeat(HeartbeatRecord{UserID: "u1", LessonID: "l1", PositionSeconds: 52})
	status = http.StatusOK
	if n := agg.Flush(context.Background()); n != 1 {
		t.Fatalf("backend up: flushed %d, want 1", n)
	}
	if len(got) != 1 || got[0].PositionSeconds != 52 {
		t.Fatalf("backend received %+v, want one record at 52s", got)
	}
	if p := agg.GetStats().PendingRecords; p != 0 {
		t.Fatalf("after success: pending %d, want 0", p)
	}
}

func TestMultipleStudentsHeartbeats(t *testing.T) {
	cfg := &config.Config{}
	agg := NewHeartbeatAggregator(cfg)

	// 5 distinct students watching 2 distinct lessons
	for s := 1; s <= 5; s++ {
		agg.RecordHeartbeat(HeartbeatRecord{
			UserID:          "student-" + string(rune('0'+s)),
			LessonID:        "lesson-1",
			PositionSeconds: s * 10,
		})
	}

	stats := agg.GetStats()
	if stats.PendingRecords != 5 {
		t.Errorf("Expected 5 records, got %d", stats.PendingRecords)
	}

	flushed := agg.Flush(context.Background())
	if flushed != 5 {
		t.Errorf("Expected 5 flushed records, got %d", flushed)
	}
}
