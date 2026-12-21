"use client";

import { useEffect, useState } from "react";
import { useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

interface NumberTickerProps {
  value: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  /** Duration of scramble/roll reveal in ms (~300ms per spec). */
  durationMs?: number;
  className?: string;
}

const SCRAMBLE_DIGITS = "0123456789";

function formatNumber(val: number, decimals: number): string {
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(val);
}

/**
 * Animated cryptographic scramble -> numeric settle transition (~300ms)
 * for revealing decrypted financial values.
 */
export function NumberTicker({
  value,
  prefix = "",
  suffix = "",
  decimals = 2,
  durationMs = 200,
  className,
}: NumberTickerProps) {
  const reduced = useReducedMotion();
  const targetStr = formatNumber(value, decimals);
  const [display, setDisplay] = useState(targetStr);

  useEffect(() => {
    if (reduced) return;

    let frame = 0;
    const start = performance.now();

    const tick = (now: number) => {
      const elapsed = now - start;
      const progress = Math.min(1, elapsed / durationMs);

      if (progress >= 1) {
        setDisplay(targetStr);
        return;
      }

      // Brief numeric-only roll to prevent garbled hex width shifts.
      const revealedCount = Math.floor(targetStr.length * Math.max(0, (progress - 0.1) / 0.9));
      let next = "";
      for (let i = 0; i < targetStr.length; i++) {
        const ch = targetStr[i];
        if (ch === "," || ch === "." || i < revealedCount) {
          next += ch;
        } else {
          next += SCRAMBLE_DIGITS[(i * 7 + Math.floor(elapsed / 26)) % SCRAMBLE_DIGITS.length];
        }
      }
      setDisplay(next);
      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [durationMs, reduced, targetStr]);

  return (
    <span className={cn("inline-block font-mono tabular-nums", className)}>
      {prefix}
      {reduced ? targetStr : display}
      {suffix}
    </span>
  );
}
