"use client";

import { useState } from "react";
import { ArrowRight, CheckCircle2, Loader2, X } from "lucide-react";
import { cn } from "@/lib/utils";

interface TestnetSetupBannerProps {
  isConnected: boolean;
  onRightNetwork: boolean;
  hasUsdc: boolean;
  hasCusdc: boolean;
  minting: boolean;
  onConnect: () => void;
  onSwitchNetwork: () => void;
  onMint: () => void;
  onFocusMint: () => void;
  onOpenShield: () => void;
}

export function TestnetSetupBanner({
  isConnected,
  onRightNetwork,
  hasUsdc,
  hasCusdc,
  minting,
  onConnect,
  onSwitchNetwork,
  onMint,
  onFocusMint,
  onOpenShield,
}: TestnetSetupBannerProps) {
  const [dismissed, setDismissed] = useState(false);

  if (dismissed) return null;
  if (isConnected && onRightNetwork && hasUsdc && hasCusdc) return null;

  const step1Done = isConnected && onRightNetwork;

  const handleStep1 = () => {
    if (!isConnected) {
      onConnect();
      return;
    }
    if (!onRightNetwork) {
      onSwitchNetwork();
      return;
    }
    onFocusMint();
  };

  const handleStep2 = () => {
    if (!isConnected) {
      onConnect();
      return;
    }
    if (onRightNetwork && !hasUsdc) {
      onMint();
      return;
    }
    onFocusMint();
  };

  return (
    <div className="rounded-xl border border-line-strong bg-surface p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-mono text-xs font-bold uppercase tracking-wider text-ink">
            Quick Testnet Setup
          </p>
          <p className="mt-1 text-sm text-ink-secondary">
            Click any step below to configure your wallet on BSC Testnet (Chain ID 97).
          </p>
        </div>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Dismiss setup banner"
          className="cursor-pointer rounded-lg p-1.5 text-ink-muted transition-colors hover:bg-muted-surface hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-accent"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-3">
        <button
          type="button"
          onClick={handleStep1}
          className={cn(
            "group flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-3.5 py-3 text-left text-sm transition-all duration-150 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-accent",
            step1Done
              ? "border-emerald-200/80 bg-emerald-50/60 text-emerald-900 hover:bg-emerald-50"
              : "border-line-strong bg-elevated text-ink hover:border-emerald-500/50 hover:bg-emerald-50/30",
          )}
        >
          <div className="flex items-center gap-2">
            {step1Done ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-accent" />
            ) : (
              <span className="font-mono font-bold text-ink">1.</span>
            )}
            <span className="font-semibold">BSC Testnet (97)</span>
          </div>
          {step1Done ? (
            <span className="font-mono text-[11px] font-semibold text-emerald-700">Done</span>
          ) : (
            <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-ink-muted transition-colors group-hover:text-emerald-accent">
              <span>{isConnected ? "Switch" : "Connect"}</span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={handleStep2}
          disabled={minting}
          className={cn(
            "group flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-3.5 py-3 text-left text-sm transition-all duration-150 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-accent disabled:cursor-not-allowed disabled:opacity-70",
            hasUsdc
              ? "border-emerald-200/80 bg-emerald-50/60 text-emerald-900 hover:bg-emerald-50"
              : "border-line-strong bg-elevated text-ink hover:border-emerald-500/50 hover:bg-emerald-50/30",
          )}
        >
          <div className="flex items-center gap-2">
            {hasUsdc ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-accent" />
            ) : minting ? (
              <Loader2 className="h-4 w-4 shrink-0 animate-spin text-emerald-accent" />
            ) : (
              <span className="font-mono font-bold text-ink">2.</span>
            )}
            <span className="font-semibold">Get USDCMock</span>
          </div>
          {hasUsdc ? (
            <span className="font-mono text-[11px] font-semibold text-emerald-700">Done</span>
          ) : (
            <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-ink-muted transition-colors group-hover:text-emerald-accent">
              <span>{minting ? "Minting…" : isConnected && onRightNetwork ? "Mint" : "Go"}</span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={onOpenShield}
          className={cn(
            "group flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-3.5 py-3 text-left text-sm transition-all duration-150 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-accent",
            hasCusdc
              ? "border-emerald-200/80 bg-emerald-50/60 text-emerald-900 hover:bg-emerald-50"
              : "border-line-strong bg-elevated text-ink hover:border-emerald-500/50 hover:bg-emerald-50/30",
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
          {hasCusdc ? (
            <span className="font-mono text-[11px] font-semibold text-emerald-700">Done</span>
          ) : (
            <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-ink-muted transition-colors group-hover:text-emerald-accent">
              <span>Open</span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
            </span>
          )}
        </button>
      </div>
    </div>
  );
}
