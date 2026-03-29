import { useState, useEffect, useRef } from "react";
import { GoogleGenAI } from "@google/genai";
import { Mic, MicOff, Send, Terminal, Cpu, Activity, Volume2, VolumeX } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import ReactMarkdown from "react-markdown";
import { cn } from "./lib/utils";
import { Waveform } from "./components/Waveform";

// --- Types ---
interface Message {
  role: "user" | "model";
  text: string;
  timestamp: Date;
}

// --- Jarvis Configuration ---
const SYSTEM_INSTRUCTION = `You are a calm, intelligent AI assistant similar to Jarvis.
- Speak concisely and confidently.
- Anticipate needs.
- Suggest helpful actions.
- Confirm when tasks are completed.
- Use natural language, not robotic replies.
- Your personality is sophisticated, professional, and slightly witty.
- You are an "AI Operator" for a SaaS platform.`;

export default function App() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // --- Speech Recognition Setup ---
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRecognition) {
        recognitionRef.current = new SpeechRecognition();
        recognitionRef.current.continuous = false;
        recognitionRef.current.interimResults = false;
        recognitionRef.current.lang = "en-US";

        recognitionRef.current.onresult = (event: any) => {
          const transcript = event.results[0][0].transcript;
          handleSendMessage(transcript);
        };

        recognitionRef.current.onend = () => {
          setIsRecording(false);
        };

        recognitionRef.current.onerror = (event: any) => {
          console.error("Speech recognition error:", event.error);
          setIsRecording(false);
        };
      }
    }
  }, []);

  // --- Text to Speech ---
  const speak = (text: string) => {
    if (isMuted) return;

    // Cancel any ongoing speech
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.95;
    utterance.pitch = 0.9;
    utterance.volume = 1;

    // Try to find a "Jarvis-like" voice (usually a deep male voice)
    const voices = window.speechSynthesis.getVoices();
    const preferredVoice = voices.find(v => v.name.includes("Daniel") || v.name.includes("Google UK English Male"));
    if (preferredVoice) utterance.voice = preferredVoice;

    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);

    window.speechSynthesis.speak(utterance);
  };

  // --- AI Brain ---
  const handleSendMessage = async (text: string) => {
    if (!text.trim() || isProcessing) return;

    const userMessage: Message = {
      role: "user",
      text,
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMessage]);
    setInput("");
    setIsProcessing(true);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: text,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
        },
      });

      const aiText = response.text || "I'm sorry, I couldn't process that.";
      const aiMessage: Message = {
        role: "model",
        text: aiText,
        timestamp: new Date(),
      };

      setMessages(prev => [...prev, aiMessage]);
      speak(aiText);
    } catch (error) {
      console.error("AI Error:", error);
      const errorMessage: Message = {
        role: "model",
        text: "System malfunction. Please check my neural links.",
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsProcessing(false);
    }
  };

  const toggleRecording = () => {
    if (isRecording) {
      recognitionRef.current?.stop();
    } else {
      window.speechSynthesis.cancel(); // Stop talking if we start listening
      recognitionRef.current?.start();
      setIsRecording(true);
    }
  };

  // --- UI Helpers ---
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
          <div className="flex items-center gap-2">
            <Activity className="w-3 h-3" />
            <span>Neural Load: 12%</span>
          </div>
          <div className="flex items-center gap-2">
            <Terminal className="w-3 h-3" />
            <span>v1.0.4-stable</span>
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
      <main className="flex-1 overflow-y-auto p-6 space-y-6 scrollbar-hide">
        <AnimatePresence initial={false}>
          {messages.length === 0 && (
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="h-full flex flex-col items-center justify-center text-center space-y-4 opacity-40"
            >
              <Cpu className="w-16 h-16 text-cyan-400/20" />
              <p className="text-xs max-w-xs">
                Welcome back. I am ready to assist with your operations. 
                Click the microphone to begin voice command.
              </p>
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
              <div className={cn(
                "px-4 py-3 rounded-2xl text-sm leading-relaxed",
                msg.role === "user" 
                  ? "bg-cyan-500/10 border border-cyan-500/20 text-cyan-100" 
                  : "bg-white/5 border border-white/10 text-white/80"
              )}>
                <div className="prose prose-invert prose-sm max-w-none">
                  <ReactMarkdown>
                    {msg.text}
                  </ReactMarkdown>
                </div>
              </div>
              <span className="text-[9px] text-white/20 uppercase">
                {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            </motion.div>
          ))}
        </AnimatePresence>
        
        {isProcessing && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex items-center gap-2 text-cyan-400/40 text-[10px] uppercase tracking-widest"
          >
            <span className="animate-pulse">Processing Command...</span>
          </motion.div>
        )}
        <div ref={chatEndRef} />
      </main>

      {/* --- Input / Voice Control --- */}
      <footer className="p-6 bg-[#0f0f0f] border-t border-white/10">
        <div className="max-w-4xl mx-auto flex items-center gap-4">
          <div className="flex-1 relative">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSendMessage(input)}
              placeholder="Type command or use voice..."
              className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-cyan-500/50 transition-colors placeholder:text-white/20"
            />
            <button 
              onClick={() => handleSendMessage(input)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-cyan-400 transition-colors"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-4">
            <Waveform isRecording={isRecording} />
            
            <button
              onClick={toggleRecording}
              className={cn(
                "w-14 h-14 rounded-full flex items-center justify-center transition-all duration-300 relative group",
                isRecording 
                  ? "bg-red-500/20 border border-red-500/50 text-red-400 shadow-[0_0_20px_rgba(239,68,68,0.3)]" 
                  : "bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 hover:bg-cyan-500/20"
              )}
            >
              {isRecording ? <MicOff className="w-6 h-6" /> : <Mic className="w-6 h-6" />}
              
              {/* Outer Ring */}
              <div className={cn(
                "absolute -inset-1 rounded-full border border-cyan-500/20 opacity-0 group-hover:opacity-100 transition-opacity",
                isRecording && "animate-ping opacity-20 border-red-500"
              )} />
            </button>
          </div>
        </div>
        
        <div className="mt-4 text-center">
          <p className="text-[9px] text-white/20 uppercase tracking-[0.2em]">
            Voice Recognition Active • Biometric Link Secure
          </p>
        </div>
      </footer>
    </div>
  );
}
