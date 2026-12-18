"use client";

import React from "react";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

export interface InteractiveHoverButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  accent?: "ink" | "emerald";
  children: React.ReactNode;
}

/**
 * Magic UI InteractiveHoverButton adapted for SlipSeal's Solid White + Monochrome + Emerald system.
 */
export const InteractiveHoverButton = React.forwardRef<
  HTMLButtonElement,
  InteractiveHoverButtonProps
>(({ children, className, accent = "ink", type = "button", ...props }, ref) => {
  const fillClass = accent === "emerald" ? "bg-emerald-accent" : "bg-cta";
  const dotClass = accent === "emerald" ? "bg-emerald-accent" : "bg-emerald-beam";

  return (
    <button
      ref={ref}
      type={type}
      className={cn(
        "group relative inline-flex h-11 w-auto cursor-pointer items-center justify-center overflow-hidden rounded-lg border-[1.5px] border-ink bg-surface px-6 text-sm font-semibold text-ink shadow-2xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-accent disabled:pointer-events-none disabled:opacity-55 sm:text-[15px]",
        className,
      )}
      {...props}
    >
      <div className="relative z-10 flex items-center gap-2.5">
        <span
          aria-hidden="true"
          className={cn(
            "h-2.5 w-2.5 rounded-full animate-pulse transition-all duration-300 group-hover:scale-[100.8] group-hover:animate-none",
            dotClass,
          )}
        />
        <span className="inline-block transition-all duration-300 group-hover:translate-x-10 group-hover:opacity-0">
          {children}
        </span>
      </div>
      <div
        className={cn(
          "absolute inset-0 z-20 flex translate-x-10 items-center justify-center gap-2 text-white opacity-0 transition-all duration-300 group-hover:translate-x-0 group-hover:opacity-100",
          fillClass,
        )}
      >
        <span>{children}</span>
        <ArrowRight className="h-4 w-4" />
      </div>
    </button>
  );
});

InteractiveHoverButton.displayName = "InteractiveHoverButton";
