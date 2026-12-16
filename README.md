# VoxBridge AI

### Multilingual Conversational Intelligence & Speech Recognition Benchmarking Platform

**Speak naturally. Connect across languages.**

VoxBridge AI is a multilingual voice intelligence platform that combines speech recognition, local large language models, conversational memory, language translation, and neural speech synthesis into a unified interactive application.

Built with Go and React, the platform explores code-switched speech across English, Hindi, and Gujarati while providing quantitative evaluation of local and cloud-based speech recognition models.

![Go](https://img.shields.io/badge/Go-Backend-00ADD8?logo=go)
![React](https://img.shields.io/badge/React-Frontend-61DAFB?logo=react)
![Ollama](https://img.shields.io/badge/Ollama-Local_LLM-black)
![Whisper](https://img.shields.io/badge/Whisper-Speech_Recognition-blue)
![Sarvam AI](https://img.shields.io/badge/Sarvam_AI-Multilingual_Speech-teal)
![FFmpeg](https://img.shields.io/badge/FFmpeg-Audio_Processing-green)

---

## Overview

Conventional voice assistants often struggle with multilingual conversations, regional accents, and code-switching between languages.

VoxBridge AI explores these challenges through a hybrid local-cloud architecture that integrates multiple speech recognition providers, concurrent audio processing, local LLM inference, and multilingual speech synthesis.

The platform provides three primary workspaces:

- **Voice Assistant:** Interactive text and voice conversations with contextual memory.
- **Voice Translator:** Text and audio translation across supported languages.
- **Speech Intelligence Lab:** Comparative evaluation of speech recognition models using measurable performance metrics.

## Key Features

### Multilingual Voice Assistant

- Browser-based microphone recording.
- Typed and spoken conversational input.
- Audio file upload and transcription.
- Context-aware AI responses using local LLM inference.
- Automatic spoken responses.
- English, Hindi, and Gujarati language selection.
- Session-based conversation memory.
- Live STT, LLM, and TTS latency measurements.

### Multi-Provider Speech Recognition

Integrates three speech recognition providers:

| Provider | Execution | Architecture |
|---|---|---|
| Sarvam AI | Cloud | Multilingual speech recognition API |
| Whisper Base | Local | Transformer-based ASR |
| Whisper Medium | Local | Larger transformer-based ASR |

Users can select recognition providers based on latency, resource requirements, privacy preferences, and transcription quality.

### Automatic Audio Segmentation

Long audio recordings are automatically processed into smaller segments to accommodate speech recognition API duration constraints.

The audio processing pipeline includes:

- Audio format conversion using FFmpeg.
- Resampling to 16 kHz.
- Mono channel conversion.
- 16-bit PCM encoding.
- Fixed-duration audio segmentation.
- Bounded concurrent transcription.
- Ordered transcript reconstruction.
- Automatic temporary file cleanup.

### Conversational Intelligence

- Qwen 2.5 3B through Ollama.
- Local LLM inference without per-request LLM API charges.
- Context-aware conversational responses.
- Sliding-window conversation memory.
- Thread-safe session management.
- Configurable generation parameters.
- Model keep-alive optimization.
- Concise, speech-friendly responses.

### Voice Translator

- English, Hindi, and Gujarati translation.
- Typed text and uploaded audio input.
- Translated speech playback.
- Clipboard support.
- Translation latency monitoring.

Translation currently uses local LLM prompting. Dedicated Indian-language translation models are planned to improve grammatical accuracy and script consistency.

### Speech Intelligence Lab

A research-oriented workspace for evaluating speech recognition systems.

- Multi-model benchmarking.
- Transcription comparison.
- Processing and server latency measurements.
- Word Error Rate (WER).
- Character Error Rate (CER).
- Real-Time Factor (RTF).
- Human-written reference transcript support.
- Comparative latency visualization.
- CSV benchmark export.

---

### Streaming Conversational AI

- Progressive token-by-token response generation.
- NDJSON streaming between the Go backend and React frontend.
- AbortController-based generation cancellation.
- Context-aware streaming with conversation memory.
- Time to First Token (TTFT) measurement.
- Token generation throughput monitoring.
- Total inference latency measurement.
- GPU-accelerated local inference using Apple Metal.
- Model keep-alive optimization to reduce cold-start latency.
- Qwen 2.5 7B for multilingual conversational generation.

### Streaming Architecture

```mermaid
flowchart LR
    A[User Input] --> B[React Frontend]
    B --> C[Go Streaming API]
    C --> D[Conversation Memory]
    D --> E[Ollama Qwen 7B]
    E --> F[Token Stream]
    F --> C
    C --> G[Progressive Text Rendering]
    G --> H[Sarvam TTS]
    H --> I[Audio Playback]
```

### LLM Performance Metrics

| Metric | Description |
|---|---|
| TTFT | Time until the first generated token |
| Tokens per second | Model generation throughput |
| Total latency | Complete response generation time |
| Token count | Number of generated tokens |

Streaming improves perceived responsiveness by displaying
generated text before the complete response is available.
It does not necessarily reduce total inference time.

## System Architecture

```mermaid
flowchart TD
    A[React Frontend] --> B[Go REST API]
    B --> C[FFmpeg Audio Processing]
    C --> D[Audio Segmentation]
    D --> E[Concurrent Worker Pool]

    E --> F[Sarvam STT]
    E --> G[Whisper Base]
    E --> H[Whisper Medium]

    F --> I[Ordered Transcript Reconstruction]
    G --> I
    H --> I

    I --> J[Conversation Engine]
    B --> J
    J --> K[Session Memory]
    K --> L[Ollama - Qwen 2.5]
    L --> M[Generated Response]
    M --> N[Sarvam Bulbul v3 TTS]
    N --> A
    M --> A

    I --> O[Speech Intelligence Lab]
    O --> P[WER / CER / RTF / Latency]
    P --> A
```

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React, Vite, JavaScript, CSS |
| Backend | Go, net/http |
| Speech recognition | Sarvam AI, Whisper.cpp |
| Large language model | Qwen 2.5 3B |
| Local inference | Ollama |
| Speech synthesis | Sarvam Bulbul v3 |
| Audio processing | FFmpeg, FFprobe |
| Concurrency | Goroutines, channels, worker pools |
| Conversation memory | Mutex-protected in-memory sessions |
| Evaluation | Levenshtein distance, WER, CER, RTF |
| Communication | REST APIs, JSON, multipart audio uploads |
| Version control | Git, GitHub |

---

## Performance Benchmarks

### Experimental Environment

- Hardware: Apple MacBook Air M4
- Unified memory: 16 GB
- Operating system: macOS
- Audio sample: Code-switched English, Hindi, and Gujarati speech
- Audio duration: 25 seconds
- Benchmark methodology: Two concurrent benchmark runs

### Speech Recognition Latency

| Model | Run 1 | Run 2 | Average Latency | Average RTF |
|---|---:|---:|---:|---:|
| Sarvam AI | 941 ms | 1,137 ms | 1,039 ms | 0.0416 |
| Whisper Base | 3,113 ms | 2,596 ms | 2,854.5 ms | 0.1142 |
| Whisper Medium | 14,740 ms | 14,693 ms | 14,716.5 ms | 0.5887 |

All three providers processed the sample faster than its original audio duration.

In these runs, Sarvam achieved approximately 2.75× lower processing time than Whisper Base and 14.16× lower processing time than Whisper Medium.

### Long-Audio Processing

An additional experiment evaluated automatic segmentation using a 43.92-second multilingual recording.

| Metric | Sarvam AI | Whisper Base |
|---|---:|---:|
| Audio duration | 43.92 s | 43.92 s |
| Processing latency | 1,046 ms | 12,178 ms |
| Total server latency | 1,097 ms | 12,243 ms |
| Real-Time Factor | 0.0238 | 0.2773 |

Automatic segmentation successfully enabled Sarvam transcription beyond the original endpoint's 30-second audio limit.

Whisper Base exhibited repetitive transcription hallucinations in this experiment, highlighting the importance of silence-aware segmentation and output quality evaluation.

### Conversational AI Performance

| Operation | Observed latency |
|---|---:|
| Initial AI response | 1,054 ms |
| Context-aware follow-up | 237 ms |
| Gujarati translation generation | 841 ms |

The conversational memory test successfully retained a user's name across successive requests.

The Gujarati translation test revealed grammatical and script-consistency issues, motivating further multilingual model evaluation.

### Benchmark Limitations

These results represent a small experimental sample rather than a comprehensive model evaluation.

Performance depends on hardware, network conditions, audio duration, model configuration, and concurrent resource usage.

Latency measurements do not establish transcription accuracy. Reliable WER and CER comparisons require manually verified reference transcripts and consistent writing-system conventions.

---

## Evaluation Methodology

### Word Error Rate

WER measures word-level transcription errors relative to a reference transcript.

$$
WER = \frac{S+D+I}{N}\times100
$$

Where:

- S = word substitutions
- D = word deletions
- I = word insertions
- N = total reference words

### Character Error Rate

CER evaluates transcription errors at the character level.

$$
CER = \frac{S_c+D_c+I_c}{N_c}\times100
$$

The current implementation evaluates normalized Unicode code points rather than grapheme clusters.

### Real-Time Factor

RTF measures processing time relative to audio duration.

$$
RTF = \frac{T_{processing}}{T_{audio}}
$$

- RTF < 1: Processing faster than the recording duration.
- RTF = 1: Processing at the recording duration.
- RTF > 1: Processing slower than the recording duration.

An RTF below one does not necessarily imply real-time streaming capability.

### Levenshtein Distance

WER and CER are calculated using dynamic programming to determine the minimum number of insertions, deletions, and substitutions between the reference and predicted sequences.

The Speech Lab uses a space-optimized implementation.

- Time complexity: O(mn)
- Auxiliary space complexity: O(n)

---

## Installation and Setup

### Prerequisites

- Go 1.25 or compatible newer version
- Node.js and npm compatible with the project's Vite version
- FFmpeg and FFprobe
- Ollama
- Whisper.cpp
- Sarvam AI API key for cloud speech recognition and synthesis

### 1. Clone the repository

```bash
git clone https://github.com/vaishvi124/ai-voice-agent.git
cd ai-voice-agent
```

### 2. Install system dependencies

For macOS using Homebrew:

```bash
brew install ffmpeg ollama whisper-cpp
```

### 3. Configure the Sarvam API key

Obtain an API key from Sarvam AI and configure it as an environment variable in the terminal used to start the backend.

```bash
export SARVAM_API_KEY="your_api_key"
```

Never commit API keys or credentials to GitHub.

### 4. Configure the local LLM

Start Ollama:

```bash
ollama serve
```

In a separate terminal:

```bash
ollama pull qwen2.5:3b
```

Verify the installation:

```bash
ollama list
```

### 5. Configure Whisper models

Download the multilingual Whisper Base and Medium GGML model files from the official Whisper.cpp model distribution.

Place the following files in the project root:

```text
ggml-base.bin
ggml-medium.bin
```

Model weights are intentionally excluded from version control.

### 6. Start the Go backend

From the project root:

```bash
go mod download
go test ./...
go run ./cmd/server
```

Backend URL:

```text
http://localhost:8080
```

Health endpoint:

```text
http://localhost:8080/health
```

### 7. Start the React frontend

Open a separate terminal:

```bash
cd frontend
npm install
npm run dev
```

Open:

```text
http://localhost:5173
```

Keep the Go backend, React frontend, and Ollama services running while using the application.

### Service Configuration

| Service | Port |
|---|---:|
| React frontend | 5173 |
| Go backend | 8080 |
| Ollama | 11434 |

---

## API Reference

| Method | Endpoint | Description |
|---|---|---|
| GET | `/health` | Backend health check |
| GET | `/api/providers` | Available recognition providers |
| POST | `/api/transcribe` | Audio transcription |
| POST | `/api/chat` | Context-aware AI conversation |
| POST | `/api/translate` | Multilingual translation |
| POST | `/api/speak` | Text-to-speech generation |
| POST | `/api/reset` | Reset conversation session |

### Speech Recognition

```bash
curl -X POST http://localhost:8080/api/transcribe \
  -F "audio=@audio/sample.wav" \
  -F "provider=sarvam"
```

### AI Conversation

```bash
curl http://localhost:8080/api/chat \
  -H "Content-Type: application/json" \
  -d '{"session_id":"demo","message":"Explain artificial intelligence."}'
```

### Translation

```bash
curl http://localhost:8080/api/translate \
  -H "Content-Type: application/json" \
  -d '{"text":"Hello, how are you?","target_language":"Gujarati"}'
```

### Speech Synthesis

```bash
curl --fail http://localhost:8080/api/speak \
  -H "Content-Type: application/json" \
  -d '{"text":"Welcome to VoxBridge AI.","language":"en-IN"}' \
  --output response.wav
```

### CLI Benchmarking

Run the local speech recognition benchmark:

```bash
go run ./cmd/benchmark audio/sample.wav
```

Include Sarvam AI:

```bash
ENABLE_SARVAM=true go run ./cmd/benchmark audio/sample.wav
```

The CLI benchmark evaluates providers concurrently, while the web-based Speech Lab evaluates them sequentially to reduce resource contention.

---

### Streaming Chat API

**POST `/api/chat/stream`**

Streams AI-generated text using newline-delimited JSON.

```bash
curl -N http://localhost:8080/api/chat/stream \
  -H "Content-Type: application/json" \
  -d '{"session_id":"demo","message":"Explain AI."}'
```

Supported event types:

- `token`: Incremental generated text.
- `done`: Final response and performance metrics.
- `error`: Generation failure.
```

## Engineering Highlights

- Hybrid local-cloud AI architecture.
- Concurrent speech recognition using Go goroutines.
- Bounded worker pools and buffered channels.
- Ordered aggregation of asynchronous transcription results.
- Audio preprocessing and format normalization.
- Context-aware HTTP requests and timeout management.
- Thread-safe conversation sessions.
- Dynamic programming-based speech recognition evaluation.
- API latency instrumentation.
- Multipart upload validation.
- Temporary file lifecycle management.
- Environment-based credential management.
- Modular frontend and backend architecture.

## Privacy and Resource Management

- Local Whisper inference is available as an alternative to cloud speech recognition.
- Conversational LLM inference runs locally through Ollama.
- Sarvam speech recognition and synthesis require sending the relevant audio or text to its cloud API.
- API credentials are stored outside source code.
- Personal recordings and generated benchmark transcripts are excluded from version control.
- Audio uploads are subject to size and duration limits.
- The development backend binds to localhost.
- Conversation sessions are currently stored in memory.

## Current Limitations

- Hindi and Gujarati generation quality requires further improvement.
- Fixed-duration segmentation may split words at audio boundaries.
- Local Whisper models may produce repetition hallucinations.
- Conversation memory is not persistent across server restarts.
- Speech synthesis currently has a per-response text limit.
- Voice interaction is currently turn-based rather than continuously streamed.
- Comprehensive automated test coverage and multilingual accuracy benchmarks are pending.
- The application is intended for local development and research experimentation, not production deployment.

## Future Enhancements

- Dedicated Indian-language translation models.
- Improved multilingual language routing.
- Larger local LLM evaluation.
- Streaming LLM responses.
- WebSocket-based audio communication.
- Voice Activity Detection (VAD).
- Silence-aware audio segmentation.
- Interruptible voice responses.
- Persistent conversation history.
- Audio synthesis caching.
- Expanded multilingual benchmark datasets.
- Automated integration and unit testing.
- Docker-based deployment.

## Author

**Vaishvi Shah**

MS in Computer Science  
University of Southern California

Research interests: Artificial Intelligence, Machine Learning, Natural Language Processing, Speech Intelligence, and AI Systems Engineering.

[GitHub Profile](https://github.com/vaishvi124)

---

VoxBridge AI is an independent research-oriented portfolio project exploring multilingual speech intelligence and efficient conversational AI systems.