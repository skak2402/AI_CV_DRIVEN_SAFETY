import React, { useRef, useEffect, useState } from "react";
import { DriverStatus, DetectionThresholds } from "../types";
import { Eye, EyeOff, ShieldAlert, Zap, Compass, Activity, Camera, Loader2, Sliders } from "lucide-react";

interface SimulationViewportProps {
  status: DriverStatus;
  ear: number;
  mar: number;
  yaw: number;
  thresholds: DetectionThresholds;
  onStatusChange: (status: DriverStatus) => void;
  isLiveScanning: boolean;
  onModeChange: (enabled: boolean) => void;
  onLiveMetricsUpdate: (ear: number, mar: number, yaw: number, status: DriverStatus) => void;
  manualEar?: number;
  setManualEar?: (v: number) => void;
  manualMar?: number;
  setManualMar?: (v: number) => void;
  manualYaw?: number;
  setManualYaw?: (v: number) => void;
}

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) {
      resolve();
      return;
    }
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = (err) => reject(err);
    document.body.appendChild(script);
  });
}

const getDistance2D = (p1: any, p2: any) => {
  if (!p1 || !p2) return 0;
  return Math.sqrt((p1.x - p2.x) ** 2 + (p1.y - p2.y) ** 2);
};

export default function SimulationViewport({
  status,
  ear,
  mar,
  yaw,
  thresholds,
  onStatusChange,
  isLiveScanning,
  onModeChange,
  onLiveMetricsUpdate,
  manualEar = 0.31,
  setManualEar,
  manualMar = 0.12,
  setManualMar,
  manualYaw = 0,
  setManualYaw,
}: SimulationViewportProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const cameraRef = useRef<any>(null);
  const faceMeshRef = useRef<any>(null);
  const drowsyFrameCount = useRef<number>(0);

  const [isModelLoading, setIsModelLoading] = useState<boolean>(false);
  const [modelError, setModelError] = useState<string | null>(null);

  // Synchronize dynamic parameters to avoid stale closure issues in MediaPipe callback
  const thresholdsRef = useRef(thresholds);
  const onLiveMetricsUpdateRef = useRef(onLiveMetricsUpdate);
  const isLiveScanningRef = useRef(isLiveScanning);

  useEffect(() => {
    thresholdsRef.current = thresholds;
  }, [thresholds]);

  useEffect(() => {
    onLiveMetricsUpdateRef.current = onLiveMetricsUpdate;
  }, [onLiveMetricsUpdate]);

  useEffect(() => {
    isLiveScanningRef.current = isLiveScanning;
  }, [isLiveScanning]);

  // Helper paths for Face Mesh Wireframe
  const drawPath = (ctx: CanvasRenderingContext2D, indices: number[], landmarks: any[], closePath: boolean = false) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    ctx.beginPath();
    indices.forEach((idx, i) => {
      const pt = landmarks[idx];
      if (!pt) return;
      const x = pt.x * canvas.width;
      const y = pt.y * canvas.height;
      if (i === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    });
    if (closePath) {
      ctx.closePath();
    }
    ctx.stroke();
  };

  const drawPoints = (ctx: CanvasRenderingContext2D, indices: number[], landmarks: any[]) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    indices.forEach((idx) => {
      const pt = landmarks[idx];
      if (!pt) return;
      ctx.beginPath();
      ctx.arc(pt.x * canvas.width, pt.y * canvas.height, 1.5, 0, Math.PI * 2);
      ctx.fill();
    });
  };

  const stopCamera = () => {
    if (cameraRef.current) {
      try {
        cameraRef.current.stop();
      } catch (_) {}
      cameraRef.current = null;
    }
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      const tracks = stream.getTracks();
      tracks.forEach((track) => track.stop());
      videoRef.current.srcObject = null;
    }
  };

  // MediaPipe Face Mesh results processor
  const onResults = (results: any) => {
    const canvas = canvasRef.current;
    if (!canvas || !isLiveScanningRef.current) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Clear canvas
    ctx.fillStyle = "#020617";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const activeColor = "#6366f1"; // indigo-500
    const alertColor = "#f43f5e";  // rose-500
    const warnColor = "#f59e0b";   // amber-500
    let mainColor = activeColor;

    if (results.multiFaceLandmarks && results.multiFaceLandmarks.length > 0) {
      const landmarks = results.multiFaceLandmarks[0];

      // Compute EAR (Eye Aspect Ratio)
      const leftEAR = (getDistance2D(landmarks[160], landmarks[144]) + getDistance2D(landmarks[159], landmarks[145])) / (2.0 * getDistance2D(landmarks[33], landmarks[133]));
      const rightEAR = (getDistance2D(landmarks[385], landmarks[373]) + getDistance2D(landmarks[386], landmarks[374])) / (2.0 * getDistance2D(landmarks[362], landmarks[263]));
      const liveEar = (leftEAR + rightEAR) / 2.0;

      // Compute MAR (Mouth Aspect Ratio)
      const liveMar = getDistance2D(landmarks[13], landmarks[14]) / getDistance2D(landmarks[78], landmarks[308]);

      // Compute Yaw
      const distLeft = Math.abs(landmarks[4].x - landmarks[234].x);
      const distRight = Math.abs(landmarks[4].x - landmarks[454].x);
      const ratio = (distLeft - distRight) / (distLeft + distRight);
      const liveYaw = ratio * 75;

      // Determine Status from live biometric calculations
      let liveStatus: DriverStatus = "alert";
      const currentThresholds = thresholdsRef.current;

      if (liveEar < currentThresholds.eyeArThresh) {
        drowsyFrameCount.current += 1;
        if (drowsyFrameCount.current >= currentThresholds.eyeArConsecFrames) {
          liveStatus = "drowsy";
        }
      } else {
        drowsyFrameCount.current = 0;
        if (liveMar > currentThresholds.mouthArThresh) {
          liveStatus = "yawning";
        } else if (Math.abs(liveYaw) > currentThresholds.distractionYawThresh) {
          liveStatus = "distracted";
        }
      }

      mainColor = liveStatus === "alert" ? activeColor : liveStatus === "distracted" ? warnColor : alertColor;

      // Dispatch results back to App.tsx
      onLiveMetricsUpdateRef.current(liveEar, liveMar, liveYaw, liveStatus);

      // Draw the video frame onto the canvas as a semi-transparent, night-vision camera feed
      ctx.globalAlpha = 0.22;
      // Mirror the video drawing so it behaves naturally
      ctx.save();
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(results.image, 0, 0, canvas.width, canvas.height);
      ctx.restore();
      ctx.globalAlpha = 1.0;

      // Dark cyber overlay
      ctx.fillStyle = "rgba(2, 6, 23, 0.45)";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Subtle radar grid
      ctx.strokeStyle = "rgba(99, 102, 241, 0.05)";
      ctx.lineWidth = 1;
      for (let i = 0; i < canvas.width; i += 40) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, canvas.height); ctx.stroke();
      }
      for (let j = 0; j < canvas.height; j += 40) {
        ctx.beginPath(); ctx.moveTo(0, j); ctx.lineTo(canvas.width, j); ctx.stroke();
      }

      // Drawing the 3D-effect target circles
      ctx.strokeStyle = mainColor + "1a";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(canvas.width / 2, canvas.height / 2, 100, 0, Math.PI * 2);
      ctx.stroke();

      // DRAW THE COMPRESSED GLOWING WIREFRAME FACE
      ctx.lineWidth = 1.5;

      // 1. Face contour (jawline)
      ctx.strokeStyle = mainColor + "aa";
      const faceContour = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109];
      drawPath(ctx, faceContour, landmarks, true);

      // 2. Left eye
      ctx.strokeStyle = mainColor;
      ctx.fillStyle = mainColor + "1c";
      const leftEye = [33, 160, 159, 158, 133, 153, 145, 144];
      drawPath(ctx, leftEye, landmarks, true);
      ctx.fill();

      // 3. Right eye
      const rightEye = [362, 385, 386, 387, 263, 373, 374, 375];
      drawPath(ctx, rightEye, landmarks, true);
      ctx.fill();

      // Pupil Dots
      ctx.fillStyle = mainColor;
      ctx.beginPath();
      ctx.arc(landmarks[159].x * canvas.width, landmarks[145].y * canvas.height, 2, 0, Math.PI * 2);
      ctx.arc(landmarks[386].x * canvas.width, landmarks[374].y * canvas.height, 2, 0, Math.PI * 2);
      ctx.fill();

      // 4. Eyebrows
      ctx.strokeStyle = mainColor + "b3";
      const leftBrow = [70, 63, 105, 66, 107];
      const rightBrow = [300, 293, 334, 296, 336];
      drawPath(ctx, leftBrow, landmarks, false);
      drawPath(ctx, rightBrow, landmarks, false);

      // 5. Nose bridge & tip
      ctx.strokeStyle = mainColor;
      const noseLine = [168, 6, 197, 195, 5, 4];
      drawPath(ctx, noseLine, landmarks, false);

      // 6. Lips
      ctx.strokeStyle = liveStatus === "yawning" ? alertColor : mainColor;
      ctx.fillStyle = liveStatus === "yawning" ? "rgba(244, 63, 94, 0.22)" : mainColor + "12";
      const lips = [78, 95, 88, 178, 87, 14, 317, 402, 318, 324, 308, 415, 310, 311, 312, 13, 82, 81, 80, 191];
      drawPath(ctx, lips, landmarks, true);
      ctx.fill();

      // 7. Render CV dots on key landmarks
      ctx.fillStyle = mainColor;
      const keyPoints = [33, 133, 159, 145, 362, 263, 386, 374, 13, 14, 78, 308, 4, 234, 454, 10, 152];
      drawPoints(ctx, keyPoints, landmarks);

      // Scanning Laser Beam Animation if alert triggers
      if (liveStatus !== "alert") {
        ctx.strokeStyle = liveStatus === "distracted" ? "rgba(245, 158, 11, 0.35)" : "rgba(244, 63, 94, 0.4)";
        ctx.lineWidth = 1.5;
        const scanLineY = (canvas.height / 2) + Math.sin(Date.now() / 150) * 80;
        ctx.beginPath();
        ctx.moveTo(15, scanLineY);
        ctx.lineTo(canvas.width - 15, scanLineY);
        ctx.stroke();
      }

      // Drawing corner crosshairs for aesthetic radar scan
      const drawCrosshair = (x: number, y: number) => {
        ctx.strokeStyle = "rgba(99, 102, 241, 0.2)";
        ctx.beginPath();
        ctx.moveTo(x - 8, y); ctx.lineTo(x + 8, y);
        ctx.moveTo(x, y - 8); ctx.lineTo(x, y + 8);
        ctx.stroke();
      };
      drawCrosshair(30, 30);
      drawCrosshair(canvas.width - 30, 30);
      drawCrosshair(30, canvas.height - 30);
      drawCrosshair(canvas.width - 30, canvas.height - 30);

      // HUD Overlay metrics text
      ctx.fillStyle = "rgba(99, 102, 241, 0.85)";
      ctx.font = "10px monospace";
      ctx.fillText("FACIAL SCAN ACTIVE (WEBCAM)", 15, 25);
      ctx.fillText(`EAR: ${liveEar.toFixed(3)}  MAR: ${liveMar.toFixed(3)}  YAW: ${liveYaw.toFixed(1)}°`, 15, 40);

      ctx.fillStyle = liveStatus === "alert" ? "#6366f1" : liveStatus === "distracted" ? "#f59e0b" : "#f43f5e";
      ctx.font = "bold 11px monospace";
      ctx.fillText(`STATUS: ${liveStatus.toUpperCase()}`, 15, 55);

    } else {
      // No face found in results
      ctx.fillStyle = "rgba(2, 6, 23, 0.9)";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.fillStyle = Math.floor(Date.now() / 400) % 2 === 0 ? "#f59e0b" : "rgba(245, 158, 11, 0.4)";
      ctx.font = "bold 12px monospace";
      ctx.textAlign = "center";
      ctx.fillText("SCANNING FOR FACE...", canvas.width / 2, canvas.height / 2);
      ctx.textAlign = "left";

      ctx.fillStyle = "rgba(148, 163, 184, 0.5)";
      ctx.font = "9px monospace";
      ctx.fillText("Position your face in front of the lens.", 15, 25);
    }
  };

  // Manage Camera startup and teardown
  useEffect(() => {
    if (isLiveScanning) {
      let active = true;
      const startScanning = async () => {
        setIsModelLoading(true);
        setModelError(null);
        try {
          // Dynamic import of scripts via CDN
          await loadScript("https://cdn.jsdelivr.net/npm/@mediapipe/camera_utils/camera_utils.js");
          await loadScript("https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/face_mesh.js");

          if (!active) return;

          const FaceMesh = (window as any).FaceMesh;
          const Camera = (window as any).Camera;

          if (!FaceMesh || !Camera) {
            throw new Error("MediaPipe components did not bind correctly in environment.");
          }

          const faceMesh = new FaceMesh({
            locateFile: (file: string) => `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/${file}`,
          });

          faceMesh.setOptions({
            maxNumFaces: 1,
            refineLandmarks: true,
            minDetectionConfidence: 0.5,
            minTrackingConfidence: 0.5,
          });

          faceMesh.onResults(onResults);

          const video = videoRef.current;
          if (!video) throw new Error("Webcam video container reference is undefined.");

          const stream = await navigator.mediaDevices.getUserMedia({
            video: { width: 400, height: 280, facingMode: "user" },
            audio: false,
          });

          if (!active) {
            stream.getTracks().forEach((t) => t.stop());
            return;
          }

          video.srcObject = stream;
          video.play();

          const camera = new Camera(video, {
            onFrame: async () => {
              if (active && videoRef.current && isLiveScanningRef.current) {
                await faceMesh.send({ image: videoRef.current });
              }
            },
            width: 400,
            height: 280,
          });

          await camera.start();

          if (!active) {
            camera.stop();
            stream.getTracks().forEach((t) => t.stop());
            return;
          }

          cameraRef.current = camera;
          faceMeshRef.current = faceMesh;
          setIsModelLoading(false);

        } catch (err: any) {
          console.error("Camera scan failed to initialize:", err);
          if (active) {
            setModelError(err.name === "NotAllowedError" || err.message?.includes("Permission")
              ? "Camera permission denied. Access the browser privacy settings to enable the webcam."
              : err.message || "Failed to initialize MediaPipe or start camera. Verify webcam connection.");
            setIsModelLoading(false);
            onModeChange(false);
          }
        }
      };

      startScanning();

      return () => {
        active = false;
        stopCamera();
      };
    } else {
      stopCamera();
    }
  }, [isLiveScanning]);

  // Simulated draw loop when live scanning is inactive
  useEffect(() => {
    if (isLiveScanning) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Clear with dark terminal slate-950 background
    ctx.fillStyle = "#020617";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Grid lines
    ctx.strokeStyle = "rgba(99, 102, 241, 0.04)";
    ctx.lineWidth = 1;
    for (let i = 0; i < canvas.width; i += 40) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, canvas.height); ctx.stroke();
    }
    for (let j = 0; j < canvas.height; j += 40) {
      ctx.beginPath(); ctx.moveTo(0, j); ctx.lineTo(canvas.width, j); ctx.stroke();
    }

    // Concentric grid circles
    ctx.beginPath();
    ctx.arc(canvas.width / 2, canvas.height / 2, 100, 0, Math.PI * 2);
    ctx.arc(canvas.width / 2, canvas.height / 2, 180, 0, Math.PI * 2);
    ctx.stroke();

    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;
    const yawOffset = (yaw / 45) * 45;

    const activeColor = "#6366f1"; // indigo-500
    const alertColor = "#f43f5e";  // rose-500
    const warnColor = "#f59e0b";   // amber-500
    
    const activeStatus = status === "manual" ? (
      ear < thresholds.eyeArThresh
        ? "drowsy"
        : mar > thresholds.mouthArThresh
        ? "yawning"
        : Math.abs(yaw) > thresholds.distractionYawThresh
        ? "distracted"
        : "alert"
    ) : status;

    const mainColor = activeStatus === "alert" ? activeColor : activeStatus === "distracted" ? warnColor : alertColor;

    // Outer circular target bracket
    ctx.strokeStyle = mainColor + "33";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(centerX, centerY, 130, -0.2 * Math.PI, 0.2 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(centerX, centerY, 130, 0.8 * Math.PI, 1.2 * Math.PI);
    ctx.stroke();

    const drawCrosshair = (x: number, y: number) => {
      ctx.strokeStyle = "rgba(99, 102, 241, 0.25)";
      ctx.beginPath();
      ctx.moveTo(x - 10, y); ctx.lineTo(x + 10, y);
      ctx.moveTo(x, y - 10); ctx.lineTo(x, y + 10);
      ctx.stroke();
    };
    drawCrosshair(30, 30);
    drawCrosshair(canvas.width - 30, 30);
    drawCrosshair(30, canvas.height - 30);
    drawCrosshair(canvas.width - 30, canvas.height - 30);

    const faceX = centerX + yawOffset;
    const faceY = centerY;

    // 1. Face contour
    ctx.strokeStyle = mainColor + "aa";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(faceX - 60, faceY - 30);
    ctx.quadraticCurveTo(faceX - 55, faceY + 50, faceX, faceY + 60);
    ctx.quadraticCurveTo(faceX + 55, faceY + 50, faceX + 60, faceY - 30);
    ctx.stroke();

    // 2. Eyes
    const eyeH = 15 * ear;
    const eyeW = 20;

    // Left Eye
    ctx.fillStyle = mainColor + "33";
    ctx.beginPath();
    ctx.ellipse(faceX - 25, faceY - 10, eyeW / 2, eyeH / 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = mainColor;
    ctx.stroke();

    if (ear > thresholds.eyeArThresh) {
      ctx.fillStyle = mainColor;
      ctx.beginPath();
      ctx.arc(faceX - 25 - (yawOffset * 0.15), faceY - 10, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Right Eye
    ctx.fillStyle = mainColor + "33";
    ctx.beginPath();
    ctx.ellipse(faceX + 25, faceY - 10, eyeW / 2, eyeH / 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = mainColor;
    ctx.stroke();

    if (ear > thresholds.eyeArThresh) {
      ctx.fillStyle = mainColor;
      ctx.beginPath();
      ctx.arc(faceX + 25 - (yawOffset * 0.15), faceY - 10, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Eyebrows
    ctx.strokeStyle = mainColor;
    ctx.lineWidth = 2.5;
    const browOffset = activeStatus === "yawning" ? -4 : 0;
    ctx.beginPath();
    ctx.moveTo(faceX - 35, faceY - 20 + browOffset);
    ctx.quadraticCurveTo(faceX - 25, faceY - 24 + browOffset, faceX - 15, faceY - 18 + browOffset);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(faceX + 15, faceY - 18 + browOffset);
    ctx.quadraticCurveTo(faceX + 25, faceY - 24 + browOffset, faceX + 35, faceY - 20 + browOffset);
    ctx.stroke();

    // 4. Nose bridge and tip
    ctx.strokeStyle = mainColor;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(faceX, faceY - 12);
    ctx.lineTo(faceX, faceY + 12);
    ctx.lineTo(faceX - 5, faceY + 12);
    ctx.stroke();

    // 5. Mouth
    const mouthW = 28 + (activeStatus === "yawning" ? 10 : 0);
    const mouthH = 30 * mar;

    ctx.fillStyle = activeStatus === "yawning" ? "rgba(244, 63, 94, 0.2)" : mainColor + "22";
    ctx.beginPath();
    ctx.ellipse(faceX, faceY + 28, mouthW / 2, mouthH / 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = activeStatus === "yawning" ? alertColor : mainColor;
    ctx.lineWidth = 2;
    ctx.stroke();

    // 6. Points
    ctx.fillStyle = mainColor;
    const points = [
      [faceX - 35, faceY - 10], [faceX - 25, faceY - 10 - eyeH / 2], [faceX - 15, faceY - 10], [faceX - 25, faceY - 10 + eyeH / 2],
      [faceX + 15, faceY - 10], [faceX + 25, faceY - 10 - eyeH / 2], [faceX + 35, faceY - 10], [faceX + 25, faceY - 10 + eyeH / 2],
      [faceX - mouthW / 2, faceY + 28], [faceX, faceY + 28 - mouthH / 2], [faceX + mouthW / 2, faceY + 28], [faceX, faceY + 28 + mouthH / 2],
      [faceX, faceY - 12], [faceX, faceY + 12],
      [faceX - 60, faceY - 30], [faceX - 45, faceY + 20], [faceX, faceY + 60], [faceX + 45, faceY + 20], [faceX + 60, faceY - 30]
    ];

    points.forEach(([px, py]) => {
      ctx.beginPath();
      ctx.arc(px, py, 2.5, 0, Math.PI * 2);
      ctx.fill();
    });

    // 7. HUD text
    ctx.fillStyle = "rgba(99, 102, 241, 0.7)";
    ctx.font = "10px monospace";
    ctx.fillText("FACIAL SCAN ACTIVE", 15, 30);
    ctx.fillText(`FPS: 30.2 (SIMULATED)`, 15, 45);

    ctx.fillStyle = activeStatus === "alert" ? "#6366f1" : activeStatus === "distracted" ? "#f59e0b" : "#f43f5e";
    ctx.font = "bold 11px monospace";
    ctx.fillText(`STATUS: ${activeStatus.toUpperCase()}${status === "manual" ? " (MANUAL)" : ""}`, 15, 60);

    // Laser scanning animation
    if (activeStatus !== "alert") {
      ctx.strokeStyle = activeStatus === "distracted" ? "rgba(245, 158, 11, 0.2)" : "rgba(244, 63, 94, 0.25)";
      ctx.lineWidth = 1.5;
      const scanLineY = centerY + Math.sin(Date.now() / 200) * 80;
      ctx.beginPath();
      ctx.moveTo(centerX - 120, scanLineY);
      ctx.lineTo(centerX + 120, scanLineY);
      ctx.stroke();
    }

  }, [status, ear, mar, yaw, thresholds, isLiveScanning]);

  return (
    <div id="sim-viewport-container" className="bg-slate-900 border border-slate-800/80 rounded-2xl p-5 md:p-6 flex flex-col justify-between relative shadow-xl">
      {/* Hidden webcam stream */}
      <video
        ref={videoRef}
        style={{ display: "none" }}
        playsInline
        muted
      />

      {/* HUD Scanner Scanlines overlay */}
      <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-transparent via-transparent to-black/40"></div>
      
      {/* Top Controls & Indicators */}
      <div className="flex justify-between items-center mb-4 z-10">
        <div className="flex items-center gap-2">
          <span className="relative flex h-2.5 w-2.5">
            <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${status === "alert" ? "bg-indigo-400" : status === "distracted" ? "bg-amber-400" : "bg-rose-400"}`}></span>
            <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${status === "alert" ? "bg-indigo-500" : status === "distracted" ? "bg-amber-500" : "bg-rose-500"}`}></span>
          </span>
          <h3 className="text-slate-200 font-display text-xs tracking-wider font-bold uppercase">LIVE TELEMETRY VIEWPORT</h3>
        </div>
        
        {/* Toggle Mode Button */}
        <div className="flex bg-slate-950 p-1 rounded-xl border border-slate-800/80 shadow-inner">
          <button
            onClick={() => onModeChange(false)}
            className={`px-3 py-1 text-[10px] font-mono rounded-lg transition-all duration-200 ${
              !isLiveScanning
                ? "bg-indigo-600 text-white font-bold shadow-md shadow-indigo-600/10"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            SIMULATE
          </button>
          <button
            onClick={() => onModeChange(true)}
            className={`px-3 py-1 text-[10px] font-mono rounded-lg transition-all duration-200 flex items-center gap-1.5 ${
              isLiveScanning
                ? "bg-indigo-600 text-white font-bold animate-pulse shadow-md shadow-indigo-600/10"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <Camera size={10} />
            LIVE WEBCAM
          </button>
        </div>
      </div>

      {/* Main Simulation Stage */}
      <div className="relative mx-auto border border-slate-800 bg-slate-950 rounded-xl overflow-hidden shadow-2xl flex items-center justify-center">
        <canvas
          id="hacker-telemetry-canvas"
          ref={canvasRef}
          width={400}
          height={280}
          className="block max-w-full"
        />

        {/* Loading Overlay */}
        {isModelLoading && (
          <div className="absolute inset-0 bg-slate-950/90 z-20 flex flex-col items-center justify-center gap-3 animate-fade-in">
            <Loader2 className="text-indigo-400 animate-spin" size={32} />
            <div className="text-xs font-mono text-indigo-300 uppercase tracking-wider animate-pulse">
              Initializing AI Mesh Core...
            </div>
            <div className="text-[10px] font-mono text-slate-500 text-center max-w-xs px-4 leading-normal">
              Downloading face models from CDN & opening webcam video frame
            </div>
          </div>
        )}

        {/* Error Overlay */}
        {modelError && (
          <div className="absolute inset-0 bg-slate-950/95 z-20 flex flex-col items-center justify-center p-5 text-center gap-2">
            <ShieldAlert className="text-rose-400 animate-bounce" size={32} />
            <div className="text-xs font-bold font-mono text-rose-300 uppercase tracking-wider">
              CAMERA SCANNING FAULT
            </div>
            <p className="text-[10px] font-mono text-slate-400 max-w-xs leading-normal">
              {modelError}
            </p>
            <button
              onClick={() => setModelError(null)}
              className="mt-2.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 active:scale-95 text-slate-300 rounded-lg border border-slate-800 text-[10px] font-mono uppercase tracking-wider transition duration-150"
            >
              Dismiss
            </button>
          </div>
        )}
        
        {/* Extreme Alerts Display on Viewport */}
        {status !== "alert" && (
          <div className="absolute top-4 right-4 bg-slate-900/95 border border-rose-500/30 px-3 py-1.5 rounded-xl animate-pulse z-10 flex items-center gap-2 shadow-lg backdrop-blur-sm">
            <ShieldAlert size={14} className="text-rose-400" />
            <span className="text-rose-400 font-mono text-xs font-bold uppercase tracking-wider">
              {status === "drowsy" && "Drowsiness Alert!"}
              {status === "yawning" && "Yawn Pattern Detected"}
              {status === "distracted" && "Driver Distracted"}
              {status === "manual" && (
                ear < thresholds.eyeArThresh ? "Drowsiness Alert!" :
                mar > thresholds.mouthArThresh ? "Yawn Pattern Detected" :
                Math.abs(yaw) > thresholds.distractionYawThresh ? "Driver Distracted" :
                "Manual Override"
              )}
            </span>
          </div>
        )}
      </div>

      {/* Interactive Behavioral Controls */}
      <div className="mt-5 space-y-3.5 z-10">
        <div className="text-[11px] font-mono text-slate-400 mb-1.5 uppercase tracking-wider flex items-center justify-between">
          <span>{isLiveScanning ? "Live Biometrics Active (Controls Overridden)" : "Select Driver State to Simulate Indicators:"}</span>
          {isLiveScanning && (
            <span className="text-emerald-400 font-bold flex items-center gap-1 text-[10px]">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-ping" />
              WEBCAM FEED
            </span>
          )}
        </div>
        
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          <button
            id="sim-btn-alert"
            disabled={isLiveScanning}
            onClick={() => onStatusChange("alert")}
            className={`font-mono text-[11px] py-2 px-1.5 rounded-xl transition-all duration-200 border flex items-center justify-center gap-1.5 font-bold ${
              isLiveScanning
                ? "bg-slate-950/40 border-slate-900 text-slate-700 cursor-not-allowed"
                : status === "alert"
                ? "bg-indigo-500/10 border-indigo-500/40 text-indigo-300 shadow-[0_0_12px_rgba(99,102,241,0.15)] cursor-pointer"
                : "bg-slate-950 border-slate-800/80 hover:border-slate-700 text-slate-400 hover:text-slate-200 cursor-pointer"
            }`}
          >
            <Zap size={12} />
            ALERT
          </button>
          
          <button
            id="sim-btn-drowsy"
            disabled={isLiveScanning}
            onClick={() => onStatusChange("drowsy")}
            className={`font-mono text-[11px] py-2 px-1.5 rounded-xl transition-all duration-200 border flex items-center justify-center gap-1.5 font-bold ${
              isLiveScanning
                ? "bg-slate-950/40 border-slate-900 text-slate-700 cursor-not-allowed"
                : status === "drowsy"
                ? "bg-rose-500/10 border-rose-500/40 text-rose-300 shadow-[0_0_12px_rgba(244,63,94,0.15)] cursor-pointer"
                : "bg-slate-950 border-slate-800/80 hover:border-slate-700 text-slate-400 hover:text-slate-200 cursor-pointer"
            }`}
          >
            <EyeOff size={12} />
            DROWSY
          </button>

          <button
            id="sim-btn-yawning"
            disabled={isLiveScanning}
            onClick={() => onStatusChange("yawning")}
            className={`font-mono text-[11px] py-2 px-1.5 rounded-xl transition-all duration-200 border flex items-center justify-center gap-1.5 font-bold ${
              isLiveScanning
                ? "bg-slate-950/40 border-slate-900 text-slate-700 cursor-not-allowed"
                : status === "yawning"
                ? "bg-rose-500/10 border-rose-500/40 text-rose-300 shadow-[0_0_12px_rgba(244,63,94,0.15)] cursor-pointer"
                : "bg-slate-950 border-slate-800/80 hover:border-slate-700 text-slate-400 hover:text-slate-200 cursor-pointer"
            }`}
          >
            <Activity size={12} />
            YAWNING
          </button>

          <button
            id="sim-btn-distracted"
            disabled={isLiveScanning}
            onClick={() => onStatusChange("distracted")}
            className={`font-mono text-[11px] py-2 px-1.5 rounded-xl transition-all duration-200 border flex items-center justify-center gap-1.5 font-bold ${
              isLiveScanning
                ? "bg-slate-950/40 border-slate-900 text-slate-700 cursor-not-allowed"
                : status === "distracted"
                ? "bg-amber-500/10 border-amber-500/40 text-amber-300 shadow-[0_0_12px_rgba(245,158,11,0.15)] cursor-pointer"
                : "bg-slate-950 border-slate-800/80 hover:border-slate-700 text-slate-400 hover:text-slate-200 cursor-pointer"
            }`}
          >
            <Compass size={12} />
            DISTRACTED
          </button>

          <button
            id="sim-btn-manual"
            disabled={isLiveScanning}
            onClick={() => onStatusChange("manual")}
            className={`font-mono text-[11px] py-2 px-1.5 rounded-xl transition-all duration-200 border flex items-center justify-center gap-1.5 font-bold ${
              isLiveScanning
                ? "bg-slate-950/40 border-slate-900 text-slate-700 cursor-not-allowed"
                : status === "manual"
                ? "bg-indigo-500/10 border-indigo-500/40 text-indigo-300 shadow-[0_0_12px_rgba(99,102,241,0.15)] cursor-pointer"
                : "bg-slate-950 border-slate-800/80 hover:border-slate-700 text-slate-400 hover:text-slate-200 cursor-pointer"
            }`}
          >
            <Sliders size={12} className="text-indigo-400" />
            MANUAL
          </button>
        </div>

        {/* Manual Interactive Sliders Panel */}
        {status === "manual" && !isLiveScanning && (
          <div className="p-4 bg-slate-950 border border-slate-800/80 rounded-xl space-y-4 animate-fade-in shadow-inner">
            <div className="text-[11px] font-mono text-indigo-300 font-bold uppercase tracking-wider flex items-center gap-2">
              <Sliders size={12} />
              Manual Simulator Controls (Direct Override)
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <div className="flex justify-between text-[10px] font-mono text-slate-400 mb-1">
                  <span>Simulated Eye (EAR)</span>
                  <span className={manualEar < thresholds.eyeArThresh ? "text-rose-400 font-bold" : "text-emerald-400 font-bold"}>
                    {manualEar.toFixed(2)}
                  </span>
                </div>
                <input
                  type="range"
                  min="0.05"
                  max="0.40"
                  step="0.01"
                  value={manualEar}
                  onChange={(e) => setManualEar && setManualEar(parseFloat(e.target.value))}
                  className="w-full h-1 bg-slate-800 rounded appearance-none cursor-pointer accent-indigo-500"
                />
                <div className="text-[9px] text-slate-500 mt-1">
                  {manualEar < thresholds.eyeArThresh ? "🔴 Eye Closed (Immediate Alarm!)" : "🟢 Eye Open"}
                </div>
              </div>

              <div>
                <div className="flex justify-between text-[10px] font-mono text-slate-400 mb-1">
                  <span>Simulated Mouth (MAR)</span>
                  <span className={manualMar > thresholds.mouthArThresh ? "text-rose-400 font-bold" : "text-emerald-400 font-bold"}>
                    {manualMar.toFixed(2)}
                  </span>
                </div>
                <input
                  type="range"
                  min="0.05"
                  max="0.90"
                  step="0.05"
                  value={manualMar}
                  onChange={(e) => setManualMar && setManualMar(parseFloat(e.target.value))}
                  className="w-full h-1 bg-slate-800 rounded appearance-none cursor-pointer accent-indigo-500"
                />
                <div className="text-[9px] text-slate-500 mt-1">
                  {manualMar > thresholds.mouthArThresh ? "🔴 Yawning (Immediate Alarm!)" : "🟢 Normal Mouth"}
                </div>
              </div>

              <div>
                <div className="flex justify-between text-[10px] font-mono text-slate-400 mb-1">
                  <span>Simulated Head Yaw</span>
                  <span className={Math.abs(manualYaw) > thresholds.distractionYawThresh ? "text-rose-400 font-bold" : "text-emerald-400 font-bold"}>
                    {manualYaw > 0 ? `+${manualYaw.toFixed(1)}°` : `${manualYaw.toFixed(1)}°`}
                  </span>
                </div>
                <input
                  type="range"
                  min="-45"
                  max="45"
                  step="1"
                  value={manualYaw}
                  onChange={(e) => setManualYaw && setManualYaw(parseFloat(e.target.value))}
                  className="w-full h-1 bg-slate-800 rounded appearance-none cursor-pointer accent-indigo-500"
                />
                <div className="text-[9px] text-slate-500 mt-1">
                  {Math.abs(manualYaw) > thresholds.distractionYawThresh ? "🔴 Turn Detected (Immediate Alarm!)" : "🟢 Looking Straight"}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Status explanation */}
        <div className="bg-slate-950/40 border border-slate-800/80 rounded-xl p-3.5 shadow-inner">
          <p className="text-[11px] font-mono text-slate-400 leading-normal">
            {isLiveScanning ? (
              <span className="flex items-start gap-2 text-indigo-300 font-semibold animate-pulse">
                <span className="inline-flex w-2.5 h-2.5 rounded-full bg-indigo-500 shrink-0 mt-0.5" />
                <span>MediaPipe AI is actively tracking 468 3D landmarks from your webcam. Look around, blink, or open your mouth to see live telemetry indicators update!</span>
              </span>
            ) : status === "alert" ? (
              <span className="flex items-start gap-2">
                <span className="inline-flex w-2.5 h-2.5 rounded-full bg-indigo-500 shrink-0 mt-0.5" />
                <span><strong>Normal Mode</strong>: Eyes fully open (EAR ~0.33), minimal mouth movement (MAR ~0.15), and head looking straight ahead (Yaw ~0°).</span>
              </span>
            ) : status === "drowsy" ? (
              <span className="flex items-start gap-2">
                <span className="inline-flex w-2.5 h-2.5 rounded-full bg-rose-500 shrink-0 mt-0.5" />
                <span><strong>Fatigue Warning</strong>: Eyes completely or partially closed (EAR drops below {thresholds.eyeArThresh}). If sustained, triggering an acoustic warning immediately.</span>
              </span>
            ) : status === "yawning" ? (
              <span className="flex items-start gap-2">
                <span className="inline-flex w-2.5 h-2.5 rounded-full bg-rose-500 shrink-0 mt-0.5" />
                <span><strong>Yawning Warning</strong>: Mouth open width surges (MAR triggers above {thresholds.mouthArThresh}). Tracked as a high fatigue indicator.</span>
              </span>
            ) : status === "manual" ? (
              <span className="flex items-start gap-2">
                <span className="inline-flex w-2.5 h-2.5 rounded-full bg-indigo-400 shrink-0 mt-0.5" />
                <span><strong>Manual Simulator</strong>: Use the custom sliders above to adjust eye closure, mouth opening, and head turn manually. Turn face slightly or close eyes to trigger real-time alarms!</span>
              </span>
            ) : (
              <span className="flex items-start gap-2">
                <span className="inline-flex w-2.5 h-2.5 rounded-full bg-amber-500 shrink-0 mt-0.5" />
                <span><strong>Distraction Alert</strong>: Head turns left/right (Yaw exceeding ±{thresholds.distractionYawThresh}°). Highly critical for driver awareness.</span>
              </span>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
