import React, { useState, useRef, useEffect } from "react";
import { Terminal, Send, ArrowRight, Loader2 } from "lucide-react";

interface Message {
  role: "user" | "copilot";
  content: string;
}

export default function HackerCopilot() {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "copilot",
      content: "SENTINEL COMPILER SHELL ONLINE.\nAsk me any questions about configuring dlib, MediaPipe, building custom buzzer electronics, or optimizing frame rates on low-power devices.",
    },
  ]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  // Auto-scroll to latest console line
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isLoading]);

  const handleSend = async (textToSend: string) => {
    if (!textToSend.trim() || isLoading) return;

    const userMsg: Message = { role: "user", content: textToSend };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setIsLoading(true);

    try {
      // Map message history
      const history = messages.slice(1).map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: textToSend, history }),
      });

      if (!res.ok) {
        throw new Error("Terminal link interrupted");
      }

      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        { role: "copilot", content: data.reply || "No feedback from neural link." },
      ]);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        { role: "copilot", content: `ERROR: ${err.message || "Failed to parse API stream. Verify env credentials."}` },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const presetQuestions = [
    "How to install dlib on Windows without C++ compiler errors?",
    "How do I boost OpenCV frames per second (FPS) on a Raspberry Pi?",
    "Explain the mathematics behind EAR (Eye Aspect Ratio)",
  ];

  return (
    <div id="hacker-copilot-panel" className="bg-[#020804] border border-emerald-900/60 rounded-lg p-5 shadow-lg shadow-emerald-950/20 flex flex-col h-[520px]">
      {/* Title block */}
      <div className="flex justify-between items-center mb-3 border-b border-emerald-950 pb-2">
        <div className="flex items-center gap-2">
          <Terminal size={16} className="text-emerald-400 animate-pulse" />
          <h3 className="text-emerald-400 font-mono text-sm font-bold tracking-wider">
            AI EMBEDDED GUARDIAN COPILOT
          </h3>
        </div>
        <div className="text-[10px] font-mono text-emerald-500 bg-emerald-950/40 border border-emerald-900 px-2 py-0.5 rounded">
          SSH: ROOT@SENTINEL-CORE
        </div>
      </div>

      {/* Terminal lines stream */}
      <div
        ref={scrollRef}
        className="flex-1 bg-black/90 rounded border border-emerald-950 p-4 font-mono text-xs overflow-y-auto space-y-4 scrollbar-thin scrollbar-thumb-emerald-950 scrollbar-track-black"
      >
        {messages.map((m, i) => (
          <div key={i} className="space-y-1">
            <div className="flex items-center gap-1.5 text-[10px] font-semibold">
              <span className={m.role === "user" ? "text-amber-400" : "text-emerald-400"}>
                {m.role === "user" ? "user@host:~$" : "sentinel@ai-neural-link:~#"}
              </span>
              <span className="text-emerald-800">[{new Date().toLocaleTimeString()}]</span>
            </div>
            
            {/* Render with formatting support */}
            <div className={`whitespace-pre-wrap pl-2 leading-relaxed ${m.role === "user" ? "text-amber-300" : "text-emerald-300"}`}>
              {m.content}
            </div>
          </div>
        ))}

        {isLoading && (
          <div className="flex items-center gap-2 text-emerald-500 text-[11px] animate-pulse">
            <Loader2 size={12} className="animate-spin" />
            COMPUTING KERNEL RESPONSES...
          </div>
        )}
      </div>

      {/* Quick reference inputs */}
      <div className="mt-3 space-y-1.5">
        <span className="text-[10px] font-mono text-emerald-600 uppercase tracking-widest">
          Preset Knowledge Queries:
        </span>
        <div className="flex flex-col gap-1">
          {presetQuestions.map((q, idx) => (
            <button
              id={`preset-q-${idx}`}
              key={idx}
              disabled={isLoading}
              onClick={() => handleSend(q)}
              className="text-left font-mono text-[11px] text-emerald-500 hover:text-emerald-300 bg-black/40 hover:bg-emerald-950/20 border border-emerald-950 hover:border-emerald-900 rounded py-1 px-2 transition flex items-center justify-between group"
            >
              <span>{q}</span>
              <ArrowRight size={10} className="text-emerald-700 group-hover:text-emerald-400 transition" />
            </button>
          ))}
        </div>
      </div>

      {/* Inputs form */}
      <form
        id="copilot-input-form"
        onSubmit={(e) => {
          e.preventDefault();
          handleSend(input);
        }}
        className="mt-4 flex gap-2"
      >
        <div className="relative flex-1">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 font-mono text-xs text-emerald-600">
            $
          </span>
          <input
            id="copilot-terminal-input"
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={isLoading}
            placeholder="Ask AI Copilot for scripts, hardware advice..."
            className="w-full bg-black border border-emerald-950 rounded py-2 pl-7 pr-3 font-mono text-xs text-emerald-300 outline-none focus:border-emerald-500 placeholder-emerald-800 transition"
          />
        </div>
        <button
          id="btn-send-copilot"
          type="submit"
          disabled={isLoading || !input.trim()}
          className="bg-emerald-950 border border-emerald-800/80 hover:bg-emerald-900 hover:border-emerald-600 text-emerald-400 disabled:opacity-50 py-2 px-4 rounded transition flex items-center gap-1"
        >
          <Send size={12} />
          <span className="text-xs font-mono font-bold uppercase">SEND</span>
        </button>
      </form>
    </div>
  );
}
