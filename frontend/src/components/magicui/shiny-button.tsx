"use client";

import React from "react";
import { AnimatePresence, motion } from "motion/react";
import { Eye, EyeOff, Loader2, Lock } from "lucide-react";
import { cn } from "@/lib/utils";

export interface ShinyButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
  tone?: "monochrome" | "emerald";
  size?: "sm" | "md";
}

/**
 * Magic UI ShinyButton Light Mode variant — solid crisp surface with specular sweep.
 */
export const ShinyButton = React.forwardRef<HTMLButtonElement, ShinyButtonProps>(
  ({ children, className, tone = "monochrome", size = "md", type = "button", ...props }, ref) => {
    return (
      <button
        ref={ref}
        type={type}
        className={cn(
          "group relative inline-flex cursor-pointer items-center justify-center gap-1.5 overflow-hidden rounded-lg font-semibold transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-accent disabled:cursor-not-allowed disabled:opacity-60",
          size === "sm" ? "h-9 px-3.5 text-[13px]" : "h-10 px-4 text-sm",
          tone === "emerald"
            ? "border-[1.5px] border-[#047857] bg-emerald-accent text-white hover:bg-[#047857]"
            : "border-[1.5px] border-ink bg-surface text-ink hover:bg-muted-surface",
          className,
        )}
        {...props}
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
          style={{
            backgroundImage:
              tone === "emerald"
                ? "linear-gradient(120deg, transparent 30%, rgba(255,255,255,0.28) 50%, transparent 70%)"
                : "linear-gradient(120deg, transparent 30%, rgba(16,185,129,0.22) 50%, transparent 70%)",
            backgroundSize: "200% 100%",
            animation: "shiny-sweep 1.2s ease-out infinite",
          }}
        />
        <span className="relative z-10 inline-flex items-center gap-1.5">{children}</span>
      </button>
    );
  },
);
ShinyButton.displayName = "ShinyButton";

interface UnsealToggleButtonProps {
  isUnsealed: boolean;
  isBusy?: boolean;
  onClick: () => void;
  unsealLabel?: string;
  hideLabel?: string;
  busyLabel?: string;
  size?: "sm" | "md";
  className?: string;
}

/**
 * AnimatedSubscribeButton-inspired state toggle:
 * Sealed (crisp monochrome ShinyButton) -> Decrypting (Sky solid) -> Unsealed (Emerald solid -> Hide).
 */
export function UnsealToggleButton({
  isUnsealed,
  isBusy = false,
  onClick,
  unsealLabel = "Unseal",
  hideLabel = "Hide",
  busyLabel = "Decrypting…",
  size = "sm",
  className,
}: UnsealToggleButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={isBusy}
      className={cn(
        "group relative inline-flex cursor-pointer items-center justify-center overflow-hidden rounded-lg font-semibold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-accent disabled:cursor-not-allowed disabled:opacity-70",
        size === "sm" ? "h-9 px-3.5 text-[13px]" : "h-10 px-4 text-sm",
        isBusy
          ? "border-[1.5px] border-[#0369A1] bg-[#0284C7] text-white"
          : isUnsealed
            ? "border-[1.5px] border-[#047857] bg-emerald-accent text-white hover:bg-ink hover:border-ink"
            : "border-[1.5px] border-ink bg-surface text-ink hover:bg-ink hover:text-white",
        className,
      )}
    >
      <AnimatePresence mode="wait" initial={false}>
        {isBusy ? (
          <motion.span
            key="busy"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.14 }}
            className="inline-flex items-center gap-1.5"
          >
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            <span>{busyLabel}</span>
          </motion.span>
        ) : isUnsealed ? (
          <motion.span
            key="unsealed"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.14 }}
            className="inline-flex items-center gap-1.5"
          >
            <EyeOff className="h-3.5 w-3.5" />
            <span>{hideLabel}</span>
          </motion.span>
        ) : (
          <motion.span
            key="sealed"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.14 }}
            className="inline-flex items-center gap-1.5"
          >
            <Lock className="h-3.5 w-3.5" />
            <span>{unsealLabel}</span>
            <Eye className="h-3.5 w-3.5 opacity-70" />
          </motion.span>
        )}
      </AnimatePresence>
    </button>
  );
}
