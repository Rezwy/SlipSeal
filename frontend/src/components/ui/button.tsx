"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

type ButtonVariant =
  | "default"
  | "outline"
  | "secondary"
  | "emerald"
  | "destructive"
  | "ghost"
  | "link";

type ButtonSize = "default" | "sm" | "lg" | "icon";

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  default:
    "bg-cta text-cta-text border border-cta shadow-xs hover:bg-cta-hover hover:border-cta-hover",
  outline:
    "bg-surface text-ink border-[1.5px] border-line-strong shadow-2xs hover:bg-muted-surface hover:border-ink/40",
  secondary:
    "bg-muted-surface text-ink border-[1.5px] border-line-strong hover:bg-zinc-200/80",
  emerald:
    "bg-emerald-accent text-white border border-[#047857] shadow-xs hover:bg-[#047857]",
  destructive:
    "bg-[#E11D48] text-white border border-[#BE123C] shadow-xs hover:bg-[#BE123C]",
  ghost: "bg-transparent text-ink-secondary border border-transparent hover:bg-muted-surface hover:text-ink",
  link: "bg-transparent text-emerald-accent border border-transparent underline-offset-4 hover:underline",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  default: "h-10 px-4 text-sm font-semibold",
  sm: "h-9 px-3.5 text-[13px] font-semibold",
  lg: "h-11 px-6 text-[15px] font-semibold",
  icon: "h-9 w-9 p-0",
};

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "default", size = "default", type = "button", ...props }, ref) => {
    return (
      <button
        ref={ref}
        type={type}
        className={cn(
          "inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-lg transition-all duration-150 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-accent disabled:cursor-not-allowed disabled:opacity-55 disabled:active:scale-100",
          VARIANT_CLASSES[variant],
          SIZE_CLASSES[size],
          className,
        )}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";
