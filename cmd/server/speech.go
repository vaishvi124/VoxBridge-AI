package main

import (
	"encoding/json"
	"log"
	"net/http"
	"strconv"
	"strings"
	"unicode/utf8"

	"ai-voice-agent/internal/tts"
)

func speechHandler(
	w http.ResponseWriter,
	r *http.Request,
) {

	r.Body = http.MaxBytesReader(
		w, r.Body, 32*1024,
	)

	var input struct {
		Text     string `json:"text"`
		Language string `json:"language"`
	}

	if err := json.NewDecoder(r.Body).
		Decode(&input); err != nil {

		writeError(w, 400, "Invalid request")
		return
	}

	input.Text = strings.TrimSpace(input.Text)

	if input.Text == "" ||
		utf8.RuneCountInString(input.Text) > 500 {

		writeError(w, 400, "Invalid text length")
		return
	}

	if input.Language == "" {
		input.Language = "en-IN"
	}

	switch input.Language {
	case "en-IN", "hi-IN", "gu-IN":
	default:
		writeError(w, 400, "Unsupported language")
		return
	}

	result, err := tts.Speak(
		r.Context(),
		input.Text,
		input.Language,
	)

	if err != nil {

		log.Println("TTS error:", err)

		writeError(w, 502, "Speech generation failed")
		return
	}

	w.Header().Set(
		"Content-Type",
		"audio/wav",
	)

	w.Header().Set(
		"X-TTS-Latency-MS",
		strconv.FormatInt(result.LatencyMS, 10),
	)

	w.Header().Set(
		"Access-Control-Expose-Headers",
		"X-TTS-Latency-MS",
	)

	w.Write(result.Audio)
}
