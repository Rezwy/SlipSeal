"use client";

import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

type AtmosphereTone = "monochrome" | "emerald" | "sky";

interface CardAtmosphereProps {
  tone?: AtmosphereTone;
  className?: string;
}

const TONE_PALETTE: Record<
  AtmosphereTone,
  {
    orbA: string;
    orbB: string;
    orbC: string;
    ringBorder: string;
    dotColor: string;
  }
> = {
  monochrome: {
    orbA: "radial-gradient(circle at 30% 30%, rgba(16, 185, 129, 0.24), rgba(16, 185, 129, 0.04) 68%, transparent 100%)",
    orbB: "radial-gradient(circle at 60% 40%, rgba(9, 9, 11, 0.14), rgba(9, 9, 11, 0.02) 70%, transparent 100%)",
    orbC: "radial-gradient(circle at 50% 50%, rgba(5, 150, 105, 0.18), transparent 72%)",
    ringBorder: "rgba(9, 9, 11, 0.12)",
    dotColor: "rgba(9, 9, 11, 0.10)",
  },
  emerald: {
    orbA: "radial-gradient(circle at 30% 30%, rgba(16, 185, 129, 0.30), rgba(16, 185, 129, 0.06) 68%, transparent 100%)",
    orbB: "radial-gradient(circle at 60% 40%, rgba(52, 211, 153, 0.26), rgba(5, 150, 105, 0.04) 70%, transparent 100%)",
    orbC: "radial-gradient(circle at 50% 50%, rgba(5, 150, 105, 0.20), transparent 72%)",
    ringBorder: "rgba(16, 185, 129, 0.24)",
    dotColor: "rgba(5, 150, 105, 0.12)",
  },
  sky: {
    orbA: "radial-gradient(circle at 30% 30%, rgba(2, 132, 199, 0.26), rgba(56, 189, 248, 0.05) 68%, transparent 100%)",
    orbB: "radial-gradient(circle at 60% 40%, rgba(16, 185, 129, 0.20), rgba(2, 132, 199, 0.04) 70%, transparent 100%)",
    orbC: "radial-gradient(circle at 50% 50%, rgba(56, 189, 248, 0.22), transparent 72%)",
    ringBorder: "rgba(2, 132, 199, 0.22)",
    dotColor: "rgba(2, 132, 199, 0.12)",
  },
};

/**
 * Animated ambient background layer (floating bubbles, subtle shifting dot mesh,
 * and concentric pulse ring) designed for light-mode Bento / Workspace cards.
 */
export function CardAtmosphere({ tone = "monochrome", className }: CardAtmosphereProps) {
  const reduced = useReducedMotion();
  const colors = TONE_PALETTE[tone];

  return (
    <div
      aria-hidden="true"
      className={cn("pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]", className)}
    >
      {/* Subtle animated micro-dot backdrop */}
      <motion.div
        className="absolute -inset-6 opacity-75 transition-opacity duration-300 group-hover:opacity-100"
        style={{
          backgroundImage: `radial-gradient(${colors.dotColor} 1px, transparent 1px)`,
          backgroundSize: "16px 16px",
        }}
        animate={
          reduced
            ? undefined
            : {
                x: [0, 16, 0],
                y: [0, -16, 0],
              }
        }
        transition={{
          duration: 14,
          repeat: Infinity,
          ease: "linear",
        }}
      />

      {/* Concentric ripple ring in upper-right corner */}
      <motion.div
        className="absolute -right-10 -top-10 h-44 w-44 rounded-full border"
        style={{ borderColor: colors.ringBorder }}
        animate={
          reduced
            ? undefined
            : {
                scale: [0.85, 1.25, 0.85],
                opacity: [0.55, 0.18, 0.55],
              }
        }
        transition={{
          duration: 5.5,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      />
      <motion.div
        className="absolute -right-4 -top-4 h-28 w-28 rounded-full border"
        style={{ borderColor: colors.ringBorder }}
        animate={
          reduced
            ? undefined
            : {
                scale: [1.1, 0.82, 1.1],
                opacity: [0.35, 0.7, 0.35],
              }
        }
        transition={{
          duration: 5.5,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      />

      {/* Floating Bubble 1 (Top-right large orb) */}
      <motion.span
        className="absolute -right-8 -top-8 h-36 w-36 rounded-full blur-[2px] transition-transform duration-500 group-hover:scale-110"
        style={{
          background: colors.orbA,
          border: `1px solid ${colors.ringBorder}`,
        }}
        animate={
          reduced
            ? undefined
            : {
                x: [0, -14, 6, 0],
                y: [0, 14, -6, 0],
                scale: [1, 1.08, 0.96, 1],
              }
        }
        transition={{
          duration: 7.5,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      />

      {/* Floating Bubble 2 (Bottom-left buoyant orb) */}
      <motion.span
        className="absolute -bottom-10 -left-8 h-32 w-32 rounded-full blur-[1px] transition-transform duration-500 group-hover:scale-115"
        style={{
          background: colors.orbB,
          border: `1px solid ${colors.ringBorder}`,
        }}
        animate={
          reduced
            ? undefined
            : {
                x: [0, 18, -4, 0],
                y: [0, -16, 6, 0],
                scale: [1, 0.94, 1.1, 1],
              }
        }
        transition={{
          duration: 9,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      />

      {/* Floating Bubble 3 (Mid-card rising micro bubble) */}
      <motion.span
        className="absolute right-8 bottom-14 h-12 w-12 rounded-full"
        style={{
          background: colors.orbC,
          border: `1px solid ${colors.ringBorder}`,
        }}
        animate={
          reduced
            ? undefined
            : {
                x: [0, -12, 8, 0],
                y: [0, -24, -8, 0],
                opacity: [0.45, 0.9, 0.55, 0.45],
              }
        }
        transition={{
          duration: 6.2,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      />

      {/* Floating Bubble 4 (Small accent bubble near left-middle) */}
      <motion.span
        className="absolute left-6 top-24 h-7 w-7 rounded-full"
        style={{
          background: colors.orbA,
          border: `1px solid ${colors.ringBorder}`,
        }}
        animate={
          reduced
            ? undefined
            : {
                x: [0, 10, -4, 0],
                y: [0, -14, 4, 0],
                opacity: [0.35, 0.85, 0.4, 0.35],
              }
        }
        transition={{
          duration: 5.2,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      />
    </div>
  );
}
