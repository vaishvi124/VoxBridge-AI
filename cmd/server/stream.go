package main

import (
	"encoding/json"
	"log"
	"net/http"
	"strings"
)

func streamChatHandler(
	w http.ResponseWriter,
	r *http.Request,
) {

	r.Body = http.MaxBytesReader(
		w, r.Body, 64*1024,
	)

	var input ChatInput

	if err := json.NewDecoder(r.Body).
		Decode(&input); err != nil {

		writeError(w, 400, "Invalid request")
		return
	}

	input.Message = strings.TrimSpace(input.Message)
	input.SessionID = strings.TrimSpace(input.SessionID)

	if input.Message == "" || input.SessionID == "" {
		writeError(w, 400, "Message and session ID required")
		return
	}

	if len(input.Message) > 12000 ||
		len(input.SessionID) > 128 {

		writeError(w, 400, "Input too long")
		return
	}

	flusher, ok := w.(http.Flusher)

	if !ok {
		writeError(w, 500, "Streaming unsupported")
		return
	}

	w.Header().Set(
		"Content-Type",
		"application/x-ndjson; charset=utf-8",
	)

	w.Header().Set(
		"Cache-Control",
		"no-cache",
	)

	w.Header().Set(
		"X-Accel-Buffering",
		"no",
	)

	encoder := json.NewEncoder(w)

	send := func(data any) error {

		if err := r.Context().Err(); err != nil {
			return err
		}

		if err := encoder.Encode(data); err != nil {
			return err
		}

		flusher.Flush()

		return nil
	}

	session := getSession(input.SessionID)

	result, err := session.ChatStream(
		r.Context(),
		input.Message,
		func(token string) error {

			return send(map[string]any{
				"type":  "token",
				"token": token,
			})
		},
	)

	if err != nil {

		log.Println("Streaming error:", err)

		_ = send(map[string]any{
			"type":  "error",
			"error": "AI streaming failed",
		})

		return
	}

	_ = send(map[string]any{
		"type":              "done",
		"reply":             result.Text,
		"model":             result.Model,
		"latency_ms":        result.LatencyMS,
		"ttft_ms":           result.TTFTMS,
		"tokens":            result.Tokens,
		"tokens_per_second": result.TokensPerSecond,
	})
}
