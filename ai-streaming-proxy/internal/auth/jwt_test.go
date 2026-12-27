package auth

import (
	"crypto/hmac"
	"crypto/sha512"
	"encoding/base64"
	"testing"
	"time"
)

// SignHS512 tạo token kiểm thử giống cách backend Java ký (HS512).
func SignHS512(payload string, secret []byte) string {
	head := base64.RawURLEncoding.EncodeToString([]byte(`{"alg":"HS512"}`))
	body := base64.RawURLEncoding.EncodeToString([]byte(payload))
	mac := hmac.New(sha512.New, secret)
	mac.Write([]byte(head + "." + body))
	return head + "." + body + "." + base64.RawURLEncoding.EncodeToString(mac.Sum(nil))
}

func TestVerifyAcceptsValidToken(t *testing.T) {
	secret := []byte("a-very-long-test-secret-for-hs512-signing-0123456789")
	now := time.Unix(1_000_000, 0)
	tok := SignHS512(`{"sub":"user-1","type":"ACCESS","exp":1000100}`, secret)
	sub, err := Verify(tok, secret, now)
	if err != nil || sub != "user-1" {
		t.Fatalf("expected valid token, got sub=%q err=%v", sub, err)
	}
}

func TestVerifyRejectsBadTokens(t *testing.T) {
	secret := []byte("a-very-long-test-secret-for-hs512-signing-0123456789")
	now := time.Unix(1_000_000, 0)
	cases := map[string]string{
		"wrong secret": SignHS512(`{"sub":"u","type":"ACCESS","exp":1000100}`, []byte("another-secret-that-is-long-enough-000000")),
		"expired":      SignHS512(`{"sub":"u","type":"ACCESS","exp":999999}`, secret),
		// Token đăng nhập bước 1 (chưa nhập mã 2FA) và refresh token có cùng chữ ký nhưng không được gọi AI.
		"mfa token":     SignHS512(`{"sub":"u","type":"MFA","exp":1000100}`, secret),
		"refresh token": SignHS512(`{"sub":"u","type":"REFRESH","exp":1000100}`, secret),
		"no type":       SignHS512(`{"sub":"u","exp":1000100}`, secret),
		"no exp":        SignHS512(`{"sub":"u"}`, secret),
		"alg none":      base64.RawURLEncoding.EncodeToString([]byte(`{"alg":"none"}`)) + "." + base64.RawURLEncoding.EncodeToString([]byte(`{"sub":"u","exp":1000100}`)) + ".",
		"garbage":       "abc",
	}
	for name, tok := range cases {
		if _, err := Verify(tok, secret, now); err == nil {
			t.Errorf("%s: expected error", name)
		}
	}
}

func TestBearerToken(t *testing.T) {
	if tok, err := BearerToken("Bearer abc.def.ghi"); err != nil || tok != "abc.def.ghi" {
		t.Fatalf("unexpected: %q %v", tok, err)
	}
	if _, err := BearerToken(""); err == nil {
		t.Fatal("expected error for empty header")
	}
}
