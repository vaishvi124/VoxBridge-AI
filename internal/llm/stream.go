package llm

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"time"
)

type StreamResult struct {
	Text            string  `json:"text"`
	Model           string  `json:"model"`
	LatencyMS       int64   `json:"latency_ms"`
	TTFTMS          int64   `json:"ttft_ms"`
	Tokens          int     `json:"tokens"`
	TokensPerSecond float64 `json:"tokens_per_second"`
}

type streamResponse struct {
	Message      Message `json:"message"`
	Done         bool    `json:"done"`
	Error        string  `json:"error"`
	EvalCount    int     `json:"eval_count"`
	EvalDuration int64   `json:"eval_duration"`
}

func GenerateStream(
	ctx context.Context,
	messages []Message,
	onToken func(string) error,
) (StreamResult, error) {

	start := time.Now()

	payload := ChatRequest{
		Model:     model,
		Messages:  messages,
		Stream:    true,
		KeepAlive: "30m",
		Options: map[string]any{
			"temperature": 0.2,
			"num_predict": 128,
			"num_ctx":     2048,
		},
	}

	body, err := json.Marshal(payload)
	if err != nil {
		return StreamResult{}, err
	}

	req, err := http.NewRequestWithContext(
		ctx,
		http.MethodPost,
		"http://127.0.0.1:11434/api/chat",
		bytes.NewReader(body),
	)

	if err != nil {
		return StreamResult{}, err
	}

	req.Header.Set("Content-Type", "application/json")

	resp, err := client.Do(req)
	if err != nil {
		return StreamResult{}, err
	}

	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return StreamResult{}, fmt.Errorf(
			"Ollama returned status %d",
			resp.StatusCode,
		)
	}

	decoder := json.NewDecoder(resp.Body)

	var answer strings.Builder
	var ttft int64
	firstToken := true

	for {
		var chunk streamResponse

		if err := decoder.Decode(&chunk); err != nil {
			return StreamResult{}, fmt.Errorf(
				"stream interrupted: %w", err,
			)
		}

		if chunk.Error != "" {
			return StreamResult{}, fmt.Errorf(
				"Ollama: %s", chunk.Error,
			)
		}

		token := chunk.Message.Content

		if token != "" {

			if firstToken {
				ttft = time.Since(start).Milliseconds()
				firstToken = false
			}

			answer.WriteString(token)

			if err := onToken(token); err != nil {
				return StreamResult{}, err
			}
		}

		if chunk.Done {

			text := strings.TrimSpace(answer.String())

			if text == "" {
				return StreamResult{}, fmt.Errorf(
					"empty model response",
				)
			}

			var speed float64

			if chunk.EvalDuration > 0 {
				speed = float64(chunk.EvalCount) /
					(float64(chunk.EvalDuration) / 1e9)
			}

			return StreamResult{
				Text:            text,
				Model:           model,
				LatencyMS:       time.Since(start).Milliseconds(),
				TTFTMS:          ttft,
				Tokens:          chunk.EvalCount,
				TokensPerSecond: speed,
			}, nil
		}
	}
}
