import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import axios from "axios";
import dotenv from "dotenv";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // --- Jarvis Action Webhooks (Mock) ---
  app.post("/api/actions/email", (req, res) => {
    console.log("Action: Sending Email");
    res.json({ success: true, message: "Email sent successfully." });
  });

  app.post("/api/actions/schedule", (req, res) => {
    console.log("Action: Scheduling Meeting");
    res.json({ success: true, message: "Meeting scheduled." });
  });

  app.post("/api/actions/reminder", (req, res) => {
    console.log("Action: Setting Reminder");
    res.json({ success: true, message: "Reminder set." });
  });

  // ElevenLabs TTS Proxy
  app.post("/api/tts", async (req, res) => {
    const { text } = req.body;
    const apiKey = process.env.ELEVENLABS_API_KEY;
    const voiceId = process.env.ELEVENLABS_VOICE_ID || "pNInz6obpgmqS2mw9IYn"; // Default Jarvis-like voice if none provided

    if (!apiKey) {
      return res.status(500).json({ error: "ElevenLabs API key not configured." });
    }

    try {
      const response = await axios({
        method: "post",
        url: `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`,
        data: {
          text,
          model_id: "eleven_monolingual_v1",
          voice_settings: {
            stability: 0.5,
            similarity_boost: 0.75,
          },
        },
        headers: {
          "Accept": "audio/mpeg",
          "xi-api-key": apiKey,
          "Content-Type": "application/json",
        },
        responseType: "arraybuffer",
      });

      res.set("Content-Type", "audio/mpeg");
      res.send(response.data);
    } catch (error: any) {
      console.error("ElevenLabs Error:", error.response?.data || error.message);
      res.status(500).json({ error: "Failed to generate speech." });
    }
  });

  // --- Vite Middleware ---
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
