import { motion } from "motion/react";

export function Waveform({ isRecording }: { isRecording: boolean }) {
  const bars = [1, 2, 3, 4, 5, 6, 7, 8];

  return (
    <div className="flex items-center justify-center gap-1 h-8 w-24">
      {bars.map((i) => (
        <motion.div
          key={i}
          className="w-1 bg-cyan-400 rounded-full"
          animate={{
            height: isRecording ? [8, 24, 12, 32, 16, 8] : 4,
            opacity: isRecording ? [0.4, 1, 0.6] : 0.2,
          }}
          transition={{
            duration: 0.8,
            repeat: Infinity,
            delay: i * 0.1,
            ease: "easeInOut",
          }}
        />
      ))}
    </div>
  );
}
