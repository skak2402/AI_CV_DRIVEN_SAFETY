import React, { useState } from "react";
import { Info, HelpCircle, HardDrive, Cpu, AlertTriangle, CheckCircle2 } from "lucide-react";

export default function WiringAndTroubleshooting() {
  const [activeTab, setActiveTab] = useState<"wiring" | "compilation" | "landmarks" | "lighting">("wiring");

  return (
    <div id="wiring-troubleshooting-section" className="bg-[#020804] border border-emerald-900/60 rounded-lg p-5 shadow-lg shadow-emerald-950/20">
      <div className="flex justify-between items-center mb-4 border-b border-emerald-950 pb-2">
        <div className="flex items-center gap-2">
          <Cpu size={16} className="text-emerald-400" />
          <h3 className="text-emerald-400 font-mono text-sm font-bold tracking-wider animate-pulse">
            HARDWARE LABS & TROUBLESHOOTING KERNEL
          </h3>
        </div>
        <div className="text-[10px] font-mono text-emerald-600">
          SECURE_NODE: ACTIVE
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        {/* Sidebar Nav */}
        <div className="flex lg:flex-col gap-2 overflow-x-auto lg:overflow-x-visible pb-2 lg:pb-0">
          <button
            id="tab-wiring"
            onClick={() => setActiveTab("wiring")}
            className={`flex-shrink-0 text-left font-mono text-xs py-2 px-3 rounded border transition flex items-center gap-2 ${
              activeTab === "wiring"
                ? "bg-emerald-950 border-emerald-400 text-emerald-300"
                : "bg-black/40 border-emerald-950/50 hover:border-emerald-800 text-emerald-600 hover:text-emerald-400"
            }`}
          >
            <HardDrive size={13} />
            GPIO PIEZO WIRING
          </button>
          <button
            id="tab-compilation"
            onClick={() => setActiveTab("compilation")}
            className={`flex-shrink-0 text-left font-mono text-xs py-2 px-3 rounded border transition flex items-center gap-2 ${
              activeTab === "compilation"
                ? "bg-emerald-950 border-emerald-400 text-emerald-300"
                : "bg-black/40 border-emerald-950/50 hover:border-emerald-800 text-emerald-600 hover:text-emerald-400"
            }`}
          >
            <Cpu size={13} />
            DLIB C++ ERRORS
          </button>
          <button
            id="tab-landmarks"
            onClick={() => setActiveTab("landmarks")}
            className={`flex-shrink-0 text-left font-mono text-xs py-2 px-3 rounded border transition flex items-center gap-2 ${
              activeTab === "landmarks"
                ? "bg-emerald-950 border-emerald-400 text-emerald-300"
                : "bg-black/40 border-emerald-950/50 hover:border-emerald-800 text-emerald-600 hover:text-emerald-400"
            }`}
          >
            <AlertTriangle size={13} />
            MISSING MODEL FILE
          </button>
          <button
            id="tab-lighting"
            onClick={() => setActiveTab("lighting")}
            className={`flex-shrink-0 text-left font-mono text-xs py-2 px-3 rounded border transition flex items-center gap-2 ${
              activeTab === "lighting"
                ? "bg-emerald-950 border-emerald-400 text-emerald-300"
                : "bg-black/40 border-emerald-950/50 hover:border-emerald-800 text-emerald-600 hover:text-emerald-400"
            }`}
          >
            <HelpCircle size={13} />
            NIGHT LIGHTING
          </button>
        </div>

        {/* Content Box */}
        <div className="lg:col-span-3 bg-black/50 border border-emerald-950 p-4 rounded min-h-[220px] flex flex-col justify-between">
          {activeTab === "wiring" && (
            <div className="space-y-3">
              <h4 className="text-emerald-400 font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
                <HardDrive size={14} /> Raspberry Pi GPIO Physical Connection Guide
              </h4>
              <p className="text-xs font-mono text-emerald-500/90 leading-relaxed">
                Connect an Active 5V Piezo Buzzer to sound acoustic alerts physically without relying on standard OS sound engines (perfect for headless embedded vehicle computers).
              </p>
              
              {/* ASCII Circuit Diagram */}
              <div className="bg-black border border-emerald-950/80 p-3 rounded font-mono text-[10px] text-emerald-400 leading-tight overflow-x-auto">
{`          +-----------------------------------------+
          |         RASPBERRY PI PINOUT (40-PIN)    |
          |                                         |
          |  Pin 2  (5V Power)   =======> (+) Buzz  |
          |  Pin 6  (GND Ground) =======> (-) Base  |
          |  Pin 12 (GPIO 18)    =======> (s) Sig   |
          +-----------------------------------------+

 [Active 5V Buzzer]
   (+) Pin --------------------> Pi Pin 2  (5V)
   (-) Pin ---[ 220 Ohm ]------> Pi Pin 6  (GND)
   (S) Signal -----------------> Pi Pin 12 (GPIO 18)`}
              </div>

              <div className="text-[10px] font-mono text-emerald-600 flex items-center gap-1.5 bg-emerald-950/10 p-2 border border-emerald-950 rounded">
                <Info size={12} className="text-emerald-500" />
                Note: Standard Raspberry Pi GPIO outputs 3.3V. Using an NPN transistor (e.g. PN2222) is highly recommended to bridge 5V power safely to prevent Pi GPIO overload.
              </div>
            </div>
          )}

          {activeTab === "compilation" && (
            <div className="space-y-3">
              <h4 className="text-emerald-400 font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
                <Cpu size={14} /> Resolving dlib Installation & C++ Compiler Errors
              </h4>
              <p className="text-xs font-mono text-emerald-500/90 leading-relaxed">
                Installing <code>dlib</code> via <code>pip install dlib</code> compiles source binaries natively, which often fails if CMake or compiler utilities are not found.
              </p>

              <div className="space-y-2">
                <div className="bg-black/90 p-2.5 rounded border border-emerald-950 font-mono text-[11px] text-emerald-300">
                  <p className="text-red-400 font-semibold">❌ Typical Error Code:</p>
                  <code className="block text-[10px] mt-1 text-red-300/80">
                    "ERROR: Failed building wheel for dlib" or "CMake must be installed to build dlib"
                  </code>
                </div>

                <div className="text-xs font-mono text-emerald-400">
                  <p className="font-semibold text-emerald-300">🔧 Resolution commands by platform:</p>
                  <ul className="list-disc pl-4 mt-1 space-y-1 text-emerald-500 text-[11px]">
                    <li><strong>Windows</strong>: Install Visual Studio with "C++ desktop development" module, then: <code>pip install cmake</code></li>
                    <li><strong>Debian/Pi</strong>: Run <code>sudo apt-get install build-essential cmake libopenblas-dev liblapack-dev</code></li>
                    <li><strong>macOS</strong>: Run <code>brew install cmake xcode-select --install</code></li>
                  </ul>
                </div>
              </div>
            </div>
          )}

          {activeTab === "landmarks" && (
            <div className="space-y-3">
              <h4 className="text-emerald-400 font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
                <AlertTriangle size={14} className="text-amber-500" /> Missing "shape_predictor_68_face_landmarks.dat"
              </h4>
              <p className="text-xs font-mono text-emerald-500/90 leading-relaxed">
                The dlib face detector relies on pre-trained coordinate weight files. If this file is missing in the executing project directory, the Python code throws runtime errors.
              </p>

              <div className="bg-emerald-950/20 border border-emerald-900/60 p-3 rounded space-y-2 text-[11px] font-mono">
                <p className="text-emerald-300 font-bold">Fast solution script:</p>
                <div className="bg-black p-2 rounded text-emerald-400 select-all overflow-x-auto text-[10px] leading-tight">
{`# Unix command to fetch and extract weights automatically
wget http://dlib.net/files/shape_predictor_68_face_landmarks.dat.bz2
bunzip2 shape_predictor_68_face_landmarks.dat.bz2`}
                </div>
                <p className="text-emerald-600 text-[10px]">
                  Place the final extracted <code>shape_predictor_68_face_landmarks.dat</code> file in the exact directory from which you are executing the python process.
                </p>
              </div>
            </div>
          )}

          {activeTab === "lighting" && (
            <div className="space-y-3">
              <h4 className="text-emerald-400 font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
                <CheckCircle2 size={14} className="text-emerald-400" /> Ensuring Robust Detection Under Low/Night Lighting
              </h4>
              <p className="text-xs font-mono text-emerald-500/90 leading-relaxed">
                Standard webcams suffer immensely under low-light cabin conditions, leading to missing facial landmarks and false fatigue alarms.
              </p>

              <ul className="list-disc pl-4 space-y-1.5 text-emerald-500 text-[11px] font-mono">
                <li><strong className="text-emerald-400">Infrared (IR) Hardware Cam</strong>: Use an IR-sensitive camera (such as Raspberry Pi NoIR Camera) alongside matching 850nm IR LEDs to capture perfect black-and-white features in complete darkness.</li>
                <li><strong className="text-emerald-400">Adaptive Thresholding</strong>: Use OpenCV's <code>cv2.equalizeHist()</code> or <code>CLAHE</code> to dynamically normalize image contrast before passing frames to face-mesh detectors.</li>
              </ul>
            </div>
          )}

          <div className="pt-2 border-t border-emerald-950 flex justify-between items-center text-[10px] font-mono text-emerald-600 mt-2">
            <span>Sentinel Embedded System Documentation</span>
            <span>v2.4.0</span>
          </div>
        </div>
      </div>
    </div>
  );
}
