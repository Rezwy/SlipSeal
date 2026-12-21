"use client";

import { motion, useReducedMotion } from "motion/react";
import { Eye, EyeOff, Loader2, LockKeyhole } from "lucide-react";
import { cn } from "@/lib/utils";

export interface PrivacySwitchPillProps {
  isUnsealed: boolean;
  isBusy?: boolean;
  isLocked?: boolean;
  onToggle: () => void;
  unsealedLabel?: string;
  sealedLabel?: string;
  busyLabel?: string;
  className?: string;
}

/**
 * Shared tactile pill toggle for FHE ciphertext visibility:
 * Sealed -> Checking… -> Unsealed (or ACL Locked when unauthorized).
 */
export function PrivacySwitchPill({
  isUnsealed,
  isBusy = false,
  isLocked = false,
  onToggle,
  unsealedLabel = "Unsealed",
  sealedLabel = "Sealed",
  busyLabel = "Checking…",
  className,
}: PrivacySwitchPillProps) {
  const reduced = useReducedMotion();

  if (isLocked) {
    return (
      <button
        type="button"
        disabled
        aria-pressed={false}
        aria-label="ACL Locked — unauthorized wallet cannot decrypt this payload"
        title="Unauthorized wallet lacks FHE.allow permission"
        className={cn(
          "inline-flex cursor-not-allowed items-center gap-2 rounded-full border border-red-200/90 bg-red-50/80 px-2.5 py-1 text-xs font-semibold text-red-700 select-none",
          className,
        )}
      >
        <span className="relative inline-flex h-4 w-7 shrink-0 items-center rounded-full bg-red-200/90 p-0.5">
          <span className="flex h-3 w-3 items-center justify-center rounded-full bg-red-50 text-red-600 shadow-2xs">
            <LockKeyhole className="h-2 w-2" />
          </span>
        </span>
        <span className="inline-flex items-center gap-1 whitespace-nowrap">
          <LockKeyhole className="h-3.5 w-3.5" />
          <span>ACL Locked</span>
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={isBusy}
      aria-pressed={isUnsealed}
      aria-label={isUnsealed ? "Hide decrypted values" : "Unseal encrypted values"}
      className={cn(
        "inline-flex cursor-pointer items-center gap-2 rounded-full border bg-white px-2.5 py-1 text-xs font-semibold shadow-2xs transition-all duration-150 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-accent disabled:cursor-wait disabled:opacity-80",
        isBusy
          ? "border-sky-200 text-sky-700"
          : isUnsealed
            ? "border-emerald-200 text-emerald-800 hover:border-emerald-400 hover:bg-emerald-50/40"
            : "border-neutral-200 text-neutral-700 hover:border-neutral-400 hover:bg-neutral-50",
        className,
      )}
    >
      <span
        className={cn(
          "relative inline-flex h-4 w-7 shrink-0 items-center rounded-full p-0.5 transition-colors duration-200",
          isBusy ? "bg-sky-500" : isUnsealed ? "bg-[#059669]" : "bg-neutral-300",
        )}
      >
        <motion.span
          layout
          transition={
            reduced ? { duration: 0.01 } : { type: "spring", stiffness: 520, damping: 32 }
          }
          className={cn(
            "h-3 w-3 rounded-full bg-white shadow-xs",
            isUnsealed && !isBusy ? "ml-auto" : "mr-auto",
          )}
        />
      </span>
      <span className="inline-flex items-center gap-1 whitespace-nowrap">
        {isBusy ? (
          <>
            <Loader2 className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" />
            <span>{busyLabel}</span>
          </>
        ) : isUnsealed ? (
          <>
            <Eye className="h-3.5 w-3.5 text-[#059669]" />
            <span>{unsealedLabel}</span>
          </>
        ) : (
          <>
            <EyeOff className="h-3.5 w-3.5 text-neutral-500" />
            <span>{sealedLabel}</span>
          </>
        )}
      </span>
    </button>
  );
}
