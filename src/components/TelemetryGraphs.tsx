import React from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { TelemetryDataPoint, DetectionThresholds } from "../types";
import { Activity, ShieldAlert } from "lucide-react";

interface TelemetryGraphsProps {
  data: TelemetryDataPoint[];
  thresholds: DetectionThresholds;
}

export default function TelemetryGraphs({ data, thresholds }: TelemetryGraphsProps) {
  // Safe helper to style the tooltips matching the hacker theme
  const customTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-[#020a03] border border-emerald-500/70 p-2 rounded text-[11px] font-mono text-emerald-300">
          <p className="text-emerald-400 font-bold mb-1">TIME: {payload[0].payload.time}</p>
          <p className="text-emerald-300">EAR: {payload[0].payload.ear.toFixed(3)}</p>
          <p className="text-amber-400">MAR: {payload[0].payload.mar.toFixed(3)}</p>
          <p className="text-indigo-400">YAW: {payload[0].payload.yaw.toFixed(1)}°</p>
          <p className="text-red-400 mt-1">STATUS: {payload[0].payload.status.toUpperCase()}</p>
        </div>
      );
    }
    return null;
  };

  return (
    <div id="telemetry-graphs-container" className="bg-[#020804] border border-emerald-900/60 rounded-lg p-5 shadow-lg shadow-emerald-950/20">
      <div className="flex justify-between items-center mb-4 border-b border-emerald-950 pb-2">
        <div className="flex items-center gap-2">
          <Activity size={16} className="text-emerald-400" />
          <h3 className="text-emerald-400 font-mono text-sm font-bold tracking-wider">
            REAL-TIME PARAMETER METRICS (EAR / MAR)
          </h3>
        </div>
        <div className="text-[10px] font-mono text-emerald-600">
          SYS_STREAM: ACTIVE
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* EAR Graph */}
        <div className="space-y-2">
          <div className="flex justify-between items-center text-xs font-mono">
            <span className="text-emerald-400 font-bold">EYE ASPECT RATIO (EAR)</span>
            <span className="text-emerald-600">THRESHOLD: {thresholds.eyeArThresh}</span>
          </div>
          <div className="h-44 bg-black border border-emerald-950 rounded p-1">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data} margin={{ top: 5, right: 5, left: -25, bottom: 5 }}>
                <defs>
                  <linearGradient id="earGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#00FF66" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#00FF66" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,255,100,0.05)" />
                <XAxis dataKey="time" tick={{ fill: "#045012", fontSize: 9 }} stroke="rgba(0,255,100,0.2)" />
                <YAxis domain={[0, 0.5]} tick={{ fill: "#045012", fontSize: 9 }} stroke="rgba(0,255,100,0.2)" />
                <Tooltip content={customTooltip} />
                <Area
                  type="monotone"
                  dataKey="ear"
                  stroke="#00FF66"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#earGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="flex justify-between items-center text-[10px] font-mono text-emerald-500/80">
            <span>Critical fatigue level: &lt; {thresholds.eyeArThresh}</span>
            <span>Normal state range: 0.30 - 0.35</span>
          </div>
        </div>

        {/* MAR Graph */}
        <div className="space-y-2">
          <div className="flex justify-between items-center text-xs font-mono">
            <span className="text-amber-400 font-bold">MOUTH ASPECT RATIO (MAR)</span>
            <span className="text-emerald-600">THRESHOLD: {thresholds.mouthArThresh}</span>
          </div>
          <div className="h-44 bg-black border border-emerald-950 rounded p-1">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data} margin={{ top: 5, right: 5, left: -25, bottom: 5 }}>
                <defs>
                  <linearGradient id="marGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#F59E0B" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#F59E0B" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,255,100,0.05)" />
                <XAxis dataKey="time" tick={{ fill: "#045012", fontSize: 9 }} stroke="rgba(0,255,100,0.2)" />
                <YAxis domain={[0, 1.0]} tick={{ fill: "#045012", fontSize: 9 }} stroke="rgba(0,255,100,0.2)" />
                <Tooltip content={customTooltip} />
                <Area
                  type="monotone"
                  dataKey="mar"
                  stroke="#F59E0B"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#marGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="flex justify-between items-center text-[10px] font-mono text-emerald-500/80">
            <span>Yawning threshold: &gt; {thresholds.mouthArThresh}</span>
            <span>Talking state range: 0.15 - 0.40</span>
          </div>
        </div>
      </div>
    </div>
  );
}
