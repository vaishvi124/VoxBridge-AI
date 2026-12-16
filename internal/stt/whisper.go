package stt

import (
	"bytes"
	"context"
	"fmt"
	"os"
	"os/exec"
	"strings"
	"time"
)

func TranscribeWhisper(
	audioPath string,
	modelPath string,
) (string, error) {

	if _, err := os.Stat(modelPath); err != nil {
		return "", fmt.Errorf(
			"model unavailable: %w", err,
		)
	}

	ctx, cancel := context.WithTimeout(
		context.Background(),
		5*time.Minute,
	)

	defer cancel()

	cmd := exec.CommandContext(
		ctx,
		"whisper-cli",
		"-m", modelPath,
		"-f", audioPath,
		"-l", "auto",
		"-nt",
		"-np",
		"-ng",
	)

	var stdout bytes.Buffer
	var stderr bytes.Buffer

	cmd.Stdout = &stdout
	cmd.Stderr = &stderr

	if err := cmd.Run(); err != nil {
		return "", fmt.Errorf(
			"whisper failed: %w: %s",
			err,
			stderr.String(),
		)
	}

	text := strings.TrimSpace(stdout.String())

	if text == "" {
		return "", fmt.Errorf("empty transcription")
	}

	return text, nil
}
