import { useState, useRef, useEffect } from "react";
import { MessageSquare, Send, Sparkles, AlertCircle, HelpCircle, ArrowRight } from "lucide-react";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export default function AICopilot() {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      content: `Hello! I am your **Driver Safety System AI Copilot**. I can help you compile, deploy, calibrate, and troubleshoot your Python-based Driver Drowsiness and Distraction Detector on PC, Mac, or hardware like **Raspberry Pi** and **Jetson Nano**.

Ask me anything, or try one of the instant diagnostic shortcuts below!`,
    },
  ]);
  const [input, setInput] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const shortcuts = [
    { label: "Fix dlib CMake error", text: "I'm getting a CMake / C++ build tool error when trying to install dlib on Windows. How can I fix this?" },
    { label: "Optimize Raspberry Pi FPS", text: "My frame rate is very low on Raspberry Pi. What are the best ways to optimize OpenCV/FaceMesh code to run at 30+ FPS?" },
    { label: "Wire active buzzer GPIO", text: "How do I wire a 5V active buzzer to my Raspberry Pi 4 GPIO pins and trigger it in Python?" },
    { label: "Night infrared camera tips", text: "How do I calibrate my drowsiness tracker to work in complete darkness inside a vehicle? What camera hardware do I need?" },
  ];

  const handleSend = async (messageText: string) => {
    if (!messageText.trim() || loading) return;

    setError(null);
    const userMsg: ChatMessage = { role: "user", content: messageText };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      // Map current messages to api history structure
      const history = messages.slice(1).map((msg) => ({
        role: msg.role === "user" ? "user" : "model",
        content: msg.content,
      }));

      const res = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message: messageText,
          history: history,
        }),
      });

      if (!res.ok) {
        throw new Error("Failed to communicate with AI Copilot. Ensure GEMINI_API_KEY is configured.");
      }

      const data = await res.json();
      if (data.error) {
        throw new Error(data.error);
      }

      setMessages((prev) => [...prev, { role: "assistant", content: data.reply }]);
    } catch (err: any) {
      console.error(err);
      setError(err.message || "An unexpected error occurred connecting to Gemini.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  return (
    <div id="copilot-panel" className="bg-slate-900 border border-slate-800/80 rounded-2xl flex flex-col h-[580px] shadow-xl overflow-hidden">
      {/* Header */}
      <div className="bg-slate-950/30 p-5 border-b border-slate-800/60 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="bg-indigo-500/10 p-2 rounded-xl border border-indigo-500/30 shadow-[0_0_12px_rgba(99,102,241,0.08)]">
            <Sparkles size={16} className="text-indigo-400 animate-pulse" />
          </div>
          <div>
            <h3 className="text-xs font-bold tracking-wider text-slate-200 font-display uppercase">
              HARDWARE &amp; DEPLOYMENT COPILOT
            </h3>
            <p className="text-[10px] text-slate-500 font-mono uppercase tracking-wider">
              Powered by Gemini 2.5 Flash
            </p>
          </div>
        </div>
      </div>

      {/* Message Stream */}
      <div className="flex-1 overflow-y-auto p-5 space-y-5 bg-slate-950/20">
        {messages.map((msg, index) => (
          <div
            key={index}
            className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[85%] rounded-2xl p-3.5 text-xs leading-relaxed font-sans ${
                msg.role === "user"
                  ? "bg-indigo-600 text-white rounded-tr-none px-4 py-3 shadow-[0_4px_16px_rgba(99,102,241,0.15)]"
                  : "bg-slate-950/40 text-slate-300 border border-slate-800/80 rounded-tl-none px-4 py-3 shadow-inner"
              }`}
            >
              {/* Manual markdown parsing for lists/bolding */}
              <div className="space-y-2 whitespace-pre-wrap">
                {msg.content.split("\n").map((line, lIdx) => {
                  // Simple bold parser
                  let content = line;
                  const boldRegex = /\*\*(.*?)\*\*/g;
                  const parts = [];
                  let lastIndex = 0;
                  let match; jubilee:

                  while ((match = boldRegex.exec(line)) !== null) {
                    if (match.index > lastIndex) {
                      parts.push(line.substring(lastIndex, match.index));
                    }
                    parts.push(
                      <strong key={match.index} className="text-slate-100 font-bold font-mono">
                        {match[1]}
                      </strong>
                    );
                    lastIndex = boldRegex.lastIndex;
                  }
                  if (lastIndex < line.length) {
                    parts.push(line.substring(lastIndex));
                  }

                  // Handle bullets
                  if (line.trim().startsWith("- ")) {
                    return (
                      <div key={lIdx} className="flex gap-2 pl-2">
                        <span className="text-indigo-400 font-bold">•</span>
                        <span>{parts.length > 0 ? parts : line.replace("- ", "")}</span>
                      </div>
                    );
                  }

                  // Handle lists
                  if (/^\d+\.\s/.test(line.trim())) {
                    return (
                      <div key={lIdx} className="flex gap-2 pl-2">
                        <span className="text-indigo-400 font-semibold font-mono">{line.trim().match(/^\d+\./)?.[0]}</span>
                        <span>{parts.length > 0 ? parts : line.replace(/^\d+\.\s/, "")}</span>
                      </div>
                    );
                  }

                  return <p key={lIdx}>{parts.length > 0 ? parts : line}</p>;
                })}
              </div>
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex justify-start">
            <div className="bg-slate-950/40 border border-slate-800/80 rounded-2xl rounded-tl-none p-4 max-w-[85%] flex items-center gap-3 shadow-inner">
              <span className="flex h-2 w-2 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-indigo-500"></span>
              </span>
              <span className="text-xs font-mono text-slate-500">Analyzing hardware &amp; code context...</span>
            </div>
          </div>
        )}

        {error && (
          <div className="p-3.5 bg-rose-500/10 border border-rose-500/30 rounded-xl flex items-start gap-2.5 text-rose-300 text-xs font-mono">
            <AlertCircle size={14} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div ref={chatEndRef} />
      </div>

      {/* Suggested shortcuts for first-time use */}
      {messages.length === 1 && (
        <div className="p-5 border-t border-slate-800/60 bg-slate-950/40 flex flex-col gap-3">
          <div className="text-[10px] font-mono text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
            <HelpCircle size={11} className="text-indigo-400" /> Suggested deployment diagnostics:
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {shortcuts.map((shortcut, index) => (
              <button
                key={index}
                onClick={() => handleSend(shortcut.text)}
                className="py-2.5 px-3.5 text-[11px] text-left font-mono rounded-xl border border-slate-800 bg-slate-950/50 text-slate-400 hover:text-slate-200 hover:border-indigo-500/40 hover:bg-indigo-500/5 transition-all duration-200 flex items-center justify-between group"
              >
                <span>{shortcut.label}</span>
                <ArrowRight size={11} className="opacity-0 group-hover:opacity-100 transition text-indigo-400" />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Input container */}
      <div className="p-4 bg-slate-950/60 border-t border-slate-800/60 flex gap-2.5">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") handleSend(input);
          }}
          placeholder="Ask a hardware or code compilation question..."
          className="flex-1 bg-slate-950/80 border border-slate-800/80 focus:border-indigo-500/60 focus:ring-1 focus:ring-indigo-500/40 rounded-xl px-4 py-2.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none transition duration-200 font-sans"
        />
        <button
          onClick={() => handleSend(input)}
          disabled={!input.trim() || loading}
          className="bg-indigo-600 hover:bg-indigo-500 active:scale-95 text-white rounded-xl px-4 py-2.5 transition-all duration-200 disabled:opacity-50 flex items-center justify-center shadow-lg shadow-indigo-600/10"
        >
          <Send size={14} />
        </button>
      </div>
    </div>
  );
}
