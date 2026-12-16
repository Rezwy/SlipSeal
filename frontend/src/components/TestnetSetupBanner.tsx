"use client";

import { useState } from "react";
import { CheckCircle2, Droplets, Loader2, Shield, X } from "lucide-react";
import { cn } from "@/lib/utils";

interface TestnetSetupBannerProps {
  isConnected: boolean;
  onRightNetwork: boolean;
  hasUsdc: boolean;
  hasCusdc: boolean;
  minting: boolean;
  onSwitchNetwork: () => void;
  onMint: () => void;
  onOpenShield: () => void;
}

export function TestnetSetupBanner({
  isConnected,
  onRightNetwork,
  hasUsdc,
  hasCusdc,
  minting,
  onSwitchNetwork,
  onMint,
  onOpenShield,
}: TestnetSetupBannerProps) {
  const [dismissed, setDismissed] = useState(false);

  if (dismissed) return null;
  // Hide automatically once user is ready on BSC Testnet with both tokens
  if (isConnected && onRightNetwork && hasUsdc && hasCusdc) return null;

  return (
    <div className="rounded-xl border border-gold/25 bg-surface p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-gold">
            Quick Testnet Setup
          </p>
          <p className="mt-0.5 text-xs text-ink-secondary">
            Complete these 3 checks to test confidential payroll on BSC Testnet (Chain ID 97).
          </p>
        </div>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Dismiss setup banner"
          className="rounded-lg p-1 text-ink-muted hover:bg-elevated hover:text-ink"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-3.5 grid gap-2.5 md:grid-cols-3">
        {/* Step 1 */}
        <div
          className={cn(
            "flex items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-xs",
            isConnected && onRightNetwork
              ? "border-unsealed-border bg-unsealed-bg text-unsealed-text"
              : "border-line bg-muted-surface text-ink-secondary",
          )}
        >
          <div className="flex items-center gap-2">
            {isConnected && onRightNetwork ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <span className="font-mono font-semibold text-gold">1.</span>
            )}
            <span className="font-medium">BSC Testnet (97)</span>
          </div>
          {isConnected && !onRightNetwork && (
            <button
              type="button"
              onClick={onSwitchNetwork}
              className="rounded-md bg-gold px-2 py-1 text-[11px] font-semibold text-on-gold hover:bg-gold-hover"
            >
              Switch
            </button>
          )}
        </div>

        {/* Step 2 */}
        <div
          className={cn(
            "flex items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-xs",
            hasUsdc
              ? "border-unsealed-border bg-unsealed-bg text-unsealed-text"
              : "border-line bg-muted-surface text-ink-secondary",
          )}
        >
          <div className="flex items-center gap-2">
            {hasUsdc ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <span className="font-mono font-semibold text-gold">2.</span>
            )}
            <span className="font-medium">Get USDCMock</span>
          </div>
          {isConnected && onRightNetwork && !hasUsdc && (
            <button
              type="button"
              onClick={onMint}
              disabled={minting}
              className="inline-flex items-center gap-1 rounded-md bg-gold px-2.5 py-1 text-[11px] font-semibold text-on-gold hover:bg-gold-hover disabled:opacity-60"
            >
              {minting ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Droplets className="h-3 w-3" />
              )}
              <span>Quick Mint</span>
            </button>
          )}
        </div>

        {/* Step 3 */}
        <div
          className={cn(
            "flex items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-xs",
            hasCusdc
              ? "border-unsealed-border bg-unsealed-bg text-unsealed-text"
              : "border-line bg-muted-surface text-ink-secondary",
          )}
        >
          <div className="flex items-center gap-2">
            {hasCusdc ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <span className="font-mono font-semibold text-gold">3.</span>
            )}
            <span className="font-medium">Shield to cUSDCMock</span>
          </div>
          {isConnected && onRightNetwork && !hasCusdc && (
            <button
              type="button"
              onClick={onOpenShield}
              className="inline-flex items-center gap-1 rounded-md border border-line-strong bg-elevated px-2.5 py-1 text-[11px] font-medium text-ink hover:border-gold/50 hover:text-gold"
            >
              <Shield className="h-3 w-3" />
              <span>Shield</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
