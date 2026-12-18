"use client";

import { useEffect, useState } from "react";
import { useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

interface DecryptedTextProps {
  text: string;
  durationMs?: number;
  className?: string;
  triggerKey?: string | number;
}

const SCRAMBLE_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789#%*";

/**
 * Cryptographic scramble-to-plaintext reveal inspired by React Bits DecryptedText.
 * Runs once on mount (or when triggerKey changes) and respects prefers-reduced-motion.
 */
export function DecryptedText({
  text,
  durationMs = 600,
  className,
  triggerKey,
}: DecryptedTextProps) {
  const reduced = useReducedMotion();
  const [display, setDisplay] = useState(text);

  useEffect(() => {
    if (reduced) return;

    let frame = 0;
    const start = performance.now();

    const tick = (now: number) => {
      const elapsed = now - start;
      const progress = Math.min(1, elapsed / durationMs);

      if (progress >= 1) {
        setDisplay(text);
        return;
      }

      const settledCount = Math.floor(text.length * progress);
      let next = "";
      for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (ch === " " || i < settledCount) {
          next += ch;
        } else {
          const idx = (i * 11 + Math.floor(elapsed / 32)) % SCRAMBLE_CHARS.length;
          next += SCRAMBLE_CHARS[idx];
        }
      }
      setDisplay(next);
      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [durationMs, reduced, text, triggerKey]);

  return <span className={cn("inline-block", className)}>{reduced ? text : display}</span>;
}
