import { useState, useEffect, useRef, useCallback } from "react";
import { GoogleGenAI } from "@google/genai";
import { Mic, MicOff, Send, Terminal, Cpu, Activity, Volume2, VolumeX, Calendar, Mail, Bell, ShieldCheck, Zap } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import ReactMarkdown from "react-markdown";
import { cn } from "./lib/utils";
import { Waveform } from "./components/Waveform";

// --- Types ---
type OrbState = "idle" | "listening" | "thinking" | "speaking";

interface Intent {
  type: "schedule" | "email" | "reminder" | "general";
  label: string;
  icon: React.ReactNode;
  color: string;
}

interface Message {
  role: "user" | "model";
  text: string;
  timestamp: Date;
  intent?: Intent;
}

// --- Jarvis Configuration ---
const SYSTEM_INSTRUCTION = `You are a calm, intelligent AI assistant similar to Jarvis.
- Speak concisely and confidently.
- Anticipate needs.
- Suggest helpful actions.
- Confirm when tasks are completed.
- Use natural language, not robotic replies.
- Your personality is sophisticated, professional, and slightly witty.
- You are an "AI Operator" for a SaaS platform.
- If you detect an intent like scheduling, emailing, or reminding, confirm the action clearly.`;

// --- Components ---

function Orb({ state }: { state: OrbState }) {
  const colors = {
    idle: "from-cyan-500/20 to-blue-500/20",
    listening: "from-red-500/40 to-orange-500/40",
    thinking: "from-purple-500/40 to-pink-500/40",
    speaking: "from-cyan-400 to-blue-400",
  };

  return (
    <div className="relative w-32 h-32 flex items-center justify-center">
      {/* Outer Glow */}
      <motion.div
        className={cn(
          "absolute inset-0 rounded-full bg-gradient-to-br blur-2xl opacity-20 transition-all duration-500",
          colors[state]
        )}
        animate={{
          scale: state === "listening" ? [1, 1.2, 1] : 1,
          opacity: state === "idle" ? 0.1 : 0.3,
        }}
        transition={{ repeat: Infinity, duration: 2 }}
      />
      
      {/* Core Orb */}
      <motion.div
        className={cn(
          "w-16 h-16 rounded-full bg-gradient-to-br border border-white/10 shadow-lg relative z-10 transition-all duration-500",
          colors[state]
        )}
        animate={{
          scale: state === "speaking" ? [1, 1.1, 1] : 1,
          rotate: state === "thinking" ? 360 : 0,
        }}
        transition={state === "thinking" ? { repeat: Infinity, duration: 3, ease: "linear" } : {}}
      >
        {/* Inner Pulse */}
        <AnimatePresence>
          {state !== "idle" && (
            <motion.div
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1.5, opacity: 0 }}
              exit={{ scale: 0, opacity: 0 }}
              transition={{ repeat: Infinity, duration: 1.5 }}
              className="absolute inset-0 rounded-full border border-cyan-400/30"
            />
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}

export default function App() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [orbState, setOrbState] = useState<OrbState>("idle");
  const orbStateRef = useRef<OrbState>("idle");
  const currentAudioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    orbStateRef.current = orbState;
  }, [orbState]);
  const [isMuted, setIsMuted] = useState(false);
  const [jarvisMode, setJarvisMode] = useState(true);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);

  // --- Performance: Prevent Memory Leaks ---
  useEffect(() => {
    const synth = window.speechSynthesis;
    return () => {
      synth.cancel();
      if (currentAudioRef.current) {
        currentAudioRef.current.pause();
        currentAudioRef.current = null;
      }
    };
  }, []);

  // --- Intent Detection ---
  const detectIntent = (text: string): Intent | undefined => {
    const lower = text.toLowerCase();
    if (lower.includes("schedule") || lower.includes("book") || lower.includes("meeting")) {
      return { type: "schedule", label: "Scheduling", icon: <Calendar className="w-3 h-3" />, color: "text-blue-400" };
    }
    if (lower.includes("email") || lower.includes("follow up") || lower.includes("send")) {
      return { type: "email", label: "Emailing", icon: <Mail className="w-3 h-3" />, color: "text-emerald-400" };
    }
    if (lower.includes("remind") || lower.includes("reminder") || lower.includes("alert")) {
      return { type: "reminder", label: "Reminder", icon: <Bell className="w-3 h-3" />, color: "text-amber-400" };
    }
    return undefined;
  };

  // --- Speech Recognition Setup ---
  useEffect(() => {
    if (typeof window !== "undefined") {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRecognition && !recognitionRef.current) {
        const recognition = new SpeechRecognition();
        recognition.continuous = false;
        recognition.interimResults = false;
        recognition.lang = "en-US";

        recognition.onstart = () => setOrbState("listening");
        
        recognition.onresult = (event: any) => {
          const transcript = event.results[0][0].transcript;
          processMessage(transcript);
        };

        recognition.onend = () => {
          if (orbStateRef.current === "listening") {
            setOrbState("idle");
          }
        };

        recognition.onerror = (event: any) => {
          console.error("Speech recognition error:", event.error);
          setOrbState("idle");
        };

        recognitionRef.current = recognition;
      }
    }
  }, []);

  // --- Text to Speech (ElevenLabs) ---
  const speak = useCallback(async (text: string) => {
    if (isMuted || !jarvisMode) return;

    // Stop any current audio
    if (currentAudioRef.current) {
      currentAudioRef.current.pause();
      currentAudioRef.current = null;
    }
    window.speechSynthesis.cancel();
    
    setOrbState("speaking");

    try {
      const response = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });

      if (!response.ok) throw new Error("ElevenLabs failed");

      const audioBlob = await response.blob();
      const audioUrl = URL.createObjectURL(audioBlob);
      const audio = new Audio(audioUrl);
      currentAudioRef.current = audio;
      
      audio.onended = () => {
        setOrbState("idle");
        URL.revokeObjectURL(audioUrl);
        currentAudioRef.current = null;
      };

      audio.onerror = () => {
        setOrbState("idle");
        URL.revokeObjectURL(audioUrl);
        currentAudioRef.current = null;
      };
      
      await audio.play();
    } catch (error) {
      console.error("ElevenLabs Error, falling back to browser TTS:", error);
      
      // Fallback to browser TTS
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 0.95;
      utterance.pitch = 0.9;
      
      // Try to find a good voice
      const voices = window.speechSynthesis.getVoices();
      const preferredVoice = voices.find(v => v.name.includes("Daniel") || v.name.includes("Google UK English Male"));
      if (preferredVoice) utterance.voice = preferredVoice;

      utterance.onend = () => setOrbState("idle");
      utterance.onerror = () => setOrbState("idle");
      
      window.speechSynthesis.speak(utterance);
    }
  }, [isMuted, jarvisMode]);

  // --- CORE PIPELINE: Process Message ---
  const processMessage = async (text: string) => {
    if (!text.trim() || orbState === "thinking") return;

    setOrbState("thinking");
    const intent = detectIntent(text);

    const userMessage: Message = {
      role: "user",
      text,
      timestamp: new Date(),
      intent,
    };

    setMessages(prev => [...prev, userMessage]);
    setInput("");

    try {
      // 🔌 Execute Mock Actions based on Intent
      if (intent) {
        await fetch(`/api/actions/${intent.type}`, { method: "POST" });
      }

      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: text,
        config: { systemInstruction: SYSTEM_INSTRUCTION },
      });

      const aiText = response.text || "I've processed your request.";
      const aiMessage: Message = {
        role: "model",
        text: aiText,
        timestamp: new Date(),
        intent,
      };

      setMessages(prev => [...prev, aiMessage]);
      speak(aiText);
    } catch (error) {
      console.error("AI Error:", error);
      setOrbState("idle");
    }
  };

  const toggleMic = () => {
    if (orbState === "listening") {
      recognitionRef.current?.stop();
    } else {
      window.speechSynthesis.cancel();
      recognitionRef.current?.start();
    }
  };

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-[#e0e0e0] font-mono flex flex-col overflow-hidden selection:bg-cyan-500/30">
      {/* --- Header / Status Bar --- */}
      <header className="border-b border-white/10 p-4 flex items-center justify-between bg-[#0f0f0f] z-10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center">
            <Cpu className="w-6 h-6 text-cyan-400" />
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-widest uppercase text-cyan-400">Jarvis AI</h1>
            <div className="flex items-center gap-2">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
              </span>
              <span className="text-[10px] text-white/40 uppercase tracking-tighter">System Online</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-6 text-[10px] uppercase tracking-widest text-white/40">
          <div className="flex items-center gap-4 border-r border-white/10 pr-6">
            <div className="flex items-center gap-2">
              <Zap className={cn("w-3 h-3 transition-colors", jarvisMode ? "text-yellow-400" : "text-white/20")} />
              <span className={jarvisMode ? "text-white/80" : "text-white/20"}>Jarvis Mode</span>
              <button 
                onClick={() => setJarvisMode(!jarvisMode)}
                className={cn(
                  "w-8 h-4 rounded-full relative transition-colors",
                  jarvisMode ? "bg-cyan-500" : "bg-white/10"
                )}
              >
                <div className={cn(
                  "absolute top-0.5 w-3 h-3 rounded-full bg-white transition-all",
                  jarvisMode ? "left-4.5" : "left-0.5"
                )} />
              </button>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <Activity className="w-3 h-3" />
            <span>Neural Load: 12%</span>
          </div>
          <button 
            onClick={() => setIsMuted(!isMuted)}
            className="hover:text-cyan-400 transition-colors"
          >
            {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* --- Main Chat Area --- */}
      <main className="flex-1 overflow-y-auto p-6 space-y-6 scrollbar-hide flex flex-col">
        <AnimatePresence initial={false}>
          {messages.length === 0 && (
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex-1 flex flex-col items-center justify-center text-center space-y-8"
            >
              <Orb state={orbState} />
              <div className="space-y-2">
                <h2 className="text-xl font-light tracking-widest text-white/80">Awaiting Command</h2>
                <p className="text-[10px] text-white/20 uppercase tracking-[0.3em]">Biometric Link Established</p>
              </div>
              
              <div className="grid grid-cols-3 gap-4 max-w-lg w-full">
                {[
                  { icon: <Calendar />, label: "Schedule Meeting" },
                  { icon: <Mail />, label: "Send Follow-up" },
                  { icon: <Bell />, label: "Set Reminder" }
                ].map((item, i) => (
                  <button 
                    key={i}
                    onClick={() => processMessage(item.label)}
                    className="p-4 rounded-xl bg-white/5 border border-white/10 hover:border-cyan-500/30 hover:bg-cyan-500/5 transition-all group"
                  >
                    <div className="text-white/20 group-hover:text-cyan-400 transition-colors mb-2 flex justify-center">
                      {item.icon}
                    </div>
                    <span className="text-[10px] uppercase tracking-widest text-white/40 group-hover:text-white/80">
                      {item.label}
                    </span>
                  </button>
                ))}
              </div>
            </motion.div>
          )}

          {messages.map((msg, idx) => (
            <motion.div
              key={idx}
              initial={{ opacity: 0, x: msg.role === "user" ? 20 : -20 }}
              animate={{ opacity: 1, x: 0 }}
              className={cn(
                "flex flex-col max-w-[80%] space-y-1",
                msg.role === "user" ? "ml-auto items-end" : "items-start"
              )}
            >
              {msg.intent && (
                <div className={cn("flex items-center gap-1 text-[9px] uppercase tracking-widest mb-1", msg.intent.color)}>
                  {msg.intent.icon}
                  <span>{msg.intent.label} Detected</span>
                </div>
              )}
              <div className={cn(
                "px-4 py-3 rounded-2xl text-sm leading-relaxed",
                msg.role === "user" 
                  ? "bg-cyan-500/10 border border-cyan-500/20 text-cyan-100" 
                  : "bg-white/5 border border-white/10 text-white/80"
              )}>
                <div className="prose prose-invert prose-sm max-w-none">
                  <ReactMarkdown>{msg.text}</ReactMarkdown>
                </div>
              </div>
              <span className="text-[9px] text-white/20 uppercase">
                {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            </motion.div>
          ))}
        </AnimatePresence>
        
        {orbState === "thinking" && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex items-center gap-2 text-cyan-400/40 text-[10px] uppercase tracking-widest"
          >
            <span className="animate-pulse">Analyzing Neural Patterns...</span>
          </motion.div>
        )}
        <div ref={chatEndRef} />
      </main>

      {/* --- Input / Voice Control --- */}
      <footer className="p-6 bg-[#0f0f0f] border-t border-white/10">
        <div className="max-w-4xl mx-auto flex items-center gap-4">
          {messages.length > 0 && (
            <div className="mr-4">
              <Orb state={orbState} />
            </div>
          )}
          
          <div className="flex-1 relative">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && processMessage(input)}
              placeholder="Type command or use voice..."
              className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-cyan-500/50 transition-colors placeholder:text-white/20"
            />
            <button 
              onClick={() => processMessage(input)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-cyan-400 transition-colors"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-4">
            <Waveform isRecording={orbState === "listening"} />
            
            <button
              onClick={toggleMic}
              className={cn(
                "w-14 h-14 rounded-full flex items-center justify-center transition-all duration-300 relative group",
                orbState === "listening" 
                  ? "bg-red-500/20 border border-red-500/50 text-red-400 shadow-[0_0_20px_rgba(239,68,68,0.3)]" 
                  : "bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 hover:bg-cyan-500/20"
              )}
            >
              {orbState === "listening" ? <MicOff className="w-6 h-6" /> : <Mic className="w-6 h-6" />}
              
              {/* Outer Ring */}
              <div className={cn(
                "absolute -inset-1 rounded-full border border-cyan-500/20 opacity-0 group-hover:opacity-100 transition-opacity",
                orbState === "listening" && "animate-ping opacity-20 border-red-500"
              )} />
            </button>
          </div>
        </div>
        
        <div className="mt-4 text-center">
          <p className="text-[9px] text-white/20 uppercase tracking-[0.2em]">
            Neural Link: {orbState.toUpperCase()} • {jarvisMode ? "JARVIS MODE ACTIVE" : "STANDARD MODE"}
          </p>
        </div>
      </footer>
    </div>
  );
}
