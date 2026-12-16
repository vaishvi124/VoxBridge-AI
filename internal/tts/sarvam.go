package tts

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"strings"
	"time"
)

type SpeechResult struct {
	Audio     []byte
	LatencyMS int64
}

func Speak(
	ctx context.Context,
	text string,
	language string,
) (SpeechResult, error) {

	start := time.Now()

	apiKey := os.Getenv("SARVAM_API_KEY")

	if apiKey == "" {
		return SpeechResult{}, fmt.Errorf(
			"SARVAM_API_KEY not set",
		)
	}

	text = strings.TrimSpace(text)

	if text == "" {
		return SpeechResult{}, fmt.Errorf("empty text")
	}

	switch language {
	case "en-IN", "hi-IN", "gu-IN":
	default:
		return SpeechResult{}, fmt.Errorf(
			"unsupported language",
		)
	}

	payload := map[string]any{
		"text":               text,
		"language_code":      language,
		"model":              "bulbul:v3",
		"speaker":            "priya",
		"output_audio_codec": "wav",
	}

	body, err := json.Marshal(payload)

	if err != nil {
		return SpeechResult{}, err
	}

	req, err := http.NewRequestWithContext(
		ctx,
		http.MethodPost,
		"https://api.sarvam.ai/text-to-speech",
		bytes.NewReader(body),
	)

	if err != nil {
		return SpeechResult{}, err
	}

	req.Header.Set(
		"api-subscription-key",
		apiKey,
	)

	req.Header.Set(
		"Content-Type",
		"application/json",
	)

	client := &http.Client{
		Timeout: 60 * time.Second,
	}

	resp, err := client.Do(req)

	if err != nil {
		return SpeechResult{}, err
	}

	defer resp.Body.Close()

	var result struct {
		Audios []string        `json:"audios"`
		Error  json.RawMessage `json:"error"`
	}

	if err := json.NewDecoder(resp.Body).
		Decode(&result); err != nil {
		return SpeechResult{}, err
	}

	if resp.StatusCode != http.StatusOK {
		return SpeechResult{}, fmt.Errorf(
			"Sarvam TTS error (%d): %s",
			resp.StatusCode,
			string(result.Error),
		)
	}

	if len(result.Audios) == 0 {
		return SpeechResult{}, fmt.Errorf(
			"no audio returned",
		)
	}

	audio, err := base64.StdEncoding.DecodeString(
		result.Audios[0],
	)

	if err != nil {
		return SpeechResult{}, err
	}

	return SpeechResult{
		Audio:     audio,
		LatencyMS: time.Since(start).Milliseconds(),
	}, nil
}
