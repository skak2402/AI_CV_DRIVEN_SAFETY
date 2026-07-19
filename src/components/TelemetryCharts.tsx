import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ReferenceLine } from "recharts";
import { TelemetryDataPoint, DetectionThresholds } from "../types";
import { Activity, Zap, AlertTriangle } from "lucide-react";

interface TelemetryChartsProps {
  data: TelemetryDataPoint[];
  thresholds: DetectionThresholds;
}

export default function TelemetryCharts({ data, thresholds }: TelemetryChartsProps) {
  // Pad data with empty points if there are too few points, to preserve width rhythm
  const paddedData = [...data];
  while (paddedData.length < 15) {
    paddedData.unshift({
      time: `--:--`,
      ear: 0.30,
      mar: 0.12,
      yaw: 0,
      status: "alert"
    });
  }

  // Slice to keep only last 20 ticks for real-time scrolling effect
  const chartData = paddedData.slice(-20);

  return (
    <div id="telemetry-panel" className="bg-slate-900 border border-slate-800/80 rounded-2xl p-5 md:p-6 flex flex-col gap-5 shadow-xl">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Activity size={16} className="text-indigo-400" />
          <h3 className="text-xs font-bold text-slate-200 font-display tracking-wider uppercase">
            REAL-TIME BIO-INDICATOR TELEMETRY
          </h3>
        </div>
        <div className="flex items-center gap-3 text-[10px] font-mono">
          <span className="flex items-center gap-1.5 text-slate-400">
            <span className="w-2 h-2 rounded-full bg-indigo-500" />
            Normal
          </span>
          <span className="flex items-center gap-1.5 text-rose-400">
            <span className="w-2 h-2 bg-rose-500 rounded-full animate-pulse" />
            Alert Limit
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Eye Aspect Ratio (EAR) Chart */}
        <div className="bg-slate-950/40 border border-slate-800/80 rounded-xl p-4 shadow-inner">
          <div className="flex items-center justify-between mb-3">
            <div className="text-[11px] font-display font-bold text-slate-300 tracking-wide uppercase">
              EYE ASPECT RATIO (EAR) - BLINK & MICRO-SLEEP
            </div>
            <span className="text-[10px] font-mono text-slate-500">
              Limit: {thresholds.eyeArThresh}
            </span>
          </div>
          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 5, right: 5, left: -25, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="time" stroke="#475569" fontSize={9} tickLine={false} />
                <YAxis domain={[0, 0.45]} stroke="#475569" fontSize={9} tickLine={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: "#0f172a", borderColor: "#1e293b", borderRadius: "8px" }}
                  labelStyle={{ color: "#94a3b8", fontSize: "10px" }}
                  itemStyle={{ fontSize: "11px" }}
                />
                <ReferenceLine
                  y={thresholds.eyeArThresh}
                  stroke="#f43f5e"
                  strokeDasharray="4 4"
                  label={{ value: "Drowsy Limit", fill: "#f43f5e", position: "insideBottomRight", fontSize: 8 }}
                />
                <Line
                  type="monotone"
                  dataKey="ear"
                  stroke="#6366f1"
                  strokeWidth={2}
                  dot={false}
                  name="EAR Ratio"
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Mouth Aspect Ratio (MAR) Chart */}
        <div className="bg-slate-950/40 border border-slate-800/80 rounded-xl p-4 shadow-inner">
          <div className="flex items-center justify-between mb-3">
            <div className="text-[11px] font-display font-bold text-slate-300 tracking-wide uppercase">
              MOUTH ASPECT RATIO (MAR) - YAWN TRACKER
            </div>
            <span className="text-[10px] font-mono text-slate-500">
              Limit: {thresholds.mouthArThresh}
            </span>
          </div>
          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 5, right: 5, left: -25, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="time" stroke="#475569" fontSize={9} tickLine={false} />
                <YAxis domain={[0, 1.0]} stroke="#475569" fontSize={9} tickLine={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: "#0f172a", borderColor: "#1e293b", borderRadius: "8px" }}
                  labelStyle={{ color: "#94a3b8", fontSize: "10px" }}
                  itemStyle={{ fontSize: "11px" }}
                />
                <ReferenceLine
                  y={thresholds.mouthArThresh}
                  stroke="#f59e0b"
                  strokeDasharray="4 4"
                  label={{ value: "Yawn Limit", fill: "#f59e0b", position: "insideBottomRight", fontSize: 8 }}
                />
                <Line
                  type="monotone"
                  dataKey="mar"
                  stroke="#f59e0b"
                  strokeWidth={2}
                  dot={false}
                  name="MAR Ratio"
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Helper Math explanation */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-slate-950/40 border border-slate-800/80 rounded-xl p-4 flex items-start gap-3 shadow-sm hover:border-slate-700/50 transition duration-200">
          <Zap size={15} className="text-indigo-400 mt-0.5 shrink-0" />
          <div className="flex flex-col gap-1">
            <div className="text-xs font-bold text-slate-200 font-display tracking-wide">Fatigue Logic</div>
            <p className="text-[11px] text-slate-400 leading-relaxed font-sans">
              If the Eye Aspect Ratio (EAR) remains below the threshold ({thresholds.eyeArThresh}) for {thresholds.eyeArConsecFrames} consecutive frames (~2.5s), the system issues a warning sound and signals driver micro-sleep.
            </p>
          </div>
        </div>

        <div className="bg-slate-950/40 border border-slate-800/80 rounded-xl p-4 flex items-start gap-3 shadow-sm hover:border-slate-700/50 transition duration-200">
          <AlertTriangle size={15} className="text-amber-400 mt-0.5 shrink-0" />
          <div className="flex flex-col gap-1">
            <div className="text-xs font-bold text-slate-200 font-display tracking-wide">Yawn Analytics</div>
            <p className="text-[11px] text-slate-400 leading-relaxed font-sans">
              If the Mouth Aspect Ratio (MAR) exceeds {thresholds.mouthArThresh}, a yawn cycle is initiated. Tracking consecutive yawning events indicates progressive driver fatigue levels before micro-sleep occurs.
            </p>
          </div>
        </div>

        <div className="bg-slate-950/40 border border-slate-800/80 rounded-xl p-4 flex items-start gap-3 shadow-sm hover:border-slate-700/50 transition duration-200">
          <Activity size={15} className="text-sky-400 mt-0.5 shrink-0" />
          <div className="flex flex-col gap-1">
            <div className="text-xs font-bold text-slate-200 font-display tracking-wide">Distraction Gaze</div>
            <p className="text-[11px] text-slate-400 leading-relaxed font-sans">
              By projecting 3D landmarks (nose tip, chin, eye corners) using SolvePnP, the yaw angle determines if the driver is looking away (yaw deflection &gt; {thresholds.distractionYawThresh}°).
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
