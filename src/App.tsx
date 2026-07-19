import { useState, useEffect, useRef } from "react";
import { DriverStatus, DetectionThresholds, TelemetryDataPoint, LogEntry } from "./types";
import SimulationViewport from "./components/SimulationViewport";
import TelemetryCharts from "./components/TelemetryCharts";
import PythonExporter from "./components/PythonExporter";
import AICopilot from "./components/AICopilot";
import { ShieldAlert, Terminal, Sliders, Cpu, Activity, Play, CheckCircle, Volume2, VolumeX } from "lucide-react";

export default function App() {
  // Current driver state (alert, drowsy, yawning, distracted)
  const [status, setStatus] = useState<DriverStatus>("alert");
  
  // Customizable detection thresholds
  const [thresholds, setThresholds] = useState<DetectionThresholds>({
    eyeArThresh: 0.22,
    eyeArConsecFrames: 15,
    mouthArThresh: 0.60,
    distractionYawThresh: 15.0,
  });

  // Smooth metrics for active rendering & telemetry
  const [ear, setEar] = useState<number>(0.31);
  const [mar, setMar] = useState<number>(0.12);
  const [yaw, setYaw] = useState<number>(0);

  // Manual simulator adjustment metrics
  const [manualEar, setManualEar] = useState<number>(0.31);
  const [manualMar, setManualMar] = useState<number>(0.12);
  const [manualYaw, setManualYaw] = useState<number>(0);

  // Active view tab
  const [activeTab, setActiveTab] = useState<"simulation" | "code" | "copilot">("simulation");

  // Real-time telemetry history array
  const [telemetry, setTelemetry] = useState<TelemetryDataPoint[]>([]);

  // Alarm mute state
  const [isMuted, setIsMuted] = useState<boolean>(false);

  // Webcam live scanning active
  const [isLiveScanning, setIsLiveScanning] = useState<boolean>(false);

  // System Event Logs
  const [logs, setLogs] = useState<LogEntry[]>([
    {
      id: "1",
      timestamp: new Date().toLocaleTimeString(),
      type: "success",
      message: "Vision Core initialized. OpenCV Video Stream established.",
    },
    {
      id: "2",
      timestamp: new Date().toLocaleTimeString(),
      type: "info",
      message: "Loading shape predictor 68 landmarks matrix...",
    },
    {
      id: "3",
      timestamp: new Date().toLocaleTimeString(),
      type: "success",
      message: "Predictor loaded. Normal EAR baseline calculated at 0.315.",
    },
    {
      id: "4",
      timestamp: new Date().toLocaleTimeString(),
      type: "info",
      message: "Driver Safety Guard armed. Awaiting behavioral indicator stream...",
    },
  ]);

  // Audio Context for beeping alarms
  const audioContextRef = useRef<AudioContext | null>(null);
  const oscillatorRef = useRef<OscillatorNode | null>(null);

  // Log append helper
  const addLog = (message: string, type: "info" | "warning" | "danger" | "success") => {
    const newLog: LogEntry = {
      id: Math.random().toString(),
      timestamp: new Date().toLocaleTimeString(),
      type,
      message,
    };
    setLogs((prev) => [newLog, ...prev].slice(0, 50)); // Keep last 50
  };

  const lastTelemetryRef = useRef<number>(0);

  const handleLiveMetricsUpdate = (newEar: number, newMar: number, newYaw: number, newStatus: DriverStatus) => {
    setEar(newEar);
    setMar(newMar);
    setYaw(newYaw);
    
    // Automatically transition global system alarm state
    if (newStatus !== status) {
      setStatus(newStatus);
    }

    const now = Date.now();
    if (now - lastTelemetryRef.current > 500) {
      lastTelemetryRef.current = now;
      const timestamp = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
      setTelemetry((prev) => {
        const next = [
          ...prev,
          {
            time: timestamp,
            ear: parseFloat(newEar.toFixed(3)),
            mar: parseFloat(newMar.toFixed(3)),
            yaw: parseFloat(newYaw.toFixed(1)),
            status: newStatus,
          },
        ];
        return next.slice(-25);
      });
    }
  };

  // Log webcam activation/deactivation events
  useEffect(() => {
    if (isLiveScanning) {
      addLog("Initializing MediaPipe Face Mesh live scanning. Requesting camera frame stream...", "info");
    } else {
      addLog("Live webcam tracking deactivated. Defaulting to cockpit simulation metrics.", "info");
    }
  }, [isLiveScanning]);

  // Listen to status transitions to trigger system logs
  useEffect(() => {
    if (status === "alert") {
      addLog("Status restored: Driver alert and focused on road.", "success");
    } else if (status === "drowsy") {
      addLog(
        `DANGER: Driver Drowsiness Triggered! EAR fell below ${thresholds.eyeArThresh}.`,
        "danger"
      );
    } else if (status === "yawning") {
      addLog(
        `WARNING: Driver yawning detected. Mouth aspect ratio exceeded limit.`,
        "warning"
      );
    } else if (status === "distracted") {
      addLog(
        `WARNING: Driver Gaze Deviation warning! Gaze/Yaw angle exceeded ±${thresholds.distractionYawThresh}°.`,
        "danger"
      );
    }
  }, [status]);

  // Smooth Interpolation Loop for face metrics (driving simulation)
  useEffect(() => {
    if (isLiveScanning) return; // BYPASS SIMULATOR LOOP IF LIVE SCANNING IS ACTIVE!

    let animFrame: number;
    let tick = 0;

    const updateLoop = () => {
      tick++;

      let targetEar = 0.31;
      let targetMar = 0.12;
      let targetYaw = 0;

      if (status === "alert") {
        targetEar = 0.31 + Math.sin(tick * 0.05) * 0.01; // Small flutter
        targetMar = 0.12 + Math.sin(tick * 0.03) * 0.01;
        targetYaw = Math.sin(tick * 0.01) * 2;
      } else if (status === "drowsy") {
        const phase = (tick % 100) / 100;
        if (phase < 0.3) {
          targetEar = 0.28 - phase * 0.4; // slowly shut
        } else if (phase < 0.85) {
          targetEar = 0.05; // fully closed (micro-sleep)
        } else {
          targetEar = 0.28; // brief heavy blink
        }
        targetMar = 0.11;
        targetYaw = Math.sin(tick * 0.02) * 4;
      } else if (status === "yawning") {
        const phase = (tick % 120) / 120;
        if (phase < 0.4) {
          targetMar = 0.12 + phase * 1.6; // Mouth open
          targetEar = 0.18; // squint
        } else if (phase < 0.8) {
          targetMar = 0.78; // maximum yawning
          targetEar = 0.16;
        } else {
          targetMar = 0.12;
          targetEar = 0.30;
        }
        targetYaw = -2;
      } else if (status === "distracted") {
        const cycle = Math.floor(tick / 80) % 2;
        targetYaw = cycle === 0 ? 25 : -22; // Hard horizontal shift
        targetEar = 0.31;
        targetMar = 0.10;
      } else if (status === "manual") {
        targetEar = manualEar;
        targetMar = manualMar;
        targetYaw = manualYaw;
      }

      // Exponential moving average for smooth visual rendering
      setEar((prev:any) => prev + (targetEar - prev) * 0.08);
      setMar((prev:any) => prev + (targetMar - prev) * 0.08);
      setYaw((prev:any) => prev + (targetYaw - prev) * 0.08);

      // Append telemetry logging data every 15 frames (~500ms)
      if (tick % 15 === 0) {
        const timestamp = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
        setTelemetry((prev:any) => {
          const next = [
            ...prev,
            {
              time: timestamp,
              ear: parseFloat(targetEar.toFixed(3)),
              mar: parseFloat(targetMar.toFixed(3)),
              yaw: parseFloat(targetYaw.toFixed(1)),
              status: status === "manual" ? (
                targetEar < thresholds.eyeArThresh
                  ? "drowsy"
                  : targetMar > thresholds.mouthArThresh
                  ? "yawning"
                  : Math.abs(targetYaw) > thresholds.distractionYawThresh
                  ? "distracted"
                  : "alert"
              ) : status,
            },
          ];
          return next.slice(-25); // retain last 25 elements for graph scrolling
        });
      }

      animFrame = requestAnimationFrame(updateLoop);
    };

    animFrame = requestAnimationFrame(updateLoop);
    return () => cancelAnimationFrame(animFrame);
  }, [status, isLiveScanning, manualEar, manualMar, manualYaw, thresholds]);

  // Audio Warning Buzzers (acoustic triggers)
  useEffect(() => {
    const activeStatus = status === "manual" ? (
      ear < thresholds.eyeArThresh
        ? "drowsy"
        : mar > thresholds.mouthArThresh
        ? "yawning"
        : Math.abs(yaw) > thresholds.distractionYawThresh
        ? "distracted"
        : "alert"
    ) : status;

    const shouldAlarm =
      activeStatus === "drowsy" ||
      activeStatus === "distracted" ||
      (activeStatus === "yawning" && mar > thresholds.mouthArThresh) ||
      ear < thresholds.eyeArThresh; // Immediate alert if eyes are closed

    if (shouldAlarm && !isMuted) {
      try {
        if (!audioContextRef.current) {
          audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
        }
        if (audioContextRef.current.state === "suspended") {
          audioContextRef.current.resume();
        }
        if (!oscillatorRef.current) {
          const osc = audioContextRef.current.createOscillator();
          const gain = audioContextRef.current.createGain();

          osc.type = "sawtooth"; // buzzer-like wave
          // Pitch changes: drowsy has high alarm, distracted has warning alarm
          osc.frequency.setValueAtTime(activeStatus === "drowsy" || ear < thresholds.eyeArThresh ? 1100 : 880, audioContextRef.current.currentTime);
          
          gain.gain.setValueAtTime(0.12, audioContextRef.current.currentTime);
          osc.connect(gain);
          gain.connect(audioContextRef.current.destination);
          
          osc.start();
          oscillatorRef.current = osc;
        }
      } catch (err) {
        console.warn("Audio Alert blocked by browser sandbox:", err);
      }
    } else {
      if (oscillatorRef.current) {
        try {
          oscillatorRef.current.stop();
        } catch (_) {}
        oscillatorRef.current = null;
      }
    }

    return () => {
      if (oscillatorRef.current) {
        try {
          oscillatorRef.current.stop();
        } catch (_) {}
        oscillatorRef.current = null;
      }
    };
  }, [status, ear, mar, yaw, thresholds, isMuted]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans antialiased selection:bg-indigo-500/30">
      {/* Header Bar */}
      <header className="border-b border-slate-800/80 bg-slate-900/60 backdrop-blur-md py-4 px-6 sticky top-0 z-50 shadow-lg shadow-black/20">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800 shadow-inner flex items-center justify-center animate-pulse">
              <ShieldAlert className="text-indigo-400" size={22} />
            </div>
            <div>
              <h1 className="text-base md:text-lg font-bold font-display tracking-widest bg-gradient-to-r from-slate-100 via-indigo-200 to-sky-400 bg-clip-text text-transparent uppercase">
                AEGISDRIVE BIO-SENSORS
              </h1>
              <p className="text-[10px] text-slate-400 font-mono uppercase tracking-widest mt-0.5">
                Vision-Based Fatigue &amp; Drowsiness Analytics
              </p>
            </div>
          </div>

          {/* Quick HUD State Indicator */}
          <div className="flex items-center gap-4 bg-slate-950 border border-slate-800 px-4 py-2 rounded-xl shadow-inner">
            <button
              onClick={() => setIsMuted(!isMuted)}
              className={`p-1.5 rounded-lg transition ${
                isMuted ? "text-rose-400 hover:text-rose-300 bg-rose-500/10" : "text-emerald-400 hover:text-emerald-300 bg-emerald-500/10"
              }`}
              title={isMuted ? "Unmute Alarm" : "Mute Alarm"}
            >
              {isMuted ? <VolumeX size={15} /> : <Volume2 size={15} />}
            </button>
            <div className="w-[1px] h-4 bg-slate-800" />
            
            <div className="flex flex-col">
              <span className="text-[8px] font-mono text-slate-500 uppercase">SAFETY GUARD</span>
              <span className="text-xs font-semibold font-mono text-emerald-400 uppercase tracking-wider flex items-center gap-1">
                <CheckCircle size={10} className="text-emerald-500" />
                ARMED
              </span>
            </div>
            <div className="w-[1px] h-4 bg-slate-800" />
            
            <div className="flex flex-col">
              <span className="text-[8px] font-mono text-slate-500 uppercase">ACTIVE DECILES</span>
              <span
                className={`text-xs font-semibold font-mono uppercase tracking-wider ${
                  status === "alert"
                    ? "text-emerald-400"
                    : status === "drowsy"
                    ? "text-rose-400 animate-pulse font-bold"
                    : "text-amber-400"
                }`}
              >
                {status}
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-6 flex flex-col gap-6">
        
        {/* Navigation Tabs Bar - Premium Bento Pills style */}

        {/* Bento Grid Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* Main Content Column (Simulation, Code or Copilot) */}
          <div className="lg:col-span-2 flex flex-col gap-6">
            {activeTab === "simulation" && (
              <>
                <SimulationViewport
                  status={status}
                  ear={ear}
                  mar={mar}
                  yaw={yaw}
                  thresholds={thresholds}
                  onStatusChange={setStatus}
                  isLiveScanning={isLiveScanning}
                  onModeChange={setIsLiveScanning}
                  onLiveMetricsUpdate={handleLiveMetricsUpdate}
                  manualEar={manualEar}
                  setManualEar={setManualEar}
                  manualMar={manualMar}
                  setManualMar={setManualMar}
                  manualYaw={manualYaw}
                  setManualYaw={setManualYaw}
                />
                <TelemetryCharts data={telemetry} thresholds={thresholds} />
              </>
            )}

            {activeTab === "code" && <PythonExporter thresholds={thresholds} />}

            {activeTab === "copilot" && <AICopilot />}
          </div>

          {/* Right Column: Settings & Live Logs */}
          <div className="flex flex-col gap-6">
            {/* Threshold Tuner Widget */}
            <div className="bg-slate-900 border border-slate-800/80 rounded-2xl p-5 shadow-xl">
              <div className="flex items-center gap-2 mb-4 pb-2 border-b border-slate-800/80">
                <Sliders size={16} className="text-indigo-400" />
                <h3 className="text-xs font-bold tracking-wider text-slate-200 font-display uppercase">
                  BIOMETRIC THRESHOLDS
                </h3>
              </div>

              <div className="flex flex-col gap-5">
                {/* Sliders */}
                <div>
                  <div className="flex items-center justify-between text-xs font-mono mb-1.5">
                    <span className="text-slate-400">Eye Close Limit (EAR)</span>
                    <span className="text-indigo-400 font-bold">{thresholds.eyeArThresh.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min="0.15"
                    max="0.30"
                    step="0.01"
                    value={thresholds.eyeArThresh}
                    onChange={(e) =>
                      setThresholds({ ...thresholds, eyeArThresh: parseFloat(e.target.value) })
                    }
                    className="w-full h-1.5 bg-slate-950 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                  />
                  <span className="text-[10px] text-slate-500 block mt-1 leading-normal">
                    Value to trigger drowsiness. Average open eye EAR is ~0.30.
                  </span>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs font-mono mb-1.5">
                    <span className="text-slate-400">Yawn Limit (MAR)</span>
                    <span className="text-amber-400 font-bold">{thresholds.mouthArThresh.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min="0.45"
                    max="0.80"
                    step="0.05"
                    value={thresholds.mouthArThresh}
                    onChange={(e) =>
                      setThresholds({ ...thresholds, mouthArThresh: parseFloat(e.target.value) })
                    }
                    className="w-full h-1.5 bg-slate-950 rounded-lg appearance-none cursor-pointer accent-amber-500"
                  />
                  <span className="text-[10px] text-slate-500 block mt-1 leading-normal">
                    Mouth Aspect Ratio trigger. Average yawns peak around 0.70.
                  </span>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs font-mono mb-1.5">
                    <span className="text-slate-400">Head Yaw Deviation</span>
                    <span className="text-rose-400 font-bold">±{thresholds.distractionYawThresh.toFixed(1)}°</span>
                  </div>
                  <input
                    type="range"
                    min="5.0"
                    max="25.0"
                    step="1.0"
                    value={thresholds.distractionYawThresh}
                    onChange={(e) =>
                      setThresholds({ ...thresholds, distractionYawThresh: parseFloat(e.target.value) })
                    }
                    className="w-full h-1.5 bg-slate-950 rounded-lg appearance-none cursor-pointer accent-rose-500"
                  />
                  <span className="text-[10px] text-slate-500 block mt-1 leading-normal">
                    Horizontal lookup distraction index. Perfect view is 0°.
                  </span>
                </div>
              </div>
            </div>

            {/* Live Systems Event Log Terminal */}
            <div className="bg-slate-900 border border-slate-800/80 rounded-2xl overflow-hidden flex flex-col h-[280px] shadow-xl">
              <div className="bg-slate-950 px-4 py-3 border-b border-slate-800/80 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Terminal size={14} className="text-slate-400" />
                  <h3 className="text-xs font-bold tracking-wider text-slate-200 font-display uppercase">
                    SECURITY SYSTEM LOG
                  </h3>
                </div>
                <button
                  onClick={() =>
                    setLogs([
                      {
                        id: "0",
                        timestamp: new Date().toLocaleTimeString(),
                        type: "info",
                        message: "Logs cleared by driver.",
                      },
                    ])
                  }
                  className="text-[10px] font-mono text-slate-500 hover:text-slate-300 transition"
                >
                  RESET
                </button>
              </div>

              {/* Log Feed */}
              <div className="flex-1 overflow-y-auto p-4 space-y-2.5 bg-slate-950/40 font-mono text-[10px] leading-relaxed select-all">
                {logs.map((log) => (
                  <div key={log.id} className="flex items-start gap-1.5">
                    <span className="text-slate-600 shrink-0">[{log.timestamp}]</span>
                    <span
                      className={`font-semibold shrink-0 ${
                        log.type === "danger"
                          ? "text-rose-400"
                          : log.type === "warning"
                          ? "text-amber-400"
                          : log.type === "success"
                          ? "text-emerald-400"
                          : "text-sky-400"
                      }`}
                    >
                      {log.type.toUpperCase()}:
                    </span>
                    <span className="text-slate-300">{log.message}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Footer bar */}
      <footer className="border-t border-slate-800 bg-slate-900/40 py-4 mt-auto text-center text-[10px] font-mono text-slate-500">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>Driver Fatigue Detection Platform © 2026. All Rights Reserved.</span>
          <span className="text-[9px] uppercase bg-slate-900 border border-slate-800 px-2 py-0.5 rounded text-indigo-400 font-bold">
            AegisDrive Core v2.4.0 (Full-Stack Express)
          </span>
        </div>
      </footer>
    </div>
  );
}
