// Package auth xác minh JWT do backend Spring Boot cấp (HMAC, cùng JWT_SECRET), để proxy
// không phục vụ người chưa đăng nhập và không ai dùng được khóa AI của hệ thống.
package auth

import (
	"crypto/hmac"
	"crypto/sha256"
	"crypto/sha512"
	"encoding/base64"
	"encoding/json"
	"errors"
	"hash"
	"strings"
	"time"
)

var (
	ErrMissingToken = errors.New("missing bearer token")
	ErrInvalidToken = errors.New("invalid token")
	ErrExpiredToken = errors.New("token expired")
)

type header struct {
	Alg string `json:"alg"`
}

type claims struct {
	Sub  string  `json:"sub"`
	Exp  float64 `json:"exp"`
	Type string  `json:"type"`
}

// BearerToken lấy token từ header "Authorization: Bearer <token>".
func BearerToken(authorization string) (string, error) {
	const prefix = "Bearer "
	if len(authorization) <= len(prefix) || !strings.EqualFold(authorization[:len(prefix)], prefix) {
		return "", ErrMissingToken
	}
	return strings.TrimSpace(authorization[len(prefix):]), nil
}

// Verify kiểm tra chữ ký HS256/HS384/HS512, hạn dùng và loại token (chỉ ACCESS); trả về subject (id người dùng).
// Token REFRESH (sống 7 ngày) và MFA (cấp khi mới nhập đúng mật khẩu, chưa qua 2FA) cùng chữ ký nên phải loại riêng.
func Verify(token string, secret []byte, now time.Time) (string, error) {
	if len(secret) == 0 {
		return "", ErrInvalidToken
	}
	parts := strings.Split(token, ".")
	if len(parts) != 3 {
		return "", ErrInvalidToken
	}

	var h header
	if err := decodeSegment(parts[0], &h); err != nil {
		return "", ErrInvalidToken
	}
	var newHash func() hash.Hash
	switch h.Alg {
	case "HS256":
		newHash = sha256.New
	case "HS384":
		newHash = sha512.New384
	case "HS512":
		newHash = sha512.New
	default:
		// Không chấp nhận "none" hay thuật toán bất đối xứng.
		return "", ErrInvalidToken
	}

	mac := hmac.New(newHash, secret)
	mac.Write([]byte(parts[0] + "." + parts[1]))
	sig, err := base64.RawURLEncoding.DecodeString(parts[2])
	if err != nil || !hmac.Equal(sig, mac.Sum(nil)) {
		return "", ErrInvalidToken
	}

	var c claims
	if err := decodeSegment(parts[1], &c); err != nil {
		return "", ErrInvalidToken
	}
	if c.Exp == 0 || now.Unix() >= int64(c.Exp) {
		return "", ErrExpiredToken
	}
	if c.Type != "ACCESS" {
		return "", ErrInvalidToken
	}
	return c.Sub, nil
}

func decodeSegment(seg string, out any) error {
	raw, err := base64.RawURLEncoding.DecodeString(seg)
	if err != nil {
		return err
	}
	return json.Unmarshal(raw, out)
}
