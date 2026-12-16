
import { useEffect, useRef, useState } from "react";
import {
  Mic,
  Square,
  Send,
  AudioLines,
  Volume2,
  RotateCcw,
  LoaderCircle,
  Paperclip,
} from "lucide-react";

import { request, postJSON, streamChat } from "../api";

export default function VoiceAssistant() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [provider, setProvider] = useState("sarvam");
  const [language, setLanguage] = useState("en-IN");
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [status, setStatus] = useState("Ready to listen");
  const [error, setError] = useState("");
  const [streaming, setStreaming] = useState(false);
const [ttft, setTtft] = useState(null);
const [tokenSpeed, setTokenSpeed] = useState(null);

const abortRef = useRef(null);

  const [metrics, setMetrics] = useState({
    stt: null,
    llm: null,
    tts: null,
  });

  const session = useRef(crypto.randomUUID());
  const recorder = useRef(null);
  const streamRef = useRef(null);
  const chunks = useRef([]);
  const player = useRef(null);
  const audioURL = useRef(null);
  const fileInput = useRef(null);
  const bottom = useRef(null);
  const busyRef = useRef(false);

  useEffect(() => {
    bottom.current?.scrollIntoView({
      behavior: "smooth",
    });
  }, [messages]);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach(
        (track) => track.stop()
      );

      player.current?.pause();

      if (audioURL.current) {
        URL.revokeObjectURL(audioURL.current);
      }
    };
  }, []);

  async function speak(text) {
    player.current?.pause();

    const response = await request("/api/speak", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        text: Array.from(text).slice(0, 500).join(""),
        language,
      }),
    });

    const latency = response.headers.get(
      "X-TTS-Latency-MS"
    );

    setMetrics((old) => ({
      ...old,
      tts: latency ? Number(latency) : null,
    }));

    const blob = await response.blob();

    if (audioURL.current) {
      URL.revokeObjectURL(audioURL.current);
    }

    audioURL.current = URL.createObjectURL(blob);
    player.current = new Audio(audioURL.current);

    await player.current.play();
  }

  
async function generateReply(text) {
    const controller = new AbortController();
  
    abortRef.current = controller;
  
    setStreaming(true);
    setTtft(null);
    setTokenSpeed(null);
  
    setMessages((old) => [
      ...old,
      { role: "user", text },
      { role: "assistant", text: "" },
    ]);
  
    setStatus("Thinking...");
  
    const responseLanguages = {
      "en-IN": "English",
      "hi-IN": "Hindi",
      "gu-IN": "Gujarati",
    };
  
    const selectedLanguage = responseLanguages[language];
  
    let answer = "";
  
    try {
      const data = await streamChat(
        {
          session_id: session.current,
          message: `Respond in ${selectedLanguage}.
  Use natural grammar and short sentences.
  Use Hindi, not Marathi, when Hindi is selected.
  Use Gujarati script when Gujarati is selected.
  
  User message: ${text}`,
        },
  
        (token) => {
          answer += token;
  
          setStatus("Generating response...");
  
          const currentAnswer = answer;
  
          setMessages((old) => [
            ...old.slice(0, -1),
            {
              role: "assistant",
              text: currentAnswer,
            },
          ]);
        },
  
        controller.signal
      );
  
      setTtft(data.ttft_ms);
      setTokenSpeed(data.tokens_per_second);
  
      setMetrics((old) => ({
        ...old,
        llm: data.latency_ms,
      }));
  
      setStreaming(false);
  
      if (autoSpeak && !controller.signal.aborted) {
        setStatus("Generating voice...");
  
        try {
          await speak(data.reply);
        } catch {
          setError(
            "Response received, but voice playback failed."
          );
        }
      }
    } catch (err) {
      if (err.name === "AbortError") {
        setStatus("Generation stopped");
      } else {
        setError(err.message);
      }
  
      setMessages((old) => {
        if (!answer.trim()) {
          return old.slice(0, -1);
        }
  
        return [
          ...old.slice(0, -1),
          {
            role: "assistant",
            text: answer + "\n\n[Response interrupted]",
          },
        ];
      });
    } finally {
      setStreaming(false);
      abortRef.current = null;
    }
  }
  

  async function sendMessage(event) {
    event?.preventDefault();

    const text = input.trim();

    if (!text || busyRef.current || recording) return;

    busyRef.current = true;
    setBusy(true);
    setError("");
    setInput("");

    setMetrics({
      stt: null,
      llm: null,
      tts: null,
    });

    try {
      await generateReply(text);
    } catch (err) {
      setError(err.message);
    } finally {
      busyRef.current = false;
      setBusy(false);
      setStatus("Ready to listen");
    }
  }

  async function processAudio(blob, filename) {
    if (busyRef.current) return;

    busyRef.current = true;
    setBusy(true);
    setError("");
    setStatus("Transcribing audio...");

    setMetrics({
      stt: null,
      llm: null,
      tts: null,
    });

    try {
      const form = new FormData();

      form.append("audio", blob, filename);
      form.append("provider", provider);

      const response = await request(
        "/api/transcribe",
        {
          method: "POST",
          body: form,
        }
      );

      const data = await response.json();

      setMetrics((old) => ({
        ...old,
        stt: data.latency_ms,
      }));

      await generateReply(data.transcription);
    } catch (err) {
      setError(err.message);
    } finally {
      busyRef.current = false;
      setBusy(false);
      setStatus("Ready to listen");
    }
  }

  async function startRecording() {
    if (busyRef.current || recording) return;

    setError("");
    player.current?.pause();

    try {
      const stream =
        await navigator.mediaDevices.getUserMedia({
          audio: true,
        });

      streamRef.current = stream;
      chunks.current = [];

      const mediaRecorder = new MediaRecorder(stream);
      recorder.current = mediaRecorder;

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunks.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        const mime =
          mediaRecorder.mimeType || "audio/webm";

        const blob = new Blob(chunks.current, {
          type: mime,
        });

        stream.getTracks().forEach(
          (track) => track.stop()
        );

        setRecording(false);

        const extension = mime.includes("mp4")
          ? "m4a"
          : mime.includes("ogg")
            ? "ogg"
            : "webm";

        await processAudio(
          blob,
          `recording.${extension}`
        );
      };

      mediaRecorder.start();
      setRecording(true);
      setStatus("Listening...");
    } catch (err) {
      streamRef.current?.getTracks().forEach(
        (track) => track.stop()
      );

      setError(
        "Unable to access microphone: " + err.message
      );
    }
  }

  function stopRecording() {
    if (recorder.current?.state === "recording") {
      recorder.current.stop();
    }
  }

  async function resetChat() {
    try {
      await postJSON("/api/reset", {
        session_id: session.current,
      });

      session.current = crypto.randomUUID();

      player.current?.pause();
      setMessages([]);
      setError("");

      setMetrics({
        stt: null,
        llm: null,
        tts: null,
      });
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="assistant-page">
      <div className="page-heading">
        <div>
          <span className="eyebrow">
            YOUR PERSONAL AI COMPANION
          </span>

          <h1>Speak naturally.</h1>

          <p>
            Connect across languages with intelligent
            voice conversations.
          </p>
        </div>

        <button
          className="secondary-button"
          onClick={resetChat}
          disabled={busy || recording}
        >
          <RotateCcw size={16} />
          New conversation
        </button>
      </div>

      <div className="settings-panel">
        <label>
          Speech recognition
          <select
            value={provider}
            disabled={busy || recording}
            onChange={(e) => setProvider(e.target.value)}
          >
            <option value="sarvam">Sarvam AI</option>
            <option value="whisper-base">
              Whisper Base
            </option>
            <option value="whisper-medium">
              Whisper Medium
            </option>
          </select>
        </label>

        <label>
          Voice language
          <select
            value={language}
            disabled={busy || recording}
            onChange={(e) => setLanguage(e.target.value)}
          >
            <option value="en-IN">English</option>
            <option value="hi-IN">Hindi</option>
            <option value="gu-IN">Gujarati</option>
          </select>
        </label>

        <label className="toggle-label">
          <input
            type="checkbox"
            checked={autoSpeak}
            onChange={(e) => setAutoSpeak(e.target.checked)}
          />
          Automatic voice reply
        </label>
      </div>

      <div className="voice-panel">
        <div className={`voice-orb ${recording ? "recording" : ""}`}>
          <button
            className="mic-button"
            disabled={busy}
            onClick={
              recording ? stopRecording : startRecording
            }
          >
            {recording ? (
              <Square size={30} />
            ) : busy ? (
              <LoaderCircle size={32} className="spin" />
            ) : (
              <Mic size={34} />
            )}
          </button>
        </div>

        <h2>{status}</h2>

        <p>
          {recording
            ? "Click again when you finish speaking"
            : "Click the microphone to start speaking"}
        </p>

        <div className={`waveform ${recording ? "animated" : ""}`}>
          {[12, 22, 35, 18, 42, 26, 48, 20, 35, 14, 28, 12].map(
            (height, index) => (
              <span
                key={index}
                style={{
                  height,
                  animationDelay: `${index * 0.08}s`,
                }}
              />
            )
          )}
        </div>
      </div>

      {streaming && (
  <div className="stream-controls">
    <button
      className="stop-button"
      onClick={() => abortRef.current?.abort()}
    >
      <Square size={16} />
      Stop generation
    </button>
  </div>
)}
      <div className="chat-panel">
        {messages.length === 0 && (
          <div className="empty-chat">
            <AudioLines size={30} />
            <h3>Your conversation starts here</h3>
            <p>Speak, type or upload an audio recording.</p>
          </div>
        )}

        {messages.map((message, index) => (
          <div
            key={index}
            className={`message ${message.role}`}
          >
            <div className="message-label">
              {message.role === "user"
                ? "You"
                : "VoxBridge AI"}
            </div>

            <p>{message.text}</p>

            {message.role === "assistant" && (
              <button
                className="icon-button"
                disabled={busy || recording}
                onClick={() =>
                  speak(message.text).catch((err) =>
                    setError(err.message)
                  )
                }
                title="Play response"
              >
                <Volume2 size={17} />
              </button>
            )}
          </div>
        ))}

        <div ref={bottom} />
      </div>

      {error && <div className="error-box">{error}</div>}

      <form className="composer" onSubmit={sendMessage}>
        <input
          ref={fileInput}
          type="file"
          accept="audio/*"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];

            if (file) processAudio(file, file.name);

            e.target.value = "";
          }}
        />

        <button
          type="button"
          className="icon-button"
          disabled={busy || recording}
          onClick={() => fileInput.current.click()}
          title="Upload audio"
        >
          <Paperclip size={22} />
        </button>

        <input
          className="message-input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask anything or speak naturally..."
          disabled={busy || recording}
        />

        <button
          className="primary-button"
          disabled={busy || recording || !input.trim()}
          type="submit"
        >
          <Send size={19} />
        </button>
      </form>

      </div>
  );
}
