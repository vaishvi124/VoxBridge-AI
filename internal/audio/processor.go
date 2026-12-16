package audio

import (
	"context"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"sort"
	"strconv"
	"strings"
	"time"
)

func Duration(audioPath string) (float64, error) {

	ctx, cancel := context.WithTimeout(
		context.Background(),
		30*time.Second,
	)
	defer cancel()

	cmd := exec.CommandContext(
		ctx,
		"ffprobe",
		"-v", "error",
		"-show_entries", "format=duration",
		"-of", "csv=p=0",
		audioPath,
	)

	output, err := cmd.Output()

	if err != nil {
		return 0, err
	}

	return strconv.ParseFloat(
		strings.TrimSpace(string(output)),
		64,
	)
}

func Segment(
	audioPath string,
	seconds int,
) ([]string, string, error) {

	if seconds <= 0 || seconds > 25 {
		return nil, "", fmt.Errorf(
			"segment duration must be between 1 and 25 seconds",
		)
	}

	folder, err := os.MkdirTemp("", "voice-segments-*")

	if err != nil {
		return nil, "", err
	}

	outputPattern := filepath.Join(
		folder,
		"chunk_%05d.wav",
	)

	ctx, cancel := context.WithTimeout(
		context.Background(),
		5*time.Minute,
	)
	defer cancel()

	cmd := exec.CommandContext(
		ctx,
		"ffmpeg",
		"-hide_banner",
		"-loglevel", "error",
		"-i", audioPath,
		"-vn",
		"-ar", "16000",
		"-ac", "1",
		"-c:a", "pcm_s16le",
		"-f", "segment",
		"-segment_time", strconv.Itoa(seconds),
		"-reset_timestamps", "1",
		outputPattern,
	)

	output, err := cmd.CombinedOutput()

	if err != nil {
		os.RemoveAll(folder)

		return nil, "", fmt.Errorf(
			"audio segmentation failed: %w: %s",
			err,
			string(output),
		)
	}

	files, err := filepath.Glob(
		filepath.Join(folder, "chunk_*.wav"),
	)

	if err != nil || len(files) == 0 {
		os.RemoveAll(folder)
		return nil, "", fmt.Errorf("no audio segments created")
	}

	sort.Strings(files)

	return files, folder, nil
}
