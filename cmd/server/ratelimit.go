package main

import (
	"net/http"
	"strings"
	"sync"
	"time"
)

func limitDemo(next http.Handler) http.Handler {
	var mu sync.Mutex

	windowStart := time.Now()
	requestCount := 0

	const maxRequests = 20

	slots := make(chan struct{}, 2)

	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {

		if r.Method != http.MethodPost ||
			!strings.HasPrefix(r.URL.Path, "/api/") {
			next.ServeHTTP(w, r)
			return
		}

		mu.Lock()

		if time.Since(windowStart) >= time.Minute {
			windowStart = time.Now()
			requestCount = 0
		}

		if requestCount >= maxRequests {
			mu.Unlock()

			w.Header().Set("Retry-After", "60")
			writeError(w, 429, "Demo request limit reached. Please try again shortly.")
			return
		}

		requestCount++
		mu.Unlock()

		select {
		case slots <- struct{}{}:
			defer func() { <-slots }()
		default:
			writeError(w, 429, "Demo is busy. Please try again.")
			return
		}

		next.ServeHTTP(w, r)
	})
}
