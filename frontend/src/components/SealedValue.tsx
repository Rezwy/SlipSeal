"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Loader2, Lock, LockOpen } from "lucide-react";
import type { Address } from "viem";
import { isInitializedHandle, shortHex } from "@/lib/format";
import { useSlipSealDecrypt } from "@/hooks/useSlipSealDecrypt";
import { NumberTicker } from "@/components/magicui/number-ticker";
import { PrivacySwitchPill } from "@/components/PrivacySwitchPill";
import { cn } from "@/lib/utils";

interface SealedValueProps {
  handle: string | undefined;
  contractAddress?: Address;
  demoValue?: bigint;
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
        <span className="sealed-badge inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[13px] font-semibold">
          <Lock className="h-3.5 w-3.5" />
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
    <div
      className={cn(
        inline ? "inline-flex items-center gap-2.5" : "inline-flex flex-col gap-2",
        className,
      )}
    >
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
            <span className="pending-badge inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-[13px] font-semibold">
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
              inline ? "gap-2.5" : "flex-col items-start gap-2",
            )}
          >
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className={cn(
                  "font-mono font-bold tracking-tight text-emerald-accent",
                  size === "lg"
                    ? "text-3xl leading-none sm:text-4xl"
                    : size === "sm"
                      ? "text-base"
                      : "text-2xl",
                )}
              >
                <NumberTicker value={numericValue} prefix={prefix} durationMs={320} />
              </span>
              {unit && (
                <span
                  className={cn(
                    "font-mono font-semibold text-emerald-accent",
                    size === "lg" ? "text-base" : "text-sm",
                  )}
                >
                  {unit}
                </span>
              )}
              {inline && (
                <span className="unsealed-badge inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold">
                  <LockOpen className="h-3.5 w-3.5" />
                  <span>Decrypted Locally</span>
                </span>
              )}
              <PrivacySwitchPill
                isUnsealed={true}
                onToggle={handleHide}
              />
            </div>
            {!inline && size !== "sm" && (
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="unsealed-badge inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold">
                  <LockOpen className="h-3.5 w-3.5" />
                  <span>Decrypted Locally</span>
                </span>
                {handle && (
                  <span className="font-mono text-xs font-medium text-ink-muted">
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
              inline ? "gap-2.5" : "flex-col items-start gap-2.5",
            )}
          >
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className={cn(
                  "select-none font-mono font-bold tracking-[0.2em] text-ink-secondary tabular-nums",
                  size === "lg"
                    ? "text-3xl leading-none"
                    : size === "sm"
                      ? "text-base tracking-[0.14em]"
                      : "text-2xl",
                )}
                aria-label="Encrypted amount"
              >
                ••••••
              </span>
              {unit && size !== "sm" && (
                <span className="font-mono text-sm font-medium text-ink-muted">{unit}</span>
              )}
              {inline && (
                <span className="sealed-badge inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold">
                  <Lock className="h-3.5 w-3.5" />
                  <span>Sealed</span>
                </span>
              )}
              <PrivacySwitchPill
                isUnsealed={false}
                onToggle={handleUnseal}
                sealedLabel={buttonLabel === "Unseal" ? "Sealed" : buttonLabel}
              />
            </div>
            {!inline && size !== "sm" && (
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="sealed-badge inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold">
                  <Lock className="h-3.5 w-3.5" />
                  <span>Sealed</span>
                </span>
                {handle && (
                  <span
                    className="font-mono text-xs font-medium text-ink-muted"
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

      {localError && <span className="text-sm font-medium text-danger-text">{localError}</span>}
    </div>
  );
}
