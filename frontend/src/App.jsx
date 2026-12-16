
import { useEffect, useState } from "react";
import {
  AudioLines,
  Mic,
  Languages,
  ChartNoAxesColumn,
  Cpu,
  Code,
  CircleHelp,
} from "lucide-react";

import VoiceAssistant from "./components/VoiceAssistant";
import Translator from "./components/Translator";
import SpeechLab from "./components/SpeechLab";
import { request } from "./api";
import "./App.css";

const tabs = [
  { id: "assistant", label: "Voice Assistant", icon: Mic },
  { id: "translator", label: "Translator", icon: Languages },
  { id: "lab", label: "Speech Lab", icon: ChartNoAxesColumn },
];

function App() {
  const [page, setPage] = useState("assistant");
  const [online, setOnline] = useState(false);

  useEffect(() => {
    async function checkHealth() {
      try {
        await request("/health");
        setOnline(true);
      } catch {
        setOnline(false);
      }
    }

    checkHealth();

    const interval = setInterval(checkHealth, 10000);

    return () => clearInterval(interval);
  }, []);

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">
            <AudioLines size={27} />
          </div>

          <div>
            <h2>VoxBridge<span> AI</span></h2>
            <p>Voice Intelligence</p>
          </div>
        </div>

        <div className="nav-label">WORKSPACE</div>

        <nav>
          {tabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              className={`nav-item ${page === id ? "active" : ""}`}
              onClick={() => setPage(id)}
            >
              <Icon size={20} />
              {label}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="engine-card">
            <Cpu size={20} />

            <div>
              <strong>Local AI Engine</strong>
              <p>Qwen 2.5 · 7B</p>
            </div>
          </div>

          <a
            className="sidebar-link"
            href="https://github.com/vaishvi124/ai-voice-agent"
            target="_blank"
            rel="noreferrer"
          >
            <Code size={18} />
            Source Code
          </a>

          <div className="sidebar-link">
            <CircleHelp size={18} />
            English · Hindi · Gujarati
          </div>
        </div>
      </aside>

      <main className="workspace">
        <header className="topbar">
          <div>
            <span className="eyebrow">
              MULTILINGUAL AI PLATFORM
            </span>

            <h3>
              {tabs.find((tab) => tab.id === page)?.label}
            </h3>
          </div>

          <div className={`connection ${online ? "online" : "offline"}`}>
            <span className="status-dot" />
            {online ? "Backend connected" : "Backend offline"}
          </div>
        </header>

        <div className="page-content">
          <section hidden={page !== "assistant"}>
            <VoiceAssistant />
          </section>

          <section hidden={page !== "translator"}>
            <Translator />
          </section>

          <section hidden={page !== "lab"}>
            <SpeechLab />
          </section>
        </div>
      </main>
    </div>
  );
}

export default App;
