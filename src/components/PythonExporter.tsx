import { useState } from "react";
import { DetectionThresholds, PythonConfig } from "../types";
import { Terminal, Copy, Check, Download, Layers, Radio, Cpu, FileText } from "lucide-react";

interface PythonExporterProps {
  thresholds: DetectionThresholds;
}

export default function PythonExporter({ thresholds }: PythonExporterProps) {
  const [config, setConfig] = useState<PythonConfig>({
    backend: "dlib",
    alarmType: "playsound",
    captureResolution: "640x480",
    skipFrames: true,
  });

  const [copied, setCopied] = useState<boolean>(false);
  const [activeFile, setActiveFile] = useState<"code" | "requirements" | "hardware">("code");

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Generate python code based on state configurations
  const getPythonCode = () => {
    const eyeThresh = thresholds.eyeArThresh.toFixed(3);
    const eyeConsec = thresholds.eyeArConsecFrames;
    const mouthThresh = thresholds.mouthArThresh.toFixed(3);
    const yawThresh = thresholds.distractionYawThresh.toFixed(1);
    const width = config.captureResolution.split("x")[0];
    const height = config.captureResolution.split("x")[1];

    let alarmImports = "";
    let alarmInit = "";
    let alarmTrigger = "";
    let alarmStop = "";

    if (config.alarmType === "simple_beep") {
      alarmImports = "import os";
      alarmTrigger = `
        # Trigger standard system bell
        print("\\a", end="")`;
    } else if (config.alarmType === "playsound") {
      alarmImports = "from playsound import playsound\nimport threading";
      alarmInit = `
# Threaded function to play alarm sound without freezing OpenCV loop
alarm_active = False
def play_alarm_sound():
    global alarm_active
    while alarm_active:
        try:
            playsound('alarm.wav')
        except Exception as e:
            print(f"Alarm play error: {e}")
`;
      alarmTrigger = `
        global alarm_active
        if not alarm_active:
            alarm_active = True
            threading.Thread(target=play_alarm_sound, daemon=True).start()`;
      alarmStop = `
    global alarm_active
    alarm_active = False`;
    } else if (config.alarmType === "pygame") {
      alarmImports = "from pygame import mixer";
      alarmInit = `
# Initialize pygame mixer for low latency alert playback
mixer.init()
mixer.music.load('alarm.wav')
mixer.music.set_volume(0.8)
`;
      alarmTrigger = `
        if not mixer.music.get_busy():
            mixer.music.play(-1) # Loop alarm infinitely`;
      alarmStop = `
    if mixer.music.get_busy():
        mixer.music.stop()`;
    } else if (config.alarmType === "raspberry_gpio") {
      alarmImports = "import RPi.GPIO as GPIO\nimport time";
      alarmInit = `
# Hardware Setup: Configure GPIO pin 18 for active buzzer alarm
BUZZER_PIN = 18
GPIO.setmode(GPIO.BCM)
GPIO.setup(BUZZER_PIN, GPIO.OUT)
GPIO.output(BUZZER_PIN, GPIO.LOW)
`;
      alarmTrigger = `
        GPIO.output(BUZZER_PIN, GPIO.HIGH) # Send 5V to active buzzer`;
      alarmStop = `
    GPIO.output(BUZZER_PIN, GPIO.LOW) # Turn off buzzer`;
    }

    if (config.backend === "dlib") {
      return `"""
Vision-Based Driver Drowsiness & Distraction Detection Hub
Compiled with Dlib Facial Landmarks + OpenCV
=============================================================
This python script implements real-time driver fatigue monitoring.
It computes:
  - Eye Aspect Ratio (EAR) for micro-sleep / blinks.
  - Mouth Aspect Ratio (MAR) for heavy yawning events.
  - Head Pose Estimation (Yaw Angle) for driver distraction tracking.
"""

import cv2
import dlib
import numpy as np
from scipy.spatial import distance as dist
${alarmImports}

# CONSTANTS AND USER THRESHOLDS (Linked directly from AI Studio dashboard)
EYE_AR_THRESH = ${eyeThresh}
EYE_AR_CONSEC_FRAMES = ${eyeConsec}
MOUTH_AR_THRESH = ${mouthThresh}
YAW_DISTRACTION_THRESH = ${yawThresh}

# Define indices for face landmarks (68 shape predictor)
# dlib 68-landmarks: left eye is 36-41, right eye is 42-47, mouth is 48-67
LEFT_EYE_INDICES = list(range(36, 42))
RIGHT_EYE_INDICES = list(range(42, 48))
MOUTH_INDICES = list(range(48, 68))

${alarmInit}

def calculate_ear(eye):
    # Compute Euclidean distances between the two sets of vertical eye landmarks
    A = dist.euclidean(eye[1], eye[5])
    B = dist.euclidean(eye[2], eye[4])
    # Compute Euclidean distance between the horizontal eye landmark
    C = dist.euclidean(eye[0], eye[3])
    # EAR Formula
    return (A + B) / (2.0 * C)

def calculate_mar(mouth):
    # MAR Formula: ratio of vertical jaw opening to total lip width
    A = dist.euclidean(mouth[14], mouth[18]) # top to bottom inner lip
    B = dist.euclidean(mouth[12], mouth[16]) # corner to corner inner lip
    return A / B

def estimate_head_pose(shape, size):
    # Approximate 3D positions of key facial landmarks (Nose, Chin, Eyes, Mouth corners)
    model_points = np.array([
        (0.0, 0.0, 0.0),             # Nose tip
        (0.0, -330.0, -65.0),        # Chin
        (-225.0, 170.0, -135.0),     # Left eye corner
        (225.0, 170.0, -135.0),      # Right eye corner
        (-150.0, -150.0, -125.0),    # Left mouth corner
        (150.0, -150.0, -125.0)      # Right mouth corner
    ])

    # Corresponding 2D coordinates from dlib landmarks
    image_points = np.array([
        (shape.part(30).x, shape.part(30).y),     # Nose tip
        (shape.part(8).x, shape.part(8).y),       # Chin
        (shape.part(36).x, shape.part(36).y),     # Left eye corner
        (shape.part(45).x, shape.part(45).y),     # Right eye corner
        (shape.part(48).x, shape.part(48).y),     # Left mouth corner
        (shape.part(54).x, shape.part(54).y)      # Right mouth corner
    ], dtype="double")

    # Camera calibration configuration
    focal_length = size[1]
    center = (size[1]/2, size[0]/2)
    camera_matrix = np.array([
        [focal_length, 0, center[0]],
        [0, focal_length, center[1]],
        [0, 0, 1]
    ], dtype="double")

    dist_coeffs = np.zeros((4,1)) # Assuming no lens distortion
    (success, rotation_vector, translation_vector) = cv2.solvePnP(
        model_points, image_points, camera_matrix, dist_coeffs, flags=cv2.SOLVEPNP_ITERATIVE
    )

    # Convert rotation vector to rotation matrix
    rmat, _ = cv2.Rodrigues(rotation_vector)
    # Calculate yaw, pitch, roll
    angles, _, _, _, _, _ = cv2.RQDecompose3x3(rmat)
    yaw = angles[1] # horizontal deflection
    return yaw

def trigger_alarm():
    # Helper to route alarm trigger code${alarmTrigger}

def silence_alarm():
    # Helper to turn off alarm${alarmStop}

print("[INFO] Loading facial landmark predictor...")
detector = dlib.get_frontal_face_detector()
# Standard dlib shape predictor (Download 'shape_predictor_68_face_landmarks.dat' to source directory)
try:
    predictor = dlib.shape_predictor("shape_predictor_68_face_landmarks.dat")
except RuntimeError:
    print("[ERROR] 'shape_predictor_68_face_landmarks.dat' file not found!")
    print("Download it from: http://dlib.net/files/shape_predictor_68_face_landmarks.dat.bz2")
    exit(1)

print("[INFO] Starting video capture thread...")
cap = cv2.VideoCapture(0)
cap.set(cv2.CAP_PROP_FRAME_WIDTH, ${width})
cap.set(cv2.CAP_PROP_FRAME_HEIGHT, ${height})

FRAME_COUNTER = 0
ALARM_ON = False

while True:
    ret, frame = cap.read()
    if not ret:
        break

    frame = cv2.flip(frame, 1) # Mirror flip
    gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
    size = frame.shape

    # Detect faces in gray scale
    rects = detector(gray, 0)

    for rect in rects:
        shape = predictor(gray, rect)
        
        # Extract coordinates
        coords = np.zeros((68, 2), dtype="int")
        for i in range(0, 68):
            coords[i] = (shape.part(i).x, shape.part(i).y)

        # 1. EAR Calculation
        left_eye = coords[LEFT_EYE_INDICES]
        right_eye = coords[RIGHT_EYE_INDICES]
        left_ear = calculate_ear(left_eye)
        right_ear = calculate_ear(right_eye)
        ear = (left_ear + right_ear) / 2.0

        # 2. MAR Calculation
        mouth = coords[MOUTH_INDICES]
        mar = calculate_mar(mouth)

        # 3. Head Yaw Pose Estimation
        yaw = estimate_head_pose(shape, size)

        # Draw overlays on video
        for (x, y) in coords:
            cv2.circle(frame, (x, y), 2, (0, 255, 102), -1)

        # --- Drowsiness Logic (EAR check) ---
        if ear < EYE_AR_THRESH:
            FRAME_COUNTER += 1
            if FRAME_COUNTER >= EYE_AR_CONSEC_FRAMES:
                if not ALARM_ON:
                    ALARM_ON = True
                    trigger_alarm()
                cv2.putText(frame, "DROWSINESS DETECTED!", (10, 30),
                            cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 0, 255), 2)
        else:
            FRAME_COUNTER = 0
            if ALARM_ON and mar < MOUTH_AR_THRESH and abs(yaw) < YAW_DISTRACTION_THRESH:
                ALARM_ON = False
                silence_alarm()

        # --- Yawn Logic (MAR check) ---
        if mar > MOUTH_AR_THRESH:
            cv2.putText(frame, "YAWNING DETECTED!", (10, 60),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 165, 255), 2)
            if not ALARM_ON:
                ALARM_ON = True
                trigger_alarm()

        # --- Distraction Logic (Yaw check) ---
        if abs(yaw) > YAW_DISTRACTION_THRESH:
            cv2.putText(frame, "DISTRACTED! LOOK FORWARD", (10, 90),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 102, 255), 2)
            if not ALARM_ON:
                ALARM_ON = True
                trigger_alarm()

        # Output HUD
        cv2.putText(frame, f"EAR: {ear:.2f} MAR: {mar:.2f} Yaw: {yaw:.1f}", (10, size[0] - 20),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.5, (255, 255, 255), 1)

    cv2.imshow("Driver Fatigue & Gaze System", frame)
    key = cv2.waitKey(1) & 0xFF
    if key == 27 or key == ord("q"):
        break

silence_alarm()
cap.release()
cv2.destroyAllWindows()
if '${config.alarmType}' == 'raspberry_gpio':
    GPIO.cleanup()
`;
    } else {
      // MediaPipe Python code template
      return `"""
Vision-Based Driver Drowsiness & Distraction Detection Hub
Compiled with MediaPipe FaceMesh + OpenCV
=============================================================
This python script implements real-time driver fatigue monitoring.
It computes:
  - Eye Aspect Ratio (EAR) for micro-sleep / blinks.
  - Mouth Aspect Ratio (MAR) for heavy yawning events.
  - Head Pose Estimation (Yaw Angle) for driver distraction tracking.
"""

import cv2
import mediapipe as mp
import numpy as np
from scipy.spatial import distance as dist
${alarmImports}

# CONSTANTS AND USER THRESHOLDS (Linked directly from AI Studio dashboard)
EYE_AR_THRESH = ${eyeThresh}
EYE_AR_CONSEC_FRAMES = ${eyeConsec}
MOUTH_AR_THRESH = ${mouthThresh}
YAW_DISTRACTION_THRESH = ${yawThresh}

# MediaPipe landmark mappings for FaceMesh mesh grid
# Left Eye indexes, Right Eye indexes, Mouth indexes
L_EYE = [362, 385, 387, 263, 373, 380]
R_EYE = [33, 160, 158, 133, 153, 144]
INNER_LIPS = [78, 81, 13, 311, 308, 402, 14, 178]

${alarmInit}

def calculate_ear(eye_landmarks, landmarks, width, height):
    # Convert normalized landmarks back to pixel space
    pts = []
    for idx in eye_landmarks:
        lm = landmarks[idx]
        pts.append((int(lm.x * width), int(lm.y * height)))
    
    # Calculate EAR using euclidean distance
    A = dist.euclidean(pts[1], pts[5])
    B = dist.euclidean(pts[2], pts[4])
    C = dist.euclidean(pts[0], pts[3])
    return (A + B) / (2.0 * C)

def calculate_mar(lip_landmarks, landmarks, width, height):
    pts = []
    for idx in lip_landmarks:
        lm = landmarks[idx]
        pts.append((int(lm.x * width), int(lm.y * height)))
    
    A = dist.euclidean(pts[2], pts[6]) # Top to bottom inner lip
    B = dist.euclidean(pts[0], pts[4]) # Corner to corner inner lip
    return A / B

def estimate_head_pose(landmarks, width, height):
    # 3D generic facial points
    model_points = np.array([
        (0.0, 0.0, 0.0),             # Nose tip (landmark 1)
        (0.0, -330.0, -65.0),        # Chin (landmark 152)
        (-225.0, 170.0, -135.0),     # Left eye corner (landmark 33)
        (225.0, 170.0, -135.0),      # Right eye corner (landmark 263)
        (-150.0, -150.0, -125.0),    # Left mouth corner (landmark 61)
        (150.0, -150.0, -125.0)      # Right mouth corner (landmark 291)
    ])

    # Corresponding 2D locations from MediaPipe FaceMesh
    image_points = np.array([
        (int(landmarks[1].x * width), int(landmarks[1].y * height)),      # Nose tip
        (int(landmarks[152].x * width), int(landmarks[152].y * height)),  # Chin
        (int(landmarks[33].x * width), int(landmarks[33].y * height)),    # Left eye corner
        (int(landmarks[263].x * width), int(landmarks[263].y * height)),  # Right eye corner
        (int(landmarks[61].x * width), int(landmarks[61].y * height)),    # Left mouth corner
        (int(landmarks[291].x * width), int(landmarks[291].y * height))   # Right mouth corner
    ], dtype="double")

    # Camera calibration matrix
    focal_length = width
    center = (width / 2, height / 2)
    camera_matrix = np.array([
        [focal_length, 0, center[0]],
        [0, focal_length, center[1]],
        [0, 0, 1]
    ], dtype="double")

    dist_coeffs = np.zeros((4, 1))
    success, rotation_vector, translation_vector = cv2.solvePnP(
        model_points, image_points, camera_matrix, dist_coeffs, flags=cv2.SOLVEPNP_ITERATIVE
    )

    rmat, _ = cv2.Rodrigues(rotation_vector)
    angles, _, _, _, _, _ = cv2.RQDecompose3x3(rmat)
    yaw = angles[1]
    return yaw

def trigger_alarm():
    # Helper to route alarm trigger code${alarmTrigger}

def silence_alarm():
    # Helper to turn off alarm${alarmStop}

print("[INFO] Initializing MediaPipe FaceMesh solution...")
mp_face_mesh = mp.solutions.face_mesh
face_mesh = mp_face_mesh.FaceMesh(
    max_num_faces=1,
    refine_landmarks=True,
    min_detection_confidence=0.5,
    min_tracking_confidence=0.5
)

print("[INFO] Starting video stream...")
cap = cv2.VideoCapture(0)
cap.set(cv2.CAP_PROP_FRAME_WIDTH, ${width})
cap.set(cv2.CAP_PROP_FRAME_HEIGHT, ${height})

FRAME_COUNTER = 0
ALARM_ON = False

while True:
    ret, frame = cap.read()
    if not ret:
        break

    frame = cv2.flip(frame, 1)
    rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
    height_f, width_f, _ = frame.shape

    results = face_mesh.process(rgb_frame)

    if results.multi_face_landmarks:
        for face_landmarks in results.multi_face_landmarks:
            landmarks = face_landmarks.landmark

            # 1. EAR Calculation
            left_ear = calculate_ear(L_EYE, landmarks, width_f, height_f)
            right_ear = calculate_ear(R_EYE, landmarks, width_f, height_f)
            ear = (left_ear + right_ear) / 2.0

            # 2. MAR Calculation
            mar = calculate_mar(INNER_LIPS, landmarks, width_f, height_f)

            # 3. Gaze/Yaw estimation
            yaw = estimate_head_pose(landmarks, width_f, height_f)

            # Draw key landmarks for visual confirmation
            for idx in L_EYE + R_EYE + INNER_LIPS:
                pt = landmarks[idx]
                cv2.circle(frame, (int(pt.x * width_f), int(pt.y * height_f)), 1, (0, 255, 0), -1)

            # --- Drowsiness Check ---
            if ear < EYE_AR_THRESH:
                FRAME_COUNTER += 1
                if FRAME_COUNTER >= EYE_AR_CONSEC_FRAMES:
                    if not ALARM_ON:
                        ALARM_ON = True
                        trigger_alarm()
                    cv2.putText(frame, "DROWSINESS WARN!", (10, 30),
                                cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 0, 255), 2)
            else:
                FRAME_COUNTER = 0
                if ALARM_ON and mar < MOUTH_AR_THRESH and abs(yaw) < YAW_DISTRACTION_THRESH:
                    ALARM_ON = False
                    silence_alarm()

            # --- Yawn Check ---
            if mar > MOUTH_AR_THRESH:
                cv2.putText(frame, "YAWNING WARNING!", (10, 60),
                            cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 165, 255), 2)
                if not ALARM_ON:
                    ALARM_ON = True
                    trigger_alarm()

            # --- Distraction Check ---
            if abs(yaw) > YAW_DISTRACTION_THRESH:
                cv2.putText(frame, "DISTRACTED! FOCUS ROAD", (10, 90),
                            cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 102, 255), 2)
                if not ALARM_ON:
                    ALARM_ON = True
                    trigger_alarm()

            # HUD display
            cv2.putText(frame, f"EAR: {ear:.2f} MAR: {mar:.2f} Yaw: {yaw:.1f}", (10, height_f - 20),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.5, (255, 255, 255), 1)

    cv2.imshow("Driver Fatigue & Gaze System (MediaPipe)", frame)
    key = cv2.waitKey(1) & 0xFF
    if key == 27 or key == ord("q"):
        break

silence_alarm()
cap.release()
cv2.destroyAllWindows()
if '${config.alarmType}' == 'raspberry_gpio':
    GPIO.cleanup()
`;
    }
  };

  const getRequirements = () => {
    if (config.backend === "dlib") {
      return `opencv-python>=4.8.0
dlib>=19.24.2
numpy>=1.24.0
scipy>=1.10.0
${config.alarmType === "playsound" ? "playsound==1.2.2" : ""}
${config.alarmType === "pygame" ? "pygame>=2.5.0" : ""}
`;
    } else {
      return `opencv-python>=4.8.0
mediapipe>=0.10.0
numpy>=1.24.0
scipy>=1.10.0
${config.alarmType === "playsound" ? "playsound==1.2.2" : ""}
${config.alarmType === "pygame" ? "pygame>=2.5.0" : ""}
`;
    }
  };

  const getHardwareGuide = () => {
    return `# Raspberry Pi Hardware Wiring & Deployment Guide

To deploy this driver drowsiness and distraction detector as an embedded hardware solution inside a real vehicle, you can use a **Raspberry Pi 4 / 5** or a **Jetson Nano**.

### 1. Active Piezo Buzzer Connection (5V Alarm)
An active buzzer sounds automatically when powered. We trigger it via a GPIO PIN.

| Raspberry Pi Pin | Component Pin | Description |
| :--- | :--- | :--- |
| **GPIO 18 (Pin 12)** | **Buzzer positive (+)** | Digital High (5V logic) triggers sound |
| **GND (Pin 6)** | **Buzzer negative (-)** | Common Ground return |

### 2. High Performance Optimizations for Raspberry Pi
Running OpenCV with Deep Face meshes can strain the CPU, causing high latency. Implement these tips to secure **30+ FPS**:

1. **Resolution Downscaling**:
   Do not read frames at 1080p. Keep capture resolution at \`640x480\` in cv2 config. It speeds up landmark parsing by **300%**.
   
2. **Frame Skipping / Dropping**:
   Process landmarks every *second* or *third* frame instead of every frame, and reuse results for rendering.
   
3. **Use Infrared (IR) Camera Modules**:
   Standard USB webcams fail completely in night driving. Always use an IR camera module with IR-illuminating LEDs. This produces clear grayscale landmarks in pitch black darkness.

4. **Multi-threaded Sound Alert**:
   Playing alert WAVs synchronously stalls the video stream! Always route audio on a separate Python Thread or daemon.
`;
  };

  const activeContent =
    activeFile === "code"
      ? getPythonCode()
      : activeFile === "requirements"
      ? getRequirements()
      : getHardwareGuide();

  const handleDownload = () => {
    const filename =
      activeFile === "code"
        ? "drowsiness_detector.py"
        : activeFile === "requirements"
        ? "requirements.txt"
        : "HARDWARE_DEPLOYMENT.md";
    
    const blob = new Blob([activeContent], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div id="code-generator" className="bg-slate-900 border border-slate-800/80 rounded-2xl overflow-hidden shadow-2xl flex flex-col h-full">
      {/* Exporter Head */}
      <div className="bg-slate-950/30 p-5 border-b border-slate-800/60">
        <div className="flex items-center gap-2 mb-1.5">
          <Terminal size={16} className="text-indigo-400" />
          <h3 className="text-xs font-bold tracking-wider text-slate-200 font-display uppercase">
            PYTHON SOURCE COMPILER
          </h3>
        </div>
        <p className="text-xs text-slate-400 leading-relaxed font-sans">
          Configure physical parameters below to compile a custom, ready-to-run Python script matching your physical environment.
        </p>
      </div>

      {/* Grid: Settings vs Code Output */}
      <div className="grid grid-cols-1 xl:grid-cols-3 divide-y xl:divide-y-0 xl:divide-x divide-slate-800/60 flex-1">
        {/* Settings column */}
        <div className="p-5 flex flex-col gap-4 bg-slate-950/20">
          <div>
            <label className="text-[11px] font-mono font-bold text-slate-400 uppercase tracking-wider block mb-2.5 flex items-center gap-1.5">
              <Layers size={11} className="text-indigo-400" /> Landmark Core Backend
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setConfig({ ...config, backend: "dlib" })}
                className={`py-2 px-2 text-xs font-mono rounded-xl border transition-all duration-200 text-center font-semibold ${
                  config.backend === "dlib"
                    ? "bg-indigo-500/10 text-indigo-300 border-indigo-500/40 shadow-[0_0_12px_rgba(99,102,241,0.08)]"
                    : "bg-slate-950/50 text-slate-400 border-slate-800 hover:border-slate-700 hover:text-slate-200"
                }`}
              >
                dlib 68-Mesh
              </button>
              <button
                onClick={() => setConfig({ ...config, backend: "mediapipe" })}
                className={`py-2 px-2 text-xs font-mono rounded-xl border transition-all duration-200 text-center font-semibold ${
                  config.backend === "mediapipe"
                    ? "bg-indigo-500/10 text-indigo-300 border-indigo-500/40 shadow-[0_0_12px_rgba(99,102,241,0.08)]"
                    : "bg-slate-950/50 text-slate-400 border-slate-800 hover:border-slate-700 hover:text-slate-200"
                }`}
              >
                MediaPipe Mesh
              </button>
            </div>
            <p className="text-[10px] text-slate-500 mt-2 font-sans leading-relaxed">
              {config.backend === "dlib"
                ? "Highly robust. Requires installing CMake and C++ compiler to compile dlib wheels."
                : "Extremely fast on ARM processors (Raspberry Pi/mchips). Lightweight setup."}
            </p>
          </div>

          <div>
            <label className="text-[11px] font-mono font-bold text-slate-400 uppercase tracking-wider block mb-2.5 flex items-center gap-1.5">
              <Radio size={11} className="text-indigo-400" /> Physical Feedback Alarm
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setConfig({ ...config, alarmType: "playsound" })}
                className={`py-2 px-1 text-[10px] font-mono rounded-xl border transition-all duration-200 text-center font-semibold ${
                  config.alarmType === "playsound"
                    ? "bg-indigo-500/10 text-indigo-300 border-indigo-500/40 shadow-[0_0_12px_rgba(99,102,241,0.08)]"
                    : "bg-slate-950/50 text-slate-400 border-slate-800 hover:border-slate-700 hover:text-slate-200"
                }`}
              >
                playsound
              </button>
              <button
                onClick={() => setConfig({ ...config, alarmType: "pygame" })}
                className={`py-2 px-1 text-[10px] font-mono rounded-xl border transition-all duration-200 text-center font-semibold ${
                  config.alarmType === "pygame"
                    ? "bg-indigo-500/10 text-indigo-300 border-indigo-500/40 shadow-[0_0_12px_rgba(99,102,241,0.08)]"
                    : "bg-slate-950/50 text-slate-400 border-slate-800 hover:border-slate-700 hover:text-slate-200"
                }`}
              >
                pygame.mixer
              </button>
              <button
                onClick={() => setConfig({ ...config, alarmType: "raspberry_gpio" })}
                className={`py-2 px-1 text-[10px] font-mono rounded-xl border transition-all duration-200 text-center font-semibold ${
                  config.alarmType === "raspberry_gpio"
                    ? "bg-indigo-500/10 text-indigo-300 border-indigo-500/40 shadow-[0_0_12px_rgba(99,102,241,0.08)]"
                    : "bg-slate-950/50 text-slate-400 border-slate-800 hover:border-slate-700 hover:text-slate-200"
                }`}
              >
                Raspberry GPIO
              </button>
              <button
                onClick={() => setConfig({ ...config, alarmType: "simple_beep" })}
                className={`py-2 px-1 text-[10px] font-mono rounded-xl border transition-all duration-200 text-center font-semibold ${
                  config.alarmType === "simple_beep"
                    ? "bg-indigo-500/10 text-indigo-300 border-indigo-500/40 shadow-[0_0_12px_rgba(99,102,241,0.08)]"
                    : "bg-slate-950/50 text-slate-400 border-slate-800 hover:border-slate-700 hover:text-slate-200"
                }`}
              >
                Console Bell
              </button>
            </div>
          </div>

          <div>
            <label className="text-[11px] font-mono font-bold text-slate-400 uppercase tracking-wider block mb-2.5 flex items-center gap-1.5">
              <Cpu size={11} className="text-indigo-400" /> Resolution & Frames
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setConfig({ ...config, captureResolution: "640x480" })}
                className={`py-2 px-2 text-xs font-mono rounded-xl border transition-all duration-200 text-center font-semibold ${
                  config.captureResolution === "640x480"
                    ? "bg-indigo-500/10 text-indigo-300 border-indigo-500/40 shadow-[0_0_12px_rgba(99,102,241,0.08)]"
                    : "bg-slate-950/50 text-slate-400 border-slate-800 hover:border-slate-700 hover:text-slate-200"
                }`}
              >
                640x480 (Rec)
              </button>
              <button
                onClick={() => setConfig({ ...config, captureResolution: "1280x720" })}
                className={`py-2 px-2 text-xs font-mono rounded-xl border transition-all duration-200 text-center font-semibold ${
                  config.captureResolution === "1280x720"
                    ? "bg-indigo-500/10 text-indigo-300 border-indigo-500/40 shadow-[0_0_12px_rgba(99,102,241,0.08)]"
                    : "bg-slate-950/50 text-slate-400 border-slate-800 hover:border-slate-700 hover:text-slate-200"
                }`}
              >
                1280x720 (HD)
              </button>
            </div>
          </div>

          <div className="mt-auto bg-slate-950/40 border border-slate-800/80 rounded-xl p-3.5 text-[11px] text-slate-400 leading-relaxed font-mono flex flex-col gap-1.5 shadow-inner">
            <span className="text-indigo-400 font-semibold uppercase tracking-wider text-[10px]">✓ Syncing Live Indicators:</span>
            <span>EYE_AR_THRESH = {thresholds.eyeArThresh.toFixed(3)}</span>
            <span>MOUTH_AR_THRESH = {thresholds.mouthArThresh.toFixed(3)}</span>
            <span>YAW_THRESH = {thresholds.distractionYawThresh.toFixed(1)}°</span>
          </div>
        </div>

        {/* Code viewing & exporting column */}
        <div className="xl:col-span-2 flex flex-col h-[520px]">
          {/* File Tab selector */}
          <div className="bg-slate-950/40 px-4 py-3 border-b border-slate-800/60 flex items-center justify-between">
            <div className="flex gap-1.5">
              <button
                onClick={() => setActiveFile("code")}
                className={`px-3 py-1.5 text-xs font-mono rounded-lg border transition-all duration-200 flex items-center gap-1.5 ${
                  activeFile === "code"
                    ? "bg-slate-900 text-slate-100 border-slate-800 font-semibold"
                    : "text-slate-400 border-transparent hover:text-slate-200"
                }`}
              >
                <Terminal size={13} />
                drowsiness_detector.py
              </button>
              <button
                onClick={() => setActiveFile("requirements")}
                className={`px-3 py-1.5 text-xs font-mono rounded-lg border transition-all duration-200 flex items-center gap-1.5 ${
                  activeFile === "requirements"
                    ? "bg-slate-900 text-slate-100 border-slate-800 font-semibold"
                    : "text-slate-400 border-transparent hover:text-slate-200"
                }`}
              >
                <FileText size={13} />
                requirements.txt
              </button>
              <button
                onClick={() => setActiveFile("hardware")}
                className={`px-3 py-1.5 text-xs font-mono rounded-lg border transition-all duration-200 flex items-center gap-1.5 ${
                  activeFile === "hardware"
                    ? "bg-slate-900 text-slate-100 border-slate-800 font-semibold"
                    : "text-slate-400 border-transparent hover:text-slate-200"
                }`}
              >
                <Cpu size={13} />
                Deployment_Guide.md
              </button>
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => handleCopy(activeContent)}
                className="p-2 text-slate-300 hover:text-slate-100 bg-slate-900 border border-slate-850 hover:bg-slate-800 rounded-lg transition-all"
                title="Copy contents to clipboard"
              >
                {copied ? <Check size={13} className="text-indigo-400" /> : <Copy size={13} />}
              </button>
              <button
                onClick={handleDownload}
                className="p-2 text-slate-300 hover:text-slate-100 bg-slate-900 border border-slate-850 hover:bg-slate-800 rounded-lg transition-all"
                title="Download file"
              >
                <Download size={13} />
              </button>
            </div>
          </div>

          {/* Actual Code content */}
          <div className="flex-1 overflow-auto bg-slate-950/70 p-5 text-[11px] font-mono leading-relaxed text-slate-300 select-all border-t border-slate-950">
            <pre className="whitespace-pre">{activeContent}</pre>
          </div>
        </div>
      </div>
    </div>
  );
}
