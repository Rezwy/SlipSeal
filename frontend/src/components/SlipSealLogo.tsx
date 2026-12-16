"use client";

import { useId } from "react";
import { cn } from "@/lib/utils";

interface SlipSealMarkProps {
  size?: number;
  className?: string;
}

/**
 * Precision vector monogram recreated from design-references/logo-02-monogram-seal.jpg:
 * interlocking circular "S" seal in Deep Zinc Black (#09090B) with an Emerald (#10B981)
 * diagonal seal segment.
 */
export function SlipSealMark({ size = 28, className }: SlipSealMarkProps) {
  const clipId = useId();

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      aria-hidden="true"
      className={cn("shrink-0", className)}
    >
      <defs>
        <clipPath id={clipId}>
          <circle cx="50" cy="50" r="46" />
        </clipPath>
      </defs>

      <g clipPath={`url(#${clipId})`}>
        <g transform="rotate(45 50 50)">
          {/* Upper-left S loop: top arc (264deg -> 162deg) + lower-left diagonal bar */}
          <path
            d="M 45.87 10.72 A 39.5 39.5 0 0 0 12.43 62.21 L 54 62.21"
            stroke="#09090B"
            strokeWidth="13"
            strokeLinecap="butt"
            strokeLinejoin="round"
          />
          <circle cx="54" cy="62.21" r="6.5" fill="#09090B" />

          {/* Lower-right S loop: upper-right diagonal bar + bottom arc (342deg -> 84deg) */}
          <circle cx="46" cy="37.79" r="6.5" fill="#09090B" />
          <path
            d="M 46 37.79 L 87.57 37.79 A 39.5 39.5 0 0 1 54.13 89.28"
            stroke="#09090B"
            strokeWidth="13"
            strokeLinecap="butt"
            strokeLinejoin="round"
          />

          {/* Left outer arc segment */}
          <path
            d="M 43.14 88.90 A 39.5 39.5 0 0 1 19.74 75.39"
            stroke="#09090B"
            strokeWidth="13"
            strokeLinecap="butt"
          />

          {/* Emerald diagonal seal segment (1:30 position) */}
          <path
            d="M 50.69 10.51 A 39.5 39.5 0 0 1 60.22 11.84"
            stroke="#10B981"
            strokeWidth="13"
            strokeLinecap="butt"
          />

          {/* Right outer arc segment */}
          <path
            d="M 64.80 13.38 A 39.5 39.5 0 0 1 79.35 23.57"
            stroke="#09090B"
            strokeWidth="13"
            strokeLinecap="butt"
          />
        </g>
      </g>
    </svg>
  );
}

interface SlipSealLogoProps {
  markSize?: number;
  showWordmark?: boolean;
  subtitle?: string;
  className?: string;
}

export function SlipSealLogo({
  markSize = 28,
  showWordmark = true,
  subtitle,
  className,
}: SlipSealLogoProps) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <SlipSealMark size={markSize} />
      {showWordmark && (
        <span className="leading-tight">
          <span className="block text-[17px] font-semibold tracking-[-0.025em] text-ink">
            SlipSeal
          </span>
          {subtitle && (
            <span className="block text-[11px] font-normal text-ink-muted">{subtitle}</span>
          )}
        </span>
      )}
    </span>
  );
}
