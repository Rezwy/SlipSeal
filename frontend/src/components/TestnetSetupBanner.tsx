"use client";

import { useState } from "react";
import { CheckCircle2, Droplets, Loader2, Shield, X } from "lucide-react";
import { Button } from "@/components/ui/button";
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
  if (isConnected && onRightNetwork && hasUsdc && hasCusdc) return null;

  return (
    <div className="rounded-xl border-[1.5px] border-line-strong bg-surface p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-bold uppercase tracking-wider text-ink">
            Quick Testnet Setup
          </p>
          <p className="mt-1 text-sm text-ink-secondary">
            Complete these 3 checks to test confidential payroll on BSC Testnet (Chain ID 97).
          </p>
        </div>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Dismiss setup banner"
          className="rounded-lg p-1.5 text-ink-muted hover:bg-muted-surface hover:text-ink"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-3">
        <div
          className={cn(
            "flex items-center justify-between gap-2 rounded-lg border-[1.5px] px-3.5 py-3 text-sm",
            isConnected && onRightNetwork
              ? "unsealed-surface"
              : "border-line-strong bg-elevated text-ink-secondary",
          )}
        >
          <div className="flex items-center gap-2">
            {isConnected && onRightNetwork ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-accent" />
            ) : (
              <span className="font-mono font-bold text-ink">1.</span>
            )}
            <span className="font-semibold">BSC Testnet (97)</span>
          </div>
          {isConnected && !onRightNetwork && (
            <Button size="sm" onClick={onSwitchNetwork}>
              Switch
            </Button>
          )}
        </div>

        <div
          className={cn(
            "flex items-center justify-between gap-2 rounded-lg border-[1.5px] px-3.5 py-3 text-sm",
            hasUsdc ? "unsealed-surface" : "border-line-strong bg-elevated text-ink-secondary",
          )}
        >
          <div className="flex items-center gap-2">
            {hasUsdc ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-accent" />
            ) : (
              <span className="font-mono font-bold text-ink">2.</span>
            )}
            <span className="font-semibold">Get USDCMock</span>
          </div>
          {isConnected && onRightNetwork && !hasUsdc && (
            <Button size="sm" onClick={onMint} disabled={minting}>
              {minting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Droplets className="h-3.5 w-3.5" />
              )}
              <span>Quick Mint</span>
            </Button>
          )}
        </div>

        <div
          className={cn(
            "flex items-center justify-between gap-2 rounded-lg border-[1.5px] px-3.5 py-3 text-sm",
            hasCusdc ? "unsealed-surface" : "border-line-strong bg-elevated text-ink-secondary",
          )}
        >
          <div className="flex items-center gap-2">
            {hasCusdc ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-accent" />
            ) : (
              <span className="font-mono font-bold text-ink">3.</span>
            )}
            <span className="font-semibold">Shield to cUSDCMock</span>
          </div>
          {isConnected && onRightNetwork && !hasCusdc && (
            <Button variant="outline" size="sm" onClick={onOpenShield}>
              <Shield className="h-3.5 w-3.5 text-emerald-accent" />
              <span>Shield</span>
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
