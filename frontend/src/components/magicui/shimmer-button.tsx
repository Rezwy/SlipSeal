"use client";

import React from "react";
import { cn } from "@/lib/utils";

export interface ShimmerButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  shimmerColor?: string;
  children: React.ReactNode;
}

export function ShimmerButton({
  className,
  shimmerColor = "rgba(255, 255, 255, 0.45)",
  children,
  ...props
}: ShimmerButtonProps) {
  return (
    <button
      className={cn(
        "group relative inline-flex h-11 items-center justify-center gap-2 overflow-hidden rounded-lg bg-gold px-6 text-sm font-semibold text-on-gold transition-colors hover:bg-gold-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold disabled:cursor-not-allowed disabled:opacity-60",
        className,
      )}
      {...props}
    >
      {/* Subtle diagonal shimmer pass */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -translate-x-full animate-[shimmer-sweep_3.2s_ease-in-out_infinite]"
        style={{
          background: `linear-gradient(110deg, transparent 20%, ${shimmerColor} 50%, transparent 80%)`,
        }}
      />
      <span className="relative z-10 inline-flex items-center gap-2">{children}</span>
    </button>
  );
}
