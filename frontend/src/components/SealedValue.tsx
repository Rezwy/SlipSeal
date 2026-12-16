"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Eye, EyeOff, Loader2, Lock, LockOpen } from "lucide-react";
import type { Address } from "viem";
import { isInitializedHandle, shortHex } from "@/lib/format";
import { useSlipSealDecrypt } from "@/hooks/useSlipSealDecrypt";
import { NumberTicker } from "@/components/magicui/number-ticker";
import { cn } from "@/lib/utils";

interface SealedValueProps {
  handle: string | undefined;
  contractAddress?: Address;
  /** Optional preview value (6 decimals) when running in interactive preview mode without live contract. */
  demoValue?: bigint;
  /** If true in preview mode, starts visually unsealed (matching mockup mix of Sealed & Unsealed rows). */
  defaultUnsealed?: boolean;
  prefix?: string;
  unit?: string;
  size?: "sm" | "md" | "lg";
  inline?: boolean;
  uninitializedLabel?: string;
  buttonLabel?: string;
  className?: string;
}

export function SealedValue({
  handle,
  contractAddress,
  demoValue,
  defaultUnsealed = false,
  prefix = "$",
  unit = "cUSDC",
  size = "md",
  inline = false,
  uninitializedLabel = "Not funded yet",
  buttonLabel = "Unseal",
  className,
}: SealedValueProps) {
  const { decryptHandles, getDecrypted, clearHandle, pendingKey } = useSlipSealDecrypt();
  const [localError, setLocalError] = useState<string | null>(null);
  const [demoState, setDemoState] = useState<"sealed" | "decrypting" | "unsealed">(
    defaultUnsealed && demoValue !== undefined ? "unsealed" : "sealed",
  );

  const isDemo = demoValue !== undefined;

  if (!isDemo && !isInitializedHandle(handle)) {
    return (
      <div className={cn("inline-flex flex-wrap items-center gap-2", className)}>
        <span className="sealed-badge inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium">
          <Lock className="h-3 w-3" />
          <span>Sealed · {uninitializedLabel}</span>
        </span>
      </div>
    );
  }

  const realDecrypted = !isDemo ? getDecrypted(handle) : undefined;
  const busy = isDemo ? demoState === "decrypting" : pendingKey === handle;
  const unsealedValue = isDemo
    ? demoState === "unsealed"
      ? demoValue
      : undefined
    : realDecrypted;

  const handleUnseal = async () => {
    setLocalError(null);
    if (isDemo) {
      setDemoState("decrypting");
      window.setTimeout(() => {
        setDemoState("unsealed");
      }, 600);
      return;
    }
    if (!handle || !contractAddress) return;
    const res = await decryptHandles([{ handle, contractAddress }], handle);
    if (!res) {
      setLocalError("ACL denied or signature rejected");
    }
  };

  const handleHide = () => {
    if (isDemo) {
      setDemoState("sealed");
    } else if (handle) {
      clearHandle(handle);
    }
  };

  const numericValue =
    unsealedValue !== undefined ? Number(unsealedValue) / 1_000_000 : undefined;

  return (
    <div className={cn(inline ? "inline-flex items-center gap-2.5" : "inline-flex flex-col gap-1.5", className)}>
      <AnimatePresence mode="wait" initial={false}>
        {busy ? (
          <motion.div
            key="decrypting"
            initial={{ opacity: 0, y: 2 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -2 }}
            transition={{ duration: 0.16 }}
            className="inline-flex flex-wrap items-center gap-2"
          >
            <span className="pending-badge inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>{isDemo ? "Signing EIP-712…" : "Waiting for wallet signature…"}</span>
            </span>
          </motion.div>
        ) : numericValue !== undefined ? (
          <motion.div
            key="unsealed"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.18 }}
            className={cn(
              "inline-flex flex-wrap items-center",
              inline ? "gap-2" : "flex-col items-start gap-1.5",
            )}
          >
            <div className="flex flex-wrap items-baseline gap-2">
              <span
                className={cn(
                  "font-mono font-semibold tracking-tight text-unsealed-text",
                  size === "lg"
                    ? "text-3xl leading-none sm:text-[34px]"
                    : size === "sm"
                      ? "text-sm"
                      : "text-xl",
                )}
              >
                <NumberTicker value={numericValue} prefix={prefix} durationMs={320} />
              </span>
              {unit && (
                <span
                  className={cn(
                    "font-mono text-unsealed-text/80",
                    size === "lg" ? "text-sm" : "text-xs",
                  )}
                >
                  {unit}
                </span>
              )}
              {inline && (
                <span className="unsealed-badge inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium">
                  <LockOpen className="h-2.5 w-2.5" />
                  <span>Decrypted Locally</span>
                </span>
              )}
              <button
                type="button"
                onClick={handleHide}
                className="inline-flex h-6 items-center gap-1 rounded-md border border-line bg-elevated px-2 text-[11px] font-medium text-ink-secondary transition-colors hover:border-line-strong hover:text-ink"
              >
                <EyeOff className="h-3 w-3" />
                <span>Hide</span>
              </button>
            </div>
            {!inline && size !== "sm" && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="unsealed-badge inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium">
                  <LockOpen className="h-3 w-3" />
                  <span>Decrypted Locally</span>
                </span>
                {handle && (
                  <span className="font-mono text-[11px] text-ink-muted">
                    Handle: {shortHex(handle, 6, 4)}
                  </span>
                )}
              </div>
            )}
          </motion.div>
        ) : (
          <motion.div
            key="sealed"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className={cn(
              "inline-flex flex-wrap items-center",
              inline ? "gap-2" : "flex-col items-start gap-2",
            )}
          >
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className={cn(
                  "select-none font-mono font-semibold tracking-[0.2em] text-ink-secondary tabular-nums",
                  size === "lg"
                    ? "text-2xl leading-none"
                    : size === "sm"
                      ? "text-sm tracking-[0.14em]"
                      : "text-xl",
                )}
                aria-label="Encrypted amount"
              >
                ••••••
              </span>
              {unit && size !== "sm" && (
                <span className="font-mono text-xs text-ink-muted">{unit}</span>
              )}
              {inline && (
                <span className="sealed-badge inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium">
                  <Lock className="h-2.5 w-2.5" />
                  <span>Sealed</span>
                </span>
              )}
              <button
                type="button"
                onClick={handleUnseal}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg border border-line-strong bg-elevated font-medium text-ink transition-colors hover:border-gold/60 hover:text-gold",
                  size === "sm" ? "h-7 px-2.5 text-[11px]" : "h-8 px-3 text-xs",
                )}
              >
                <Eye className="h-3 w-3" />
                <span>{buttonLabel}</span>
              </button>
            </div>
            {!inline && size !== "sm" && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="sealed-badge inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium">
                  <Lock className="h-3 w-3" />
                  <span>Sealed</span>
                </span>
                {handle && (
                  <span
                    className="font-mono text-[11px] text-ink-muted"
                    title={`On-chain ciphertext handle: ${handle}`}
                  >
                    Handle: {shortHex(handle, 6, 4)}
                  </span>
                )}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {localError && <span className="text-xs text-danger-text">{localError}</span>}
    </div>
  );
}
