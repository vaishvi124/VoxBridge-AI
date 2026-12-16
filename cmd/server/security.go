package main

import (
	"crypto/subtle"
	"net/http"
	"os"
)

func protectDemo(next http.Handler) http.Handler {
	password := os.Getenv("VOXBRIDGE_DEMO_PASSWORD")

	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {

		if password == "" {
			http.Error(w, "Demo password not configured", 503)
			return
		}

		user, pass, ok := r.BasicAuth()

		validUser := subtle.ConstantTimeCompare(
			[]byte(user), []byte("demo"),
		)

		validPass := subtle.ConstantTimeCompare(
			[]byte(pass), []byte(password),
		)

		if !ok || validUser != 1 || validPass != 1 {
			w.Header().Set(
				"WWW-Authenticate",
				`Basic realm="VoxBridge AI"`,
			)

			http.Error(w, "Unauthorized", 401)
			return
		}

		next.ServeHTTP(w, r)
	})
}
