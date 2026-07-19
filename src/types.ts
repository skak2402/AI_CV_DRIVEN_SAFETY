export type DriverStatus = "alert" | "drowsy" | "yawning" | "distracted" | "manual";

export interface DetectionThresholds {
  eyeArThresh: number;
  eyeArConsecFrames: number;
  mouthArThresh: number;
  distractionYawThresh: number;
}

export interface TelemetryDataPoint {
  time: string;
  ear: number;
  mar: number;
  yaw: number;
  status: string;
}

export interface LogEntry {
  id: string;
  timestamp: string;
  type: "info" | "warning" | "danger" | "success";
  message: string;
}

export interface PythonConfig {
  backend: "dlib" | "mediapipe";
  alarmType: "playsound" | "pygame" | "raspberry_gpio" | "simple_beep";
  captureResolution: "640x480" | "1280x720";
  skipFrames: boolean;
}
