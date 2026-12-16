"use client";

import { useState } from "react";
import { Eye, EyeOff, Loader2, Lock, LockOpen } from "lucide-react";
import type { Address } from "viem";
import { formatUsdc, isInitializedHandle, shortHex } from "@/lib/format";
import { useSlipSealDecrypt } from "@/hooks/useSlipSealDecrypt";
import { cn } from "@/lib/utils";

interface SealedValueProps {
  handle: string | undefined;
  contractAddress: Address;
  unit?: string;
  size?: "sm" | "md" | "lg";
  uninitializedLabel?: string;
  buttonLabel?: string;
  className?: string;
}

export function SealedValue({
  handle,
  contractAddress,
  unit = "cUSDC",
  size = "md",
  uninitializedLabel = "Not funded yet",
  buttonLabel = "Unseal",
  className,
}: SealedValueProps) {
  const { decryptHandles, getDecrypted, clearHandle, pendingKey } = useSlipSealDecrypt();
  const [localError, setLocalError] = useState<string | null>(null);

  if (!isInitializedHandle(handle)) {
    return (
      <div className={cn("inline-flex flex-wrap items-center gap-2", className)}>
        <span className="sealed-badge inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium">
          <Lock className="h-3 w-3" />
          <span>Sealed · {uninitializedLabel}</span>
        </span>
      </div>
    );
  }

  const decrypted = getDecrypted(handle);
  const busy = pendingKey === handle;

  const handleUnseal = async () => {
    setLocalError(null);
    const res = await decryptHandles([{ handle, contractAddress }], handle);
    if (!res) {
      setLocalError("ACL denied or signature rejected");
    }
  };

  // State 2: Decrypting (Sky Cyan async indicator)
  if (busy) {
    return (
      <div className={cn("inline-flex flex-wrap items-center gap-2.5", className)}>
        <span className="pending-badge inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          <span>Waiting for wallet signature…</span>
        </span>
        {size !== "sm" && (
          <span className="font-mono text-xs text-ink-muted">
            Handle: {shortHex(handle, 6, 4)}
          </span>
        )}
      </div>
    );
  }

  // State 3: Unsealed (Emerald Mint JetBrains Mono)
  if (decrypted !== undefined) {
    return (
      <div className={cn("inline-flex flex-col gap-1.5", className)}>
        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className={cn(
              "font-mono font-semibold tabular-nums tracking-tight text-unsealed-text",
              size === "lg" ? "text-[32px] leading-none" : size === "sm" ? "text-sm" : "text-xl",
            )}
          >
            {formatUsdc(decrypted)} {unit}
          </span>
          <button
            type="button"
            onClick={() => clearHandle(handle)}
            className="inline-flex h-7 items-center gap-1 rounded-lg border border-line bg-elevated px-2.5 text-xs font-medium text-ink-secondary transition-colors hover:border-line-strong hover:text-ink"
          >
            <EyeOff className="h-3 w-3" />
            <span>Hide</span>
          </button>
        </div>
        {size !== "sm" && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="unsealed-badge inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium">
              <LockOpen className="h-3 w-3" />
              <span>Decrypted Locally</span>
            </span>
            <span className="font-mono text-[11px] text-ink-muted">
              Handle: {shortHex(handle, 6, 4)}
            </span>
          </div>
        )}
      </div>
    );
  }

  // State 1: Sealed (Default before userDecrypt)
  return (
    <div className={cn("inline-flex flex-col gap-1.5", className)}>
      <div className="flex flex-wrap items-center gap-2.5">
        <span
          className={cn(
            "select-none font-mono font-semibold tracking-widest text-ink-secondary tabular-nums",
            size === "lg" ? "text-[28px] leading-none" : size === "sm" ? "text-sm" : "text-lg",
          )}
          aria-label="Encrypted value"
        >
          •••••• {unit}
        </span>

        <button
          type="button"
          onClick={handleUnseal}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-lg border border-line-strong bg-elevated font-medium text-ink transition-colors hover:border-gold/50 hover:text-gold",
            size === "sm" ? "h-7 px-2.5 text-xs" : "h-8 px-3 text-xs",
          )}
        >
          <Eye className="h-3.5 w-3.5" />
          <span>{buttonLabel}</span>
        </button>
      </div>

      {size !== "sm" && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="sealed-badge inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium">
            <Lock className="h-3 w-3" />
            <span>Sealed</span>
          </span>
          <span
            className="font-mono text-[11px] text-ink-muted"
            title={`On-chain ciphertext handle: ${handle}`}
          >
            Handle: {shortHex(handle, 6, 4)}
          </span>
        </div>
      )}

      {localError && <span className="text-xs text-danger-text">{localError}</span>}
    </div>
  );
}
