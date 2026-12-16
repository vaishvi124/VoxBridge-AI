package main

import (
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"time"

	"ai-voice-agent/internal/audio"
	"ai-voice-agent/internal/stt"
)

const maxUploadSize = 25 * 1024 * 1024

var processingSlots = make(chan struct{}, 1)

func writeJSON(
	w http.ResponseWriter,
	status int,
	data any,
) {
	w.Header().Set(
		"Content-Type",
		"application/json",
	)

	w.WriteHeader(status)
	json.NewEncoder(w).Encode(data)
}

func writeError(
	w http.ResponseWriter,
	status int,
	message string,
) {
	writeJSON(w, status, map[string]string{
		"error": message,
	})
}

func healthHandler(
	w http.ResponseWriter,
	r *http.Request,
) {
	writeJSON(w, http.StatusOK, map[string]string{
		"status":  "online",
		"service": "AI Voice Agent",
	})
}

func providersHandler(
	w http.ResponseWriter,
	r *http.Request,
) {
	writeJSON(w, http.StatusOK, map[string]any{
		"providers": []string{
			"sarvam",
			"whisper-base",
			"whisper-medium",
		},
	})
}

func transcribeHandler(
	w http.ResponseWriter,
	r *http.Request,
) {
	start := time.Now()

	r.Body = http.MaxBytesReader(
		w,
		r.Body,
		maxUploadSize,
	)

	if err := r.ParseMultipartForm(
		8 * 1024 * 1024,
	); err != nil {
		writeError(w, 400, "Invalid or oversized upload")
		return
	}

	defer r.MultipartForm.RemoveAll()

	provider := r.FormValue("provider")

	if provider == "" {
		provider = "whisper-base"
	}

	switch provider {
	case "sarvam", "whisper-base", "whisper-medium":
	default:
		writeError(w, 400, "Unsupported provider")
		return
	}

	select {
	case processingSlots <- struct{}{}:
		defer func() { <-processingSlots }()
	default:
		writeError(w, 429, "Another audio request is processing")
		return
	}

	file, header, err := r.FormFile("audio")

	if err != nil {
		writeError(w, 400, "Audio file required")
		return
	}

	defer file.Close()

	extension := filepath.Ext(header.Filename)

	tempFile, err := os.CreateTemp(
		"",
		"voice-input-*"+extension,
	)

	if err != nil {
		writeError(w, 500, "Unable to create temporary file")
		return
	}

	defer os.Remove(tempFile.Name())

	_, err = io.Copy(tempFile, file)
	closeErr := tempFile.Close()

	if err != nil || closeErr != nil {
		writeError(w, 500, "Unable to save audio")
		return
	}

	duration, err := audio.Duration(
		tempFile.Name(),
	)

	if err != nil || duration <= 0 || duration > 300 {
		writeError(w, 400, "Invalid audio or duration exceeds five minutes")
		return
	}

	result, err := stt.TranscribeLongAudio(
		tempFile.Name(),
		provider,
	)

	if err != nil {
		log.Println("Transcription failed:", err)
		writeError(w, 502, "Transcription failed")
		return
	}

	elapsed := time.Since(start).Milliseconds()

	writeJSON(w, http.StatusOK, map[string]any{
		"provider":       result.Provider,
		"transcription":  result.Text,
		"latency_ms":     result.LatencyMS,
		"total_ms":       elapsed,
		"audio_duration": duration,
		"rtf": float64(result.LatencyMS) /
			1000 / duration,
	})
}

func cors(next http.Handler) http.Handler {

	return http.HandlerFunc(
		func(w http.ResponseWriter, r *http.Request) {

			origin := r.Header.Get("Origin")

			if origin == "http://localhost:5173" ||
				origin == "http://127.0.0.1:5173" {

				w.Header().Set(
					"Access-Control-Allow-Origin",
					origin,
				)
				w.Header().Add("Vary", "Origin")
			}

			w.Header().Set(
				"Access-Control-Allow-Methods",
				"GET, POST, OPTIONS",
			)

			w.Header().Set(
				"Access-Control-Allow-Headers",
				"Content-Type",
			)

			if r.Method == http.MethodOptions {
				w.WriteHeader(http.StatusNoContent)
				return
			}

			next.ServeHTTP(w, r)
		},
	)
}

func main() {

	mux := http.NewServeMux()
	mux.HandleFunc("POST /api/speak", speechHandler)
	mux.HandleFunc("POST /api/chat", chatHandler)
	mux.HandleFunc("POST /api/chat/stream", streamChatHandler)

	mux.HandleFunc("POST /api/translate", translateHandler)

	mux.HandleFunc("POST /api/reset", resetHandler)

	mux.HandleFunc("GET /health", healthHandler)

	mux.HandleFunc(
		"GET /api/providers",
		providersHandler,
	)

	mux.HandleFunc(
		"POST /api/transcribe",
		transcribeHandler,
	)
	mux.Handle("/", http.FileServer(
		http.Dir("frontend/dist"),
	))
	server := &http.Server{
		Addr:              "127.0.0.1:8080",
		Handler:           protectDemo(limitDemo(cors(mux))),
		ReadHeaderTimeout: 10 * time.Second,
		ReadTimeout:       60 * time.Second,
		IdleTimeout:       60 * time.Second,
	}

	fmt.Println("AI Voice Agent server running")
	fmt.Println("http://localhost:8080")

	log.Fatal(server.ListenAndServe())
}
