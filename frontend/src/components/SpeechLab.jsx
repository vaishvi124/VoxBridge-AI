
import { useState, useRef } from "react";
import {
  Upload,
  FlaskConical,
  Play,
  LoaderCircle,
  Clock,
  AudioLines,
  Download,
} from "lucide-react";

import { request } from "../api";

const providers = [
  {
    id: "sarvam",
    name: "Sarvam AI",
    type: "Cloud inference",
  },
  {
    id: "whisper-base",
    name: "Whisper Base",
    type: "Local inference",
  },
  {
    id: "whisper-medium",
    name: "Whisper Medium",
    type: "Local inference",
  },
];

function editDistance(a, b) {
  let previous = Array.from(
    { length: b.length + 1 },
    (_, i) => i
  );

  for (let i = 1; i <= a.length; i++) {
    const current = [i];

    for (let j = 1; j <= b.length; j++) {
      current[j] = Math.min(
        current[j - 1] + 1,
        previous[j] + 1,
        previous[j - 1] +
          (a[i - 1] === b[j - 1] ? 0 : 1)
      );
    }

    previous = current;
  }

  return previous[b.length];
}

function normalize(text) {
  return text
    .normalize("NFC")
    .toLowerCase()
    .replace(/\p{P}/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

function calculateErrors(reference, hypothesis) {
  const ref = normalize(reference);
  const hyp = normalize(hypothesis);

  if (!ref) return { wer: null, cer: null };

  const refWords = ref.split(" ");
  const hypWords = hyp ? hyp.split(" ") : [];

  const refChars = Array.from(ref.replace(/\s/g, ""));
  const hypChars = Array.from(hyp.replace(/\s/g, ""));

  return {
    wer:
      (editDistance(refWords, hypWords) /
        refWords.length) * 100,

    cer:
      (editDistance(refChars, hypChars) /
        refChars.length) * 100,
  };
}

export default function SpeechLab() {
  const [file, setFile] = useState(null);
  const [reference, setReference] = useState("");
  const [selected, setSelected] = useState([
    "sarvam",
    "whisper-base",
    "whisper-medium",
  ]);

  const [results, setResults] = useState([]);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  const fileInput = useRef(null);

  function toggleProvider(id) {
    setSelected((old) =>
      old.includes(id)
        ? old.filter((item) => item !== id)
        : [...old, id]
    );
  }

  async function runBenchmark() {
    if (!file || !selected.length || busy) return;

    setBusy(true);
    setResults([]);
    setError("");

    for (const provider of providers.filter(
      (p) => selected.includes(p.id)
    )) {
      setStatus(`Testing ${provider.name}...`);

      try {
        const form = new FormData();

        form.append("audio", file);
        form.append("provider", provider.id);

        const response = await request(
          "/api/transcribe",
          {
            method: "POST",
            body: form,
          }
        );

        const data = await response.json();

        const scores = calculateErrors(
          reference,
          data.transcription
        );

        setResults((old) => [
          ...old,
          {
            ...data,
            ...scores,
            name: provider.name,
          },
        ]);
      } catch (err) {
        setResults((old) => [
          ...old,
          {
            name: provider.name,
            error: err.message,
          },
        ]);
      }
    }

    setBusy(false);
    setStatus("");
  }

  const successful = results.filter(
    (result) => !result.error
  );

  const fastest = successful.length
    ? successful.reduce((a, b) =>
        a.total_ms < b.total_ms ? a : b
      )
    : null;

  const maxLatency = Math.max(
    1,
    ...successful.map((r) => r.total_ms)
  );

  function downloadCSV() {
    const rows = [
      [
        "Provider",
        "Processing Latency (ms)",
        "Server Latency (ms)",
        "Duration (s)",
        "RTF",
        "WER (%)",
        "CER (%)",
        "Transcription",
        "Error",
      ],
      ...results.map((r) => [
        r.name,
        r.latency_ms,
        r.total_ms,
        r.audio_duration,
        r.rtf,
        r.wer,
        r.cer,
        r.transcription,
        r.error,
      ]),
    ];

    const csv = rows
      .map((row) =>
        row
          .map((value) => {
            let text = String(value ?? "");

            if (/^[=+\-@\t\r]/.test(text)) {
              text = "'" + text;
            }

            return `"${text.replace(/"/g, '""')}"`;
          })
          .join(",")
      )
      .join("\n");

    const blob = new Blob(
      ["\uFEFF", csv],
      { type: "text/csv;charset=utf-8" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "voxbridge-benchmark.csv";
    link.click();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <div className="speech-lab">
      <div className="page-heading">
        <div>
          <span className="eyebrow">
            SPEECH AI RESEARCH
          </span>

          <h1>Speech Intelligence Lab.</h1>

          <p>
            Evaluate multilingual speech recognition
            using real audio and measurable results.
          </p>
        </div>

        <FlaskConical size={38} color="#5eead4" />
      </div>

      <div className="lab-upload">
        <AudioLines size={36} color="#5eead4" />

        <h2>
          {file ? file.name : "Upload a test recording"}
        </h2>

        <p>
          Use the same recording to compare all models.
        </p>

        <input
          ref={fileInput}
          type="file"
          accept="audio/*"
          hidden
          onChange={(e) => {
            setFile(e.target.files?.[0] || null);
            setResults([]);
          }}
        />

        <button
          className="secondary-button"
          disabled={busy}
          onClick={() => fileInput.current.click()}
        >
          <Upload size={17} />
          Choose audio
        </button>
      </div>

      <h3 className="lab-section-title">
        Select recognition models
      </h3>

      <div className="lab-provider-grid">
        {providers.map((provider) => (
          <label
            key={provider.id}
            className={`lab-provider ${
              selected.includes(provider.id)
                ? "selected"
                : ""
            }`}
          >
            <input
              type="checkbox"
              checked={selected.includes(provider.id)}
              disabled={busy}
              onChange={() =>
                toggleProvider(provider.id)
              }
            />

            <div>
              <strong>{provider.name}</strong>
              <p>{provider.type}</p>
            </div>
          </label>
        ))}
      </div>

      <div className="reference-panel">
        <h3>Reference transcript</h3>

        <p>
          Optional: enter the exact words spoken in the
          recording to calculate WER and CER.
          Use matching scripts and transcription conventions.
        </p>

        <textarea
          value={reference}
          disabled={busy}
          onChange={(e) => setReference(e.target.value)}
          placeholder="Enter the correct human-written transcript..."
        />
      </div>

      <div className="lab-actions">
        <button
          className="primary-button"
          disabled={!file || !selected.length || busy}
          onClick={runBenchmark}
        >
          {busy ? (
            <LoaderCircle size={18} className="spin" />
          ) : (
            <Play size={18} />
          )}

          {busy ? status : "Run benchmark"}
        </button>

        <button
          className="secondary-button"
          disabled={!results.length || busy}
          onClick={downloadCSV}
        >
          <Download size={17} />
          Export CSV
        </button>
      </div>

      {error && (
        <div className="error-box">{error}</div>
      )}

      {successful.length > 0 && (
        <>
          <div className="metrics-grid">
            <div className="metric-card">
              <span>Fastest provider</span>
              <strong>{fastest.name}</strong>
              <small>
                {fastest.total_ms} ms server latency
              </small>
            </div>

            <div className="metric-card">
              <span>Audio duration</span>
              <strong>
                {successful[0].audio_duration.toFixed(2)} s
              </strong>
              <small>Input recording length</small>
            </div>

            <div className="metric-card">
              <span>Successful models</span>
              <strong>
                {successful.length}/{selected.length}
              </strong>
              <small>Current benchmark</small>
            </div>
          </div>

          <div className="benchmark-chart">
            <h3>
              <Clock size={19} />
              Server latency comparison
            </h3>

            {successful.map((result) => (
              <div
                className="benchmark-row"
                key={result.name}
              >
                <div className="benchmark-label">
                  <span>{result.name}</span>
                  <strong>{result.total_ms} ms</strong>
                </div>

                <div className="benchmark-track">
                  <div
                    className="benchmark-fill"
                    style={{
                      width: `${
                        (result.total_ms / maxLatency) *
                        100
                      }%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {results.map((result) => (
        <div
          className="benchmark-result"
          key={result.name}
        >
          <h3>{result.name}</h3>

          {result.error ? (
            <p className="error-box">{result.error}</p>
          ) : (
            <>
              <div className="result-stats">
                <div>
                  <span>STT latency</span>
                  <strong>{result.latency_ms} ms</strong>
                </div>

                <div>
                  <span>RTF</span>
                  <strong>{result.rtf.toFixed(4)}</strong>
                </div>

                <div>
                  <span>WER</span>
                  <strong>
                    {result.wer === null
                      ? "N/A"
                      : `${result.wer.toFixed(2)}%`}
                  </strong>
                </div>

                <div>
                  <span>CER</span>
                  <strong>
                    {result.cer === null
                      ? "N/A"
                      : `${result.cer.toFixed(2)}%`}
                  </strong>
                </div>
              </div>

              <div className="transcript-output">
                {result.transcription}
              </div>
            </>
          )}
        </div>
      ))}

      <div className="methodology-panel">
        <h3>Evaluation methodology</h3>

        <p>
          WER: word-level edit distance divided by
          the number of reference words.
        </p>

        <p>
          CER: character-level edit distance divided
          by the number of reference characters.
        </p>

        <p>
          RTF: transcription processing time divided
          by audio duration. Values below 1 indicate
          processing faster than the recording length.
        </p>

        <p>
          Models are tested sequentially to reduce
          resource contention. Results depend on hardware,
          network conditions and audio quality.
        </p>
      </div>
    </div>
  );
}
