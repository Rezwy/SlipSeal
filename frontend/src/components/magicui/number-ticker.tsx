"use client";

import { useEffect, useState } from "react";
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

const HEX_CHARS = "0123456789ABCDEF";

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
  durationMs = 320,
  className,
}: NumberTickerProps) {
  const targetStr = formatNumber(value, decimals);
  const [display, setDisplay] = useState(targetStr);

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    let frame = 0;
    const start = performance.now();

    const tick = (now: number) => {
      const elapsed = now - start;
      const progress = Math.min(1, elapsed / durationMs);

      if (progress >= 1) {
        setDisplay(targetStr);
        return;
      }

      // First 45%: brief hex scramble; final 55%: settle digits left-to-right
      const revealedCount = Math.floor(targetStr.length * Math.max(0, (progress - 0.15) / 0.85));
      let next = "";
      for (let i = 0; i < targetStr.length; i++) {
        const ch = targetStr[i];
        if (ch === "," || ch === "." || i < revealedCount) {
          next += ch;
        } else {
          next += HEX_CHARS[(i * 7 + Math.floor(elapsed / 28)) % HEX_CHARS.length];
        }
      }
      setDisplay(next);
      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [durationMs, targetStr]);

  return (
    <span className={cn("font-mono tabular-nums", className)}>
      {prefix}
      {display}
      {suffix}
    </span>
  );
}
