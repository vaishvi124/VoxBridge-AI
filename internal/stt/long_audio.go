package stt

import (
	"fmt"
	"os"
	"strings"
	"sync"
	"time"

	"ai-voice-agent/internal/audio"
)

type SegmentResult struct {
	Index int
	Text  string
	Error error
}

func TranscribeLongAudio(
	audioPath string,
	provider string,
) (Result, error) {

	start := time.Now()

	chunks, folder, err := audio.Segment(
		audioPath,
		25,
	)

	if err != nil {
		return Result{}, err
	}

	defer os.RemoveAll(folder)

	fmt.Println("Audio segments:", len(chunks))

	results := make(
		chan SegmentResult,
		len(chunks),
	)

	jobs := make(chan int, len(chunks))

	for i := range chunks {
		jobs <- i
	}

	close(jobs)

	var wg sync.WaitGroup

	workers := min(2, len(chunks))

	for worker := 0; worker < workers; worker++ {

		wg.Add(1)

		go func() {

			defer wg.Done()

			for index := range jobs {

				result, err := TranscribeWithProvider(
					chunks[index],
					provider,
				)

				results <- SegmentResult{
					Index: index,
					Text:  result.Text,
					Error: err,
				}
			}
		}()
	}

	go func() {
		wg.Wait()
		close(results)
	}()

	transcripts := make([]string, len(chunks))

	var firstError error

	for result := range results {

		if result.Error != nil {

			if firstError == nil {
				firstError = fmt.Errorf(
					"segment %d: %w",
					result.Index,
					result.Error,
				)
			}

			continue
		}

		transcripts[result.Index] = result.Text
	}

	if firstError != nil {
		return Result{}, firstError
	}

	return Result{
		Provider:  provider,
		Text:      strings.Join(transcripts, " "),
		LatencyMS: time.Since(start).Milliseconds(),
	}, nil
}
