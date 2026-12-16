"use client";

import React from "react";
import { cn } from "@/lib/utils";

export interface ShimmerButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  shimmerColor?: string;
  children: React.ReactNode;
}

export function ShimmerButton({
  className,
  shimmerColor = "rgba(255, 255, 255, 0.22)",
  children,
  ...props
}: ShimmerButtonProps) {
  return (
    <button
      className={cn(
        "group relative inline-flex h-11 items-center justify-center gap-2 overflow-hidden rounded-lg bg-cta px-6 text-sm font-semibold text-cta-text transition-colors hover:bg-cta-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-accent disabled:cursor-not-allowed disabled:opacity-60",
        className,
      )}
      {...props}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -translate-x-full animate-[shimmer-sweep_3.4s_ease-in-out_infinite]"
        style={{
          background: `linear-gradient(110deg, transparent 20%, ${shimmerColor} 50%, transparent 80%)`,
        }}
      />
      <span className="relative z-10 inline-flex items-center gap-2">{children}</span>
    </button>
  );
}
