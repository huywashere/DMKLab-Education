package config

import (
	"os"
	"strconv"
	"strings"
)

type Config struct {
	Port                 string
	RedisAddr            string
	RedisPassword        string
	FlushIntervalSeconds int
	MaxBatchSize         int
	BackendSyncURL       string
	InternalAPIKey       string
	BackendMeURL         string   // backend kiểm tra access token của mỗi kết nối WebSocket
	AllowedOrigins       []string // trang được mở WebSocket; trống = chỉ trang cùng tên miền với gateway
}

func LoadConfig() *Config {
	return &Config{
		Port:                 getEnv("PORT", "8087"),
		RedisAddr:            getEnv("REDIS_ADDR", "localhost:6379"),
		RedisPassword:        getEnv("REDIS_PASSWORD", ""),
		FlushIntervalSeconds: getEnvAsInt("FLUSH_INTERVAL_SECONDS", 60),
		MaxBatchSize:         getEnvAsInt("MAX_BATCH_SIZE", 500),
		BackendSyncURL:       getEnv("BACKEND_SYNC_URL", "http://backend:8080/api/v1/internal/progress/batch-sync"),
		InternalAPIKey:       getEnv("INTERNAL_API_KEY", ""),
		BackendMeURL:         getEnv("BACKEND_ME_URL", "http://backend:8080/api/v1/auth/me"),
		AllowedOrigins:       splitList(getEnv("ALLOWED_ORIGINS", "")),
	}
}

func splitList(s string) []string {
	var out []string
	for _, p := range strings.Split(s, ",") {
		if p = strings.TrimSpace(p); p != "" {
			out = append(out, p)
		}
	}
	return out
}

func getEnv(key, defaultVal string) string {
	if val, ok := os.LookupEnv(key); ok && val != "" {
		return val
	}
	return defaultVal
}

func getEnvAsInt(key string, defaultVal int) int {
	if valStr, ok := os.LookupEnv(key); ok && valStr != "" {
		if val, err := strconv.Atoi(valStr); err == nil {
			return val
		}
	}
	return defaultVal
}
