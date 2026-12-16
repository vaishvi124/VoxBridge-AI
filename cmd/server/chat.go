package main

import (
	"encoding/json"
	"log"
	"net/http"
	"strings"
	"sync"

	"ai-voice-agent/internal/llm"
)

type ChatInput struct {
	SessionID string `json:"session_id"`
	Message   string `json:"message"`
}

type TranslateInput struct {
	Text           string `json:"text"`
	TargetLanguage string `json:"target_language"`
}

var sessions = make(map[string]*llm.Session)
var sessionsMu sync.Mutex

func getSession(id string) *llm.Session {

	sessionsMu.Lock()
	defer sessionsMu.Unlock()

	if session, exists := sessions[id]; exists {
		return session
	}

	session := llm.NewSession()
	sessions[id] = session

	return session
}

func chatHandler(
	w http.ResponseWriter,
	r *http.Request,
) {

	r.Body = http.MaxBytesReader(w, r.Body, 64*1024)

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

	session := getSession(input.SessionID)

	result, err := session.Chat(
		r.Context(),
		input.Message,
	)

	if err != nil {

		log.Println("Chat error:", err)
		writeError(w, 502, "AI generation failed")
		return
	}

	writeJSON(w, 200, map[string]any{
		"session_id": input.SessionID,
		"reply":      result.Text,
		"model":      result.Model,
		"latency_ms": result.LatencyMS,
	})
}

func translateHandler(
	w http.ResponseWriter,
	r *http.Request,
) {

	r.Body = http.MaxBytesReader(w, r.Body, 64*1024)

	var input TranslateInput

	if err := json.NewDecoder(r.Body).
		Decode(&input); err != nil {

		writeError(w, 400, "Invalid request")
		return
	}

	input.Text = strings.TrimSpace(input.Text)

	if input.Text == "" || len(input.Text) > 12000 {
		writeError(w, 400, "Invalid translation input")
		return
	}

	switch input.TargetLanguage {
	case "English", "Hindi", "Gujarati":
	default:
		writeError(w, 400, "Unsupported language")
		return
	}

	result, err := llm.Translate(
		r.Context(),
		input.Text,
		input.TargetLanguage,
	)

	if err != nil {

		log.Println("Translation error:", err)
		writeError(w, 502, "Translation failed")
		return
	}

	writeJSON(w, 200, map[string]any{
		"original":        input.Text,
		"translation":     result.Text,
		"target_language": input.TargetLanguage,
		"model":           result.Model,
		"latency_ms":      result.LatencyMS,
	})
}

func resetHandler(
	w http.ResponseWriter,
	r *http.Request,
) {

	r.Body = http.MaxBytesReader(w, r.Body, 4096)

	var input struct {
		SessionID string `json:"session_id"`
	}

	if err := json.NewDecoder(r.Body).
		Decode(&input); err != nil {

		writeError(w, 400, "Invalid request")
		return
	}

	sessionsMu.Lock()
	delete(sessions, input.SessionID)
	sessionsMu.Unlock()

	writeJSON(w, 200, map[string]bool{
		"success": true,
	})
}
