
import { useState, useRef, useEffect } from "react";
import {
  Languages,
  ArrowRight,
  Volume2,
  Copy,
  LoaderCircle,
  Upload,
  Trash2,
} from "lucide-react";

import { request, postJSON } from "../api";

const languages = {
  English: "en-IN",
  Hindi: "hi-IN",
  Gujarati: "gu-IN",
};

export default function Translator() {
  const [text, setText] = useState("");
  const [translation, setTranslation] = useState("");
  const [target, setTarget] = useState("Gujarati");
  const [outputLanguage, setOutputLanguage] = useState("Gujarati");
  const [provider, setProvider] = useState("sarvam");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [latency, setLatency] = useState(null);
  const [copied, setCopied] = useState(false);

  const fileInput = useRef(null);
  const player = useRef(null);
  const audioURL = useRef(null);

  useEffect(() => {
    return () => {
      player.current?.pause();

      if (audioURL.current) {
        URL.revokeObjectURL(audioURL.current);
      }
    };
  }, []);

  async function translate() {
    if (!text.trim() || busy) return;

    setBusy(true);
    setError("");
    setTranslation("");
    setLatency(null);
    setCopied(false);
    setStatus("Translating...");

    try {
      const data = await postJSON("/api/translate", {
        text: text.trim(),
        target_language: target,
      });

      setTranslation(data.translation);
      setOutputLanguage(target);
      setLatency(data.latency_ms);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
      setStatus("");
    }
  }

  async function uploadAudio(file) {
    if (!file || busy) return;

    setBusy(true);
    setError("");
    setStatus("Transcribing audio...");
    setTranslation("");
    setLatency(null);

    try {
      const form = new FormData();

      form.append("audio", file);
      form.append("provider", provider);

      const response = await request("/api/transcribe", {
        method: "POST",
        body: form,
      });

      const data = await response.json();

      setText(data.transcription);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
      setStatus("");
    }
  }

  async function speak() {
    if (!translation || busy) return;

    setBusy(true);
    setError("");
    setStatus("Generating voice...");

    try {
      player.current?.pause();

      const response = await request("/api/speak", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          text: Array.from(translation).slice(0, 500).join(""),
          language: languages[outputLanguage],
        }),
      });

      const blob = await response.blob();

      if (audioURL.current) {
        URL.revokeObjectURL(audioURL.current);
      }

      audioURL.current = URL.createObjectURL(blob);

      player.current = new Audio(audioURL.current);

      await player.current.play();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
      setStatus("");
    }
  }

  async function copyTranslation() {
    try {
      await navigator.clipboard.writeText(translation);
      setCopied(true);
    } catch {
      setError("Unable to copy translation.");
    }
  }

  function clear() {
    player.current?.pause();
    setText("");
    setTranslation("");
    setLatency(null);
    setError("");
    setCopied(false);
  }

  return (
    <div className="translator-page">
      <div className="page-heading">
        <div>
          <span className="eyebrow">
            MULTILINGUAL COMMUNICATION
          </span>

          <h1>Beyond language barriers.</h1>

          <p>
            Translate text and spoken audio across
            English, Hindi and Gujarati.
          </p>
        </div>

        <button
          className="secondary-button"
          onClick={clear}
          disabled={busy}
        >
          <Trash2 size={16} />
          Clear
        </button>
      </div>

      <div className="translation-settings">
        <div>
          <Languages size={22} />
          <span>Multilingual input</span>
        </div>

        <ArrowRight size={22} />

        <select
          value={target}
          disabled={busy}
          onChange={(e) => {
            setTarget(e.target.value);
            setTranslation("");
            setLatency(null);
          }}
        >
          {Object.keys(languages).map((language) => (
            <option key={language}>
              {language}
            </option>
          ))}
        </select>
      </div>

      <div className="translation-grid">
        <div className="translation-card">
          <div className="translation-header">
            <h3>Original text</h3>
            <span>Multilingual input</span>
          </div>

          <textarea
            value={text}
            disabled={busy}
            onChange={(e) => setText(e.target.value)}
            placeholder="Enter text in English, Hindi or Gujarati..."
          />

          <div className="translation-footer">
            <input
              ref={fileInput}
              type="file"
              accept="audio/*"
              hidden
              onChange={(e) => {
                uploadAudio(e.target.files?.[0]);
                e.target.value = "";
              }}
            />

            <button
              className="secondary-button"
              disabled={busy}
              onClick={() => fileInput.current.click()}
            >
              <Upload size={16} />
              Upload audio
            </button>

            <span>{Array.from(text).length} characters</span>
          </div>
        </div>

        <div className="translation-card">
          <div className="translation-header">
            <h3>Translation</h3>
            <span>{target}</span>
          </div>

          <textarea
            readOnly
            value={translation}
            placeholder="Your translated text will appear here..."
          />

          <div className="translation-footer">
            <button
              className="secondary-button"
              disabled={!translation || busy}
              onClick={speak}
            >
              <Volume2 size={16} />
              Listen
            </button>

            <button
              className="secondary-button"
              disabled={!translation || busy}
              onClick={copyTranslation}
            >
              <Copy size={16} />
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
        </div>
      </div>

      <div className="translation-actions">
        <label>
          Audio recognition model

          <select
            value={provider}
            disabled={busy}
            onChange={(e) => setProvider(e.target.value)}
          >
            <option value="sarvam">Sarvam AI</option>
            <option value="whisper-base">Whisper Base</option>
            <option value="whisper-medium">Whisper Medium</option>
          </select>
        </label>

        <button
          className="primary-button"
          disabled={busy || !text.trim()}
          onClick={translate}
        >
          {busy ? (
            <LoaderCircle size={18} className="spin" />
          ) : (
            <Languages size={18} />
          )}

          {busy ? status : "Translate now"}
        </button>
      </div>

      {error && (
        <div className="error-box">{error}</div>
      )}

      <div className="metrics-grid">
        <div className="metric-card">
          <span>Translation latency</span>
          <strong>
            {latency === null ? "—" : `${latency} ms`}
          </strong>
          <small>Measured processing time</small>
        </div>

        <div className="metric-card">
          <span>Supported languages</span>
          <strong>3</strong>
          <small>English, Hindi, Gujarati</small>
        </div>

        <div className="metric-card">
          <span>Translation engine</span>
          <strong>Qwen</strong>
          <small>Local LLM inference</small>
        </div>
      </div>
    </div>
  );
}
