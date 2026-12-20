"use client";

import React from "react";
import { cn } from "@/lib/utils";

export interface ShimmerButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  shimmerColor?: string;
  background?: string;
  borderRadius?: string;
  children: React.ReactNode;
}

export function ShimmerButton({
  className,
  shimmerColor = "#10B981",
  background = "#09090B",
  borderRadius = "8px",
  style,
  children,
  ...props
}: ShimmerButtonProps) {
  return (
    <button
      style={{
        backgroundColor: background,
        borderRadius,
        ...style,
      }}
      className={cn(
        "group relative inline-flex h-11 cursor-pointer items-center justify-center gap-2 overflow-hidden border border-ink px-6 text-sm font-semibold text-white shadow-sm transition-all duration-150 hover:-translate-y-[0.5px] hover:bg-cta-hover active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-accent disabled:cursor-not-allowed disabled:opacity-60 sm:text-[15px]",
        className,
      )}
      {...props}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -translate-x-full animate-[shimmer-sweep_3.2s_ease-in-out_infinite] opacity-35 motion-reduce:hidden"
        style={{
          background: `linear-gradient(110deg, transparent 22%, ${shimmerColor} 50%, transparent 78%)`,
        }}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[1.5px] opacity-80"
        style={{
          background: `linear-gradient(90deg, transparent, ${shimmerColor}, transparent)`,
        }}
      />
      <span className="relative z-10 inline-flex items-center gap-2">{children}</span>
    </button>
  );
}
