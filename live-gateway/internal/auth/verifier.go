// Package auth hỏi backend xem access token có hợp lệ không, thay vì gateway tự kiểm tra chữ ký:
// backend còn chặn token đã đăng xuất, phiên bị thu hồi và tài khoản bị khoá, nên mọi quy tắc đó
// áp dụng y nguyên cho kết nối WebSocket, và gateway không cần giữ JWT_SECRET.
package auth

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"strings"
	"time"
)

var ErrUnauthorized = errors.New("unauthorized")

// Identity là người dùng đã xác thực; Expires là lúc token hết hạn (gateway đóng kết nối lúc đó).
type Identity struct {
	UserID  string
	Expires time.Time
}

type Verifier struct {
	MeURL  string // GET <backend>/api/v1/auth/me
	Client *http.Client
}

func (v *Verifier) Verify(ctx context.Context, token string) (Identity, error) {
	if token == "" || v.MeURL == "" {
		return Identity{}, ErrUnauthorized
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, v.MeURL, nil)
	if err != nil {
		return Identity{}, err
	}
	req.Header.Set("Authorization", "Bearer "+token)
	res, err := v.Client.Do(req)
	if err != nil {
		return Identity{}, err
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return Identity{}, ErrUnauthorized
	}
	var body struct {
		Data struct {
			ID string `json:"id"`
		} `json:"data"`
	}
	if err := json.NewDecoder(io.LimitReader(res.Body, 64<<10)).Decode(&body); err != nil || body.Data.ID == "" {
		return Identity{}, ErrUnauthorized
	}
	return Identity{UserID: body.Data.ID, Expires: expiry(token, time.Now())}, nil
}

// expiry: lúc đóng kết nối. Là exp của token (chữ ký đã được backend kiểm tra) nhưng không quá 1 giờ,
// để client kết nối lại và được kiểm tra lại, nên đăng xuất hay bị thu hồi phiên cũng sớm có hiệu lực ở đây.
func expiry(token string, now time.Time) time.Time {
	fallback := now.Add(time.Hour)
	parts := strings.Split(token, ".")
	if len(parts) != 3 {
		return fallback
	}
	raw, err := base64.RawURLEncoding.DecodeString(parts[1])
	if err != nil {
		return fallback
	}
	var c struct {
		Exp int64 `json:"exp"`
	}
	if json.Unmarshal(raw, &c) != nil || c.Exp == 0 {
		return fallback
	}
	if exp := time.Unix(c.Exp, 0); exp.Before(fallback) {
		return exp
	}
	return fallback
}
