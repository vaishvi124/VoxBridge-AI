package main

import (
	"encoding/csv"
	"fmt"
	"os"
	"strconv"
	"sync"
	"time"

	"ai-voice-agent/internal/stt"
)

type BenchmarkResult struct {
	Provider string
	Text     string
	Latency  int64
	Error    string
}

func main() {

	audioPath := "audio/audio.wav"

	if len(os.Args) > 1 {
		audioPath = os.Args[1]
	}

	providers := []string{
		"whisper-base",
		"whisper-medium",
	}

	// Sarvam is optional because API usage may cost money.
	if os.Getenv("ENABLE_SARVAM") == "true" {
		providers = append(providers, "sarvam")
	}

	results := make(
		chan BenchmarkResult,
		len(providers),
	)

	var wg sync.WaitGroup

	start := time.Now()

	fmt.Println("Starting concurrent STT benchmark...")
	fmt.Println("Audio:", audioPath)

	for _, provider := range providers {

		wg.Add(1)

		go func(provider string) {

			defer wg.Done()

			fmt.Println("Running:", provider)

			start := time.Now()

			result, err := stt.TranscribeWithProvider(
				audioPath,
				provider,
			)

			if err != nil {

				results <- BenchmarkResult{
					Provider: provider,
					Latency:  time.Since(start).Milliseconds(),
					Error:    err.Error(),
				}

				return
			}

			results <- BenchmarkResult{
				Provider: result.Provider,
				Text:     result.Text,
				Latency:  result.LatencyMS,
			}

		}(provider)
	}

	go func() {
		wg.Wait()
		close(results)
	}()

	file, err := os.Create("benchmark_results.csv")

	if err != nil {
		fmt.Println("CSV creation failed:", err)
		return
	}

	defer file.Close()

	writer := csv.NewWriter(file)

	if err := writer.Write([]string{
		"Provider",
		"Latency_ms",
		"Transcription",
		"Error",
	}); err != nil {
		fmt.Println(err)
		return
	}

	for result := range results {

		fmt.Println("\n==============================")
		fmt.Println("Provider:", result.Provider)
		fmt.Println("Latency:", result.Latency, "ms")

		if result.Error != "" {
			fmt.Println("Error:", result.Error)
		} else {
			fmt.Println("Transcription:", result.Text)
		}

		if err := writer.Write([]string{
			result.Provider,
			strconv.FormatInt(result.Latency, 10),
			result.Text,
			result.Error,
		}); err != nil {
			fmt.Println(err)
			return
		}
	}

	writer.Flush()

	if err := writer.Error(); err != nil {
		fmt.Println("CSV write failed:", err)
		return
	}

	fmt.Println("\n==============================")
	fmt.Println("BENCHMARK COMPLETE")
	fmt.Println("Total execution time:", time.Since(start))
	fmt.Println("Results saved to benchmark_results.csv")
}


