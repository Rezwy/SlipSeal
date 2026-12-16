"use client";

import { useState } from "react";
import { Lock, LockOpen, Loader2, EyeOff } from "lucide-react";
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
  unit = "cUSDCMock",
  size = "md",
  uninitializedLabel = "Not funded yet",
  buttonLabel = "Unseal",
  className,
}: SealedValueProps) {
  const { decryptHandles, getDecrypted, clearHandle, pendingKey } = useSlipSealDecrypt();
  const [localError, setLocalError] = useState<string | null>(null);

  if (!isInitializedHandle(handle)) {
    return (
      <div className={cn("inline-flex items-center gap-2 text-ink-muted", className)}>
        <span
          className={cn(
            "font-semibold tabular-nums text-ink-muted/80",
            size === "lg" ? "text-3xl tracking-tight" : size === "sm" ? "text-sm" : "text-lg",
          )}
        >
          0.00
        </span>
        <span className="text-xs text-ink-muted">{unit}</span>
        {size !== "sm" && (
          <span className="rounded-md bg-surface-subtle px-2 py-0.5 text-xs text-ink-muted">
            {uninitializedLabel}
          </span>
        )}
      </div>
    );
  }

  const decrypted = getDecrypted(handle);
  const busy = pendingKey === handle;

  const handleUnseal = async () => {
    setLocalError(null);
    const res = await decryptHandles([{ handle, contractAddress }], handle);
    if (!res) {
      setLocalError("ACL denied or cancelled");
    }
  };

  if (decrypted !== undefined) {
    return (
      <div className={cn("inline-flex flex-wrap items-center gap-2.5", className)}>
        <div
          className={cn(
            "inline-flex items-baseline gap-1.5 rounded-lg border border-seal/25 bg-seal-soft/70",
            size === "lg" ? "px-3.5 py-2" : size === "sm" ? "px-2 py-0.5" : "px-3 py-1",
          )}
        >
          <LockOpen
            className={cn(
              "shrink-0 self-center text-seal",
              size === "lg" ? "h-5 w-5" : size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4",
            )}
          />
          <span
            className={cn(
              "font-semibold tabular-nums text-ink",
              size === "lg" ? "text-2xl tracking-tight" : size === "sm" ? "text-sm" : "text-base",
            )}
          >
            {formatUsdc(decrypted)}
          </span>
          <span className="text-xs font-medium text-seal">{unit}</span>
        </div>
        {size !== "sm" && (
          <span className="text-xs text-seal">Decrypted locally</span>
        )}
        <button
          type="button"
          onClick={() => clearHandle(handle)}
          title="Re-seal value in memory"
          className="inline-flex items-center gap-1 rounded-md border border-line bg-surface px-2 py-1 text-xs font-medium text-ink-muted hover:border-line-strong hover:text-ink"
        >
          <EyeOff className="h-3 w-3" />
          <span>Seal</span>
        </button>
      </div>
    );
  }

  return (
    <div className={cn("inline-flex flex-wrap items-center gap-2", className)}>
      <div
        className={cn(
          "sealed-pattern inline-flex items-center gap-2 rounded-lg border border-brass-line",
          size === "lg" ? "px-3.5 py-2" : size === "sm" ? "px-2 py-1" : "px-3 py-1.5",
        )}
      >
        <Lock
          className={cn(
            "shrink-0 text-brass",
            size === "lg" ? "h-4 w-4" : "h-3.5 w-3.5",
          )}
        />
        <span
          className={cn(
            "select-none font-semibold tracking-widest text-brass/90 tabular-nums",
            size === "lg" ? "text-xl" : size === "sm" ? "text-xs" : "text-sm",
          )}
          aria-label="Encrypted amount"
        >
          ••••••
        </span>
        {size !== "sm" && (
          <span
            className="font-mono text-xs text-ink-muted"
            title={`On-chain handle: ${handle}`}
          >
            {shortHex(handle, 6, 4)}
          </span>
        )}
      </div>

      <button
        type="button"
        onClick={handleUnseal}
        disabled={busy}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-lg bg-seal font-medium text-white transition-colors hover:bg-seal-hover disabled:cursor-not-allowed disabled:opacity-60",
          size === "sm" ? "px-2.5 py-1 text-xs" : "px-3 py-1.5 text-xs",
        )}
      >
        {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <LockOpen className="h-3.5 w-3.5" />}
        <span>{busy ? "Unsealing…" : buttonLabel}</span>
      </button>

      {localError && <span className="text-xs text-danger">{localError}</span>}
    </div>
  );
}
