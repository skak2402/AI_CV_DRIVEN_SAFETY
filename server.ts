import express from "express";
import path from "path";
import dotenv from "dotenv";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

// Initialize Gemini
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    }
  }
});

// Server-side Gemini chat API
app.post("/api/chat", async (req, res) => {
  try {
    const { message, history } = req.body;
    if (!message) {
      return res.status(400).json({ error: "Message is required" });
    }

    const systemInstruction = `You are an expert AI Copilot and Embedded Hardware Tutor specializing in Computer Vision, Driver Safety Systems, OpenCV, Python, and microcontrollers (Raspberry Pi, Arduino, Jetson Nano).
Your job is to help users understand, configure, deploy, and troubleshoot their Vision-Based Driver Drowsiness and Distraction Detection system in Python.

Provide:
1. Highly detailed, clean Python solutions (OpenCV, dlib, MediaPipe).
2. Hardware setup guides (how to wire 5V piezo buzzers, LED indicators, or camera modules via GPIO pins).
3. Clear troubleshooting steps for common issues:
   - "shape_predictor_68_face_landmarks.dat" file not found or download issues.
   - CMake and C++ build tool errors when installing 'dlib' on Windows, macOS, or Linux.
   - Low FPS on Raspberry Pi (how to optimize resolution, skip frames, or use multithreading for the camera and alarms).
   - Poor lighting performance (using Infrared cameras or local threshold adaptation).
4. Direct, practical, jargon-free advice. Speak in a friendly, professional tone. Avoid any fluff. Use Markdown for formatting.`;

    const contents: any[] = [];
    
    // Add history
    if (history && Array.isArray(history)) {
      history.forEach((h: any) => {
        contents.push({
          role: h.role === "user" ? "user" : "model",
          parts: [{ text: h.content }]
        });
      });
    }
    
    // Add new message
    contents.push({
      role: "user",
      parts: [{ text: message }]
    });

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: contents,
      config: {
        systemInstruction: systemInstruction,
        temperature: 0.7,
      }
    });

    res.json({ reply: response.text });
  } catch (error: any) {
    console.error("Gemini API Error:", error);
    res.status(500).json({ error: error.message || "Failed to communicate with Gemini API" });
  }
});

// Vite middleware for development
async function start() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

start();
