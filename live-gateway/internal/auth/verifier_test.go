package auth

import (
	"encoding/base64"
	"testing"
	"time"
)

func token(payload string) string {
	enc := base64.RawURLEncoding.EncodeToString
	return enc([]byte(`{"alg":"HS512"}`)) + "." + enc([]byte(payload)) + ".sig"
}

func TestExpiryIsTokenExpCappedAtOneHour(t *testing.T) {
	now := time.Unix(1_000_000, 0)
	if got := expiry(token(`{"exp":1000600}`), now); !got.Equal(time.Unix(1000600, 0)) {
		t.Errorf("token expiring in 10 min: got %v", got)
	}
	if got := expiry(token(`{"exp":1086400}`), now); !got.Equal(now.Add(time.Hour)) {
		t.Errorf("24h token must be re-checked after 1h: got %v", got)
	}
	if got := expiry("garbage", now); !got.Equal(now.Add(time.Hour)) {
		t.Errorf("unreadable token: got %v", got)
	}
}
