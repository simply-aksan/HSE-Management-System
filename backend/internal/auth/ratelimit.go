package auth

import (
	"net"
	"net/http"
	"strings"
	"sync"
	"time"
)

type ipBucket struct {
	count   int
	resetAt time.Time
}

// RateLimiter membatasi jumlah request per IP dalam satu jendela waktu untuk mencegah brute-force
type RateLimiter struct {
	mu     sync.Mutex
	limit  int
	window time.Duration
	hits   map[string]*ipBucket
}

func NewRateLimiter(limit int, window time.Duration) *RateLimiter {
	if limit <= 0 {
		limit = 20
	}
	if window <= 0 {
		window = time.Minute
	}
	return &RateLimiter{
		limit:  limit,
		window: window,
		hits:   make(map[string]*ipBucket),
	}
}

func (rl *RateLimiter) Allow(ip string) bool {
	now := time.Now()
	rl.mu.Lock()
	defer rl.mu.Unlock()

	// Pembersihan ringan bila map mulai membesar
	if len(rl.hits) > 1000 {
		for k, b := range rl.hits {
			if now.After(b.resetAt) {
				delete(rl.hits, k)
			}
		}
	}

	b, ok := rl.hits[ip]
	if !ok || now.After(b.resetAt) {
		rl.hits[ip] = &ipBucket{
			count:   1,
			resetAt: now.Add(rl.window),
		}
		return true
	}

	if b.count >= rl.limit {
		return false
	}
	b.count++
	return true
}

// Wrap melindungi HTTP handler dengan pembatasan request per IP
func (rl *RateLimiter) Wrap(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		ip := extractClientIP(r)
		if !rl.Allow(ip) {
			w.Header().Set("Retry-After", "60")
			writeAuthError(w, http.StatusTooManyRequests, "terlalu banyak percobaan. Silakan tunggu 1 menit lalu coba lagi")
			return
		}
		next(w, r)
	}
}

func extractClientIP(r *http.Request) string {
	if xff := strings.TrimSpace(r.Header.Get("X-Forwarded-For")); xff != "" {
		first, _, _ := strings.Cut(xff, ",")
		if ip := strings.TrimSpace(first); ip != "" {
			return ip
		}
	}
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err == nil && host != "" {
		return host
	}
	return r.RemoteAddr
}
