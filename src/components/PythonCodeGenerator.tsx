import React, { useState } from "react";
import { PythonConfig, DetectionThresholds } from "../types";
import { Code2, Copy, Check, Info, Settings, Cpu } from "lucide-react";

interface PythonCodeGeneratorProps {
  config: PythonConfig;
  thresholds: DetectionThresholds;
  onConfigChange: (config: PythonConfig) => void;
}

export default function PythonCodeGenerator({
  config,
  thresholds,
  onConfigChange,
}: PythonCodeGeneratorProps) {
  const [copied, setCopied] = useState(false);

  const copyToClipboard = () => {
    navigator.clipboard.writeText(generatePythonCode());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const generatePythonCode = (): string => {
    const isMediaPipe = config.backend === "mediapipe";
    const width = config.captureResolution === "640x480" ? "640" : "1280";
    const height = config.captureResolution === "640x480" ? "480" : "720";

    let alarmSetup = "";
    let alarmTrigger = "";
    let alarmImport = "";

    if (config.alarmType === "playsound") {
      alarmImport = "import threading\nfrom playsound import playsound";
      alarmSetup = `
# Audio file path for alarm
ALARM_SOUND_PATH = "alarm.wav"
alarm_playing = False

def play_alarm_async():
    global alarm_playing
    alarm_playing = True
    try:
        playsound(ALARM_SOUND_PATH)
    except Exception as e:
        print(f"Alarm audio execution failed: {e}")
    alarm_playing = False
`;
      alarmTrigger = `
                if not alarm_playing:
                    threading.Thread(target=play_alarm_async, daemon=True).start()
`;
    } else if (config.alarmType === "pygame") {
      alarmImport = "import pygame";
      alarmSetup = `
# Initialize Pygame mixer for responsive sound playbacks
pygame.mixer.init()
pygame.mixer.music.load("alarm.wav")
alarm_playing = False

def trigger_alarm(play):
    global alarm_playing
    if play and not alarm_playing:
        pygame.mixer.music.play(-1) # Loop indefinitely
        alarm_playing = True
    elif not play and alarm_playing:
        pygame.mixer.music.stop()
        alarm_playing = False
`;
      alarmTrigger = `
                trigger_alarm(True)
`;
    } else if (config.alarmType === "raspberry_gpio") {
      alarmImport = "import RPi.GPIO as GPIO";
      alarmSetup = `
# Configure Raspberry Pi hardware GPIO connection
BUZZER_PIN = 18 # GPIO pin number connected to Active Buzzer / Relay
GPIO.setmode(GPIO.BCM)
GPIO.setup(BUZZER_PIN, GPIO.OUT)

def trigger_alarm(activate):
    if activate:
        GPIO.output(BUZZER_PIN, GPIO.HIGH) # Apply 5V
    else:
        GPIO.output(BUZZER_PIN, GPIO.LOW)  # Cut voltage
`;
      alarmTrigger = `
                trigger_alarm(True)
`;
    } else {
      alarmImport = "import sys";
      alarmSetup = `
def trigger_alarm(activate):
    if activate:
        # Generate primitive terminal system beep (compatible on Unix/Windows)
        sys.stdout.write("\\a")
        sys.stdout.flush()
`;
      alarmTrigger = `
                trigger_alarm(True)
`;
    }

    if (isMediaPipe) {
      return `"""
================================================================================
  SENTINEL: VISION-BASED DRIVER FATIGUE & DISTRACTION DETECTOR (MEDIAPIPE)
  Interactive Code Output - Designed for High Performance
================================================================================
"""
import cv2
import numpy as np
import time
import math
${alarmImport}

# Core Detection Threshold Parameters
EYE_AR_THRESH = ${thresholds.eyeArThresh}
EYE_AR_CONSEC_FRAMES = ${thresholds.eyeArConsecFrames}
MOUTH_AR_THRESH = ${thresholds.mouthArThresh}
YAW_DISTRACTION_THRESH = ${thresholds.distractionYawThresh}

# State Trackers
COUNTER = 0
ALARM_ON = False
Mouth_Counter = 0

${alarmSetup}

# Import MediaPipe Face Mesh module
try:
    import mediapipe as mp
except ImportError:
    print("Error: 'mediapipe' package is missing. Please run: pip install mediapipe opencv-python")
    exit(1)

mp_face_mesh = mp.solutions.face_mesh
face_mesh = mp_face_mesh.FaceMesh(
    max_num_faces=1,
    refine_landmarks=True,
    min_detection_confidence=0.6,
    min_tracking_confidence=0.6
)

# Landmark Point Identifiers (MediaPipe indices for eye / mouth landmarks)
LEFT_EYE = [362, 385, 387, 263, 373, 380]
RIGHT_EYE = [33, 160, 158, 133, 153, 144]
MOUTH = [78, 81, 13, 311, 308, 312, 14, 82]

def calculate_distance(p1, p2):
    return math.sqrt((p1[0] - p2[0])**2 + (p1[1] - p2[1])**2)

def get_ear(landmarks, eye_indices, width, height):
    # Retrieve coordinate locations
    pts = []
    for idx in eye_indices:
        lm = landmarks[idx]
        pts.append((int(lm.x * width), int(lm.y * height)))
    
    # MediaPipe aspect ratio math
    p2_p6 = calculate_distance(pts[1], pts[5])
    p3_p5 = calculate_distance(pts[2], pts[4])
    p1_p4 = calculate_distance(pts[0], pts[3])
    
    ear = (p2_p6 + p3_p5) / (2.0 * p1_p4)
    return ear

def get_mar(landmarks, mouth_indices, width, height):
    pts = []
    for idx in mouth_indices:
        lm = landmarks[idx]
        pts.append((int(lm.x * width), int(lm.y * height)))
        
    p2_p8 = calculate_distance(pts[1], pts[7]) # upper lip to lower lip vertical
    p3_p7 = calculate_distance(pts[2], pts[6]) # inner lip vertical
    p1_p5 = calculate_distance(pts[0], pts[4]) # horizontal width
    mar = (p2_p8 + p3_p7) / (2.0 * p1_p5)
    return mar

def get_head_yaw(landmarks, width, height):
    # Simple projection yaw estimation based on horizontal asymmetry of eyes to nose
    nose = landmarks[1]
    left_cheek = landmarks[234]
    right_cheek = landmarks[454]
    
    nx = nose.x * width
    lx = left_cheek.x * width
    rx = right_cheek.x * width
    
    left_dist = abs(nx - lx)
    right_dist = abs(rx - nx)
    
    # Calculate asymmetry index to estimate head angle rotation
    if right_dist == 0: right_dist = 0.1
    ratio = left_dist / right_dist
    yaw = (ratio - 1.0) * 45.0 # normalized mapping
    return yaw

# Initialize Video Feed Capture
print("[INFO] Starting primary hardware camera thread...")
cap = cv2.VideoCapture(0)
cap.set(cv2.CAP_PROP_FRAME_WIDTH, ${width})
cap.set(cv2.CAP_PROP_FRAME_HEIGHT, ${height})

prev_time = time.time()
frame_count = 0

try:
    while cap.isOpened():
        ret, frame = cap.read()
        if not ret:
            print("[WARNING] Failed to grab frame from webcam. Checking connection...")
            break
            
        frame_count += 1
        ${config.skipFrames ? "# Skipped every alternate frame for low-power processing\n        if frame_count % 2 != 0: continue" : ""}

        h, w, c = frame.shape
        # RGB format transition
        rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        results = face_mesh.process(rgb_frame)
        
        status = "ALERT"
        ear = 0.33
        mar = 0.15
        yaw = 0.0

        if results.multi_face_landmarks:
            face_landmarks = results.multi_face_landmarks[0].landmark
            
            # 1. Evaluate Metrics
            ear_left = get_ear(face_landmarks, LEFT_EYE, w, h)
            ear_right = get_ear(face_landmarks, RIGHT_EYE, w, h)
            ear = (ear_left + ear_right) / 2.0
            
            mar = get_mar(face_landmarks, MOUTH, w, h)
            yaw = get_head_yaw(face_landmarks, w, h)
            
            # 2. Evaluate Drowsiness
            if ear < EYE_AR_THRESH:
                COUNTER += 1
                if COUNTER >= EYE_AR_CONSEC_FRAMES:
                    status = "DROWSY"
                    ${alarmTrigger}
            else:
                COUNTER = 0
                if config.alarmType == "pygame" or config.alarmType == "raspberry_gpio":
                    trigger_alarm(False)

            # 3. Evaluate Yawning
            if mar > MOUTH_AR_THRESH:
                status = "YAWNING"
                ${alarmTrigger}

            # 4. Evaluate Distraction Direction
            if abs(yaw) > YAW_DISTRACTION_THRESH:
                status = "DISTRACTED"

            # Render Landmarks on Face Preview
            for idx in LEFT_EYE + RIGHT_EYE + MOUTH:
                lm = face_landmarks[idx]
                cv2.circle(frame, (int(lm.x * w), int(lm.y * h)), 2, (0, 255, 100), -1)

        # Compute and render telemetry overlays
        now = time.time()
        fps = 1.0 / (now - prev_time)
        prev_time = now
        
        cv2.putText(frame, f"FPS: {fps:.1f}", (10, 30), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (0, 255, 100), 2)
        cv2.putText(frame, f"EAR: {ear:.2f}", (10, 60), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (0, 255, 100), 2)
        cv2.putText(frame, f"MAR: {mar:.2f}", (10, 90), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (0, 255, 100), 2)
        cv2.putText(frame, f"YAW: {yaw:.1f}deg", (10, 120), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (0, 255, 100), 2)
        
        color = (0, 255, 0) if status == "ALERT" else (0, 0, 255) if status == "DROWSY" or status == "YAWNING" else (0, 165, 255)
        cv2.putText(frame, f"STATUS: {status}", (10, 160), cv2.FONT_HERSHEY_SIMPLEX, 0.7, color, 2)
        
        cv2.imshow("Sentinel Driver Guardian", frame)
        
        # Exit on 'q' key click
        if cv2.waitKey(1) & 0xFF == ord('q'):
            break
            
finally:
    print("[INFO] Releasing hardware cameras & terminating threads...")
    cap.release()
    cv2.destroyAllWindows()
    if config.alarmType == "pygame" or config.alarmType == "raspberry_gpio":
        try:
            trigger_alarm(False)
            if config.alarmType == "raspberry_gpio": GPIO.cleanup()
        except: pass
`;
    } else {
      // Dlib logic
      return `"""
================================================================================
  SENTINEL: VISION-BASED DRIVER FATIGUE & DISTRACTION DETECTOR (DLIB)
  Interactive Code Output - Designed for High Performance
================================================================================
"""
import cv2
import numpy as np
import time
import math
${alarmImport}

# Core Detection Threshold Parameters
EYE_AR_THRESH = ${thresholds.eyeArThresh}
EYE_AR_CONSEC_FRAMES = ${thresholds.eyeArConsecFrames}
MOUTH_AR_THRESH = ${thresholds.mouthArThresh}
YAW_DISTRACTION_THRESH = ${thresholds.distractionYawThresh}

# State Trackers
COUNTER = 0
Mouth_Counter = 0

${alarmSetup}

# Import dlib and face detectors
try:
    import dlib
    from scipy.spatial import distance as dist
except ImportError:
    print("Error: Packages missing. Please run: pip install opencv-python dlib scipy")
    exit(1)

print("[INFO] Initializing HOG face detector and shape predictor...")
detector = dlib.get_frontal_face_detector()
# You must download shape_predictor_68_face_landmarks.dat 
try:
    predictor = dlib.shape_predictor("shape_predictor_68_face_landmarks.dat")
except RuntimeError:
    print("RuntimeError: 'shape_predictor_68_face_landmarks.dat' was not found in working directory.")
    print("Please download it from: http://dlib.net/files/shape_predictor_68_face_landmarks.dat.bz2")
    exit(1)

# Index points for eyes and mouth in the 68-landmark catalog
(lStart, lEnd) = (42, 48)
(rStart, rEnd) = (36, 42)
(mStart, mEnd) = (48, 68)

def calculate_ear(eye):
    # scipy Euclidean math for aspect ratio
    A = dist.euclidean(eye[1], eye[5])
    B = dist.euclidean(eye[2], eye[4])
    C = dist.euclidean(eye[0], eye[3])
    return (A + B) / (2.0 * C)

def calculate_mar(mouth):
    # Mouth Aspect Ratio math
    A = dist.euclidean(mouth[13], mouth[19]) # interior lips vertical
    B = dist.euclidean(mouth[15], mouth[17]) # interior lips vertical
    C = dist.euclidean(mouth[12], mouth[16]) # horizontal lips width
    return (A + B) / (2.0 * C)

def get_head_yaw(shape):
    # Landmark 30 is nose tip, 36 is left eye, 45 is right eye
    nose = shape[30]
    left_eye = shape[36]
    right_eye = shape[45]
    
    # Calculate difference ratios to approximate head rotation (yaw)
    left_dist = abs(nose[0] - left_eye[0])
    right_dist = abs(right_eye[0] - nose[0])
    
    if right_dist == 0: right_dist = 0.1
    ratio = left_dist / right_dist
    yaw = (ratio - 1.0) * 45.0
    return yaw

# Initialize Camera Stream Thread
print("[INFO] Starting primary hardware camera thread...")
cap = cv2.VideoCapture(0)
cap.set(cv2.CAP_PROP_FRAME_WIDTH, ${width})
cap.set(cv2.CAP_PROP_FRAME_HEIGHT, ${height})

prev_time = time.time()
frame_count = 0

try:
    while True:
        ret, frame = cap.read()
        if not ret:
            print("[WARNING] Failed to grab frame from camera device.")
            break
            
        frame_count += 1
        ${config.skipFrames ? "# Process alternate frames to optimize embedded CPU loads\n        if frame_count % 2 != 0: continue" : ""}

        gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
        rects = detector(gray, 0)
        
        status = "ALERT"
        ear = 0.33
        mar = 0.15
        yaw = 0.0

        for rect in rects:
            # Map landmarks
            shape_obj = predictor(gray, rect)
            shape = np.zeros((68, 2), dtype="int")
            for i in range(0, 68):
                shape[i] = (shape_obj.part(i).x, shape_obj.part(i).y)
                
            leftEye = shape[lStart:lEnd]
            rightEye = shape[rStart:rEnd]
            mouth = shape[mStart:mEnd]
            
            ear_left = calculate_ear(leftEye)
            ear_right = calculate_ear(rightEye)
            ear = (ear_left + ear_right) / 2.0
            
            mar = calculate_mar(shape)
            yaw = get_head_yaw(shape)
            
            # Analyze metrics
            if ear < EYE_AR_THRESH:
                COUNTER += 1
                if COUNTER >= EYE_AR_CONSEC_FRAMES:
                    status = "DROWSY"
                    ${alarmTrigger}
            else:
                COUNTER = 0
                if config.alarmType == "pygame" or config.alarmType == "raspberry_gpio":
                    trigger_alarm(False)

            if mar > MOUTH_AR_THRESH:
                status = "YAWNING"
                ${alarmTrigger}

            if abs(yaw) > YAW_DISTRACTION_THRESH:
                status = "DISTRACTED"

            # Overlay bounding lines
            for (x, y) in np.concatenate((leftEye, rightEye, mouth), axis=0):
                cv2.circle(frame, (x, y), 2, (0, 255, 100), -1)

        # Output Telemetry HUD overlay
        now = time.time()
        fps = 1.0 / (now - prev_time)
        prev_time = now
        
        cv2.putText(frame, f"FPS: {fps:.1f}", (10, 30), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (0, 255, 100), 2)
        cv2.putText(frame, f"EAR: {ear:.2f}", (10, 60), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (0, 255, 100), 2)
        cv2.putText(frame, f"MAR: {mar:.2f}", (10, 90), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (0, 255, 100), 2)
        cv2.putText(frame, f"YAW: {yaw:.1f}deg", (10, 120), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (0, 255, 100), 2)
        
        color = (0, 255, 0) if status == "ALERT" else (0, 0, 255) if status == "DROWSY" or status == "YAWNING" else (0, 165, 255)
        cv2.putText(frame, f"STATUS: {status}", (10, 160), cv2.FONT_HERSHEY_SIMPLEX, 0.7, color, 2)
        
        cv2.imshow("Sentinel Driver Guardian", frame)
        
        if cv2.waitKey(1) & 0xFF == ord('q'):
            break
            
finally:
    print("[INFO] Releasing hardware cameras & terminating threads...")
    cap.release()
    cv2.destroyAllWindows()
    if config.alarmType == "pygame" or config.alarmType == "raspberry_gpio":
        try:
            trigger_alarm(False)
            if config.alarmType == "raspberry_gpio": GPIO.cleanup()
        except: pass
`;
    }
  };

  return (
    <div id="code-generator-section" className="bg-[#020804] border border-emerald-900/60 rounded-lg p-5 shadow-lg shadow-emerald-950/20">
      <div className="flex justify-between items-center mb-4 border-b border-emerald-950 pb-2">
        <div className="flex items-center gap-2">
          <Code2 size={16} className="text-emerald-400" />
          <h3 className="text-emerald-400 font-mono text-sm font-bold tracking-wider">
            INTERACTIVE PYTHON CODE EXPORTER
          </h3>
        </div>
        <button
          id="btn-copy-code"
          onClick={copyToClipboard}
          className="bg-emerald-950 hover:bg-emerald-900 text-emerald-400 border border-emerald-800/80 rounded py-1 px-3 text-xs font-mono font-bold transition flex items-center gap-1.5"
        >
          {copied ? (
            <>
              <Check size={13} className="text-emerald-400" />
              COPIED!
            </>
          ) : (
            <>
              <Copy size={13} />
              COPY PYTHON CODE
            </>
          )}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Controls Configuration */}
        <div className="space-y-4 bg-black/40 border border-emerald-950 p-4 rounded">
          <div className="flex items-center gap-2 border-b border-emerald-950/80 pb-2">
            <Settings size={14} className="text-emerald-500" />
            <h4 className="font-mono text-xs text-emerald-400 font-bold uppercase tracking-wider">Build Parameters</h4>
          </div>

          {/* Library Backend selection */}
          <div className="space-y-1.5">
            <label className="block text-xs font-mono text-emerald-500 font-semibold">
              Computer Vision Backend:
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                id="btn-backend-mediapipe"
                onClick={() => onConfigChange({ ...config, backend: "mediapipe" })}
                className={`text-xs font-mono py-1.5 px-2 rounded border transition ${
                  config.backend === "mediapipe"
                    ? "bg-emerald-950/50 border-emerald-400 text-emerald-300"
                    : "bg-black border-emerald-950 hover:border-emerald-800 text-emerald-600 hover:text-emerald-400"
                }`}
              >
                MediaPipe Mesh
              </button>
              <button
                id="btn-backend-dlib"
                onClick={() => onConfigChange({ ...config, backend: "dlib" })}
                className={`text-xs font-mono py-1.5 px-2 rounded border transition ${
                  config.backend === "dlib"
                    ? "bg-emerald-950/50 border-emerald-400 text-emerald-300"
                    : "bg-black border-emerald-950 hover:border-emerald-800 text-emerald-600 hover:text-emerald-400"
                }`}
              >
                Dlib Landmarks
              </button>
            </div>
            <p className="text-[10px] font-mono text-emerald-700">
              {config.backend === "mediapipe"
                ? "Highly portable. Does not require compilation. Best for Raspberry Pi or Mac/PC."
                : "Classic, very accurate. Needs CMake/C++ compiler configured on host."}
            </p>
          </div>

          {/* Alarm Type */}
          <div className="space-y-1.5">
            <label className="block text-xs font-mono text-emerald-500 font-semibold">
              Fatigue Alarm Trigger:
            </label>
            <select
              id="select-alarm-type"
              value={config.alarmType}
              onChange={(e) =>
                onConfigChange({ ...config, alarmType: e.target.value as any })
              }
              className="w-full bg-black border border-emerald-950 rounded py-1.5 px-2 text-xs font-mono text-emerald-300 outline-none focus:border-emerald-700 transition"
            >
              <option value="simple_beep">Terminal Audio Beep (sys.stdout)</option>
              <option value="playsound">playsound Audio Player</option>
              <option value="pygame">Pygame Audio Loop (Continuous)</option>
              <option value="raspberry_gpio">Raspberry Pi GPIO Active Buzzer</option>
            </select>
            <p className="text-[10px] font-mono text-emerald-700">
              {config.alarmType === "raspberry_gpio"
                ? "Sends active High signal (5V) to physical buzzer or relay on GPIO pin 18."
                : "Plays an audio file on fatigue detection."}
            </p>
          </div>

          {/* Skip frames and resolution */}
          <div className="space-y-1.5">
            <label className="block text-xs font-mono text-emerald-500 font-semibold">
              Capture Resolution:
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                id="btn-res-480"
                onClick={() => onConfigChange({ ...config, captureResolution: "640x480" })}
                className={`text-xs font-mono py-1.5 px-2 rounded border transition ${
                  config.captureResolution === "640x480"
                    ? "bg-emerald-950/50 border-emerald-400 text-emerald-300"
                    : "bg-black border-emerald-950 hover:border-emerald-800 text-emerald-600 hover:text-emerald-400"
                }`}
              >
                640x480 (Recommended)
              </button>
              <button
                id="btn-res-720"
                onClick={() => onConfigChange({ ...config, captureResolution: "1280x720" })}
                className={`text-xs font-mono py-1.5 px-2 rounded border transition ${
                  config.captureResolution === "1280x720"
                    ? "bg-emerald-950/50 border-emerald-400 text-emerald-300"
                    : "bg-black border-emerald-950 hover:border-emerald-800 text-emerald-600 hover:text-emerald-400"
                }`}
              >
                1280x720
              </button>
            </div>
          </div>

          <div className="pt-2 border-t border-emerald-950/80">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono text-emerald-500 font-semibold">Skip Alternate Frames</span>
              <input
                id="checkbox-skip-frames"
                type="checkbox"
                checked={config.skipFrames}
                onChange={(e) => onConfigChange({ ...config, skipFrames: e.target.checked })}
                className="accent-emerald-400 cursor-pointer h-4 w-4"
              />
            </div>
            <p className="text-[10px] font-mono text-emerald-700 mt-1">
              Processes alternate camera frames. Critical for achieving 30 FPS on Raspberry Pi 3 or 4.
            </p>
          </div>
        </div>

        {/* Code Visualizer (Hacker Terminal style) */}
        <div className="lg:col-span-2 flex flex-col h-[340px] border border-emerald-950 rounded overflow-hidden">
          {/* Code Window Header */}
          <div className="bg-emerald-950/30 px-3 py-2 flex items-center justify-between border-b border-emerald-950">
            <div className="flex gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-red-600"></span>
              <span className="w-2.5 h-2.5 rounded-full bg-yellow-600"></span>
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-600"></span>
            </div>
            <span className="text-[10px] font-mono text-emerald-400 tracking-widest uppercase">
              driver_guardian.py
            </span>
          </div>

          {/* Actual Code Output */}
          <div className="bg-black/90 p-4 font-mono text-xs text-emerald-400/90 overflow-y-auto flex-1 select-all whitespace-pre leading-relaxed scrollbar-thin scrollbar-thumb-emerald-900 scrollbar-track-black">
            {generatePythonCode()}
          </div>
        </div>
      </div>
    </div>
  );
}
