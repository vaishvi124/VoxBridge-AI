package stt

import (
	"fmt"
	"time"
)

type Result struct {
	Provider  string `json:"provider"`
	Text      string `json:"text"`
	LatencyMS int64  `json:"latency_ms"`
}

func TranscribeWithProvider(
	audioPath string,
	provider string,
) (Result, error) {

	start := time.Now()

	var text string
	var err error

	switch provider {

	case "sarvam":
		text, err = TranscribeSarvam(audioPath)

	case "whisper-base":
		text, err = TranscribeWhisper(
			audioPath,
			"ggml-base.bin",
		)

	case "whisper-medium":
		text, err = TranscribeWhisper(
			audioPath,
			"ggml-medium.bin",
		)

	default:
		return Result{}, fmt.Errorf(
			"unsupported provider: %s", provider,
		)
	}

	if err != nil {
		return Result{}, err
	}

	return Result{
		Provider:  provider,
		Text:      text,
		LatencyMS: time.Since(start).Milliseconds(),
	}, nil
}

// Preserve compatibility with the existing program.
func Transcribe(audioPath string) (string, error) {
	result, err := TranscribeWithProvider(
		audioPath,
		"sarvam",
	)

	return result.Text, err
}
