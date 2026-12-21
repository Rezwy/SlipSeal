"use client";

import { useEffect, useRef, useState } from "react";
import { useAccount, useSwitchChain } from "wagmi";
import { AlertTriangle, Check, ChevronDown, ExternalLink, Wallet } from "lucide-react";
import {
  ADDRESSES,
  BSC_TESTNET_CHAIN_ID,
  IS_PAYROLL_DEPLOYED,
  bscScanAddressUrl,
} from "@/lib/contracts";
import { shortHex } from "@/lib/format";
import { useWalletPrompt } from "@/components/WalletPrompt";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface NetworkDropdownProps {
  label?: string;
  className?: string;
}

/**
 * Shared interactive network & contract status popover used across
 * `/`, `/employer`, `/employee`, and `/auditor`.
 */
export function NetworkDropdown({
  label = "BSC Testnet · 97",
  className,
}: NetworkDropdownProps) {
  const { isConnected, chainId } = useAccount();
  const { switchChain, isPending: isSwitching } = useSwitchChain();
  const { connectOrPrompt, isConnecting } = useWalletPrompt();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const wrongNetwork = isConnected && chainId !== BSC_TESTNET_CHAIN_ID;
  const isLiveMode = IS_PAYROLL_DEPLOYED && isConnected && !wrongNetwork;

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="dialog"
        className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border border-neutral-200 bg-white px-3 text-[13px] font-semibold text-ink shadow-2xs transition-all duration-150 hover:border-neutral-400 hover:bg-neutral-50 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-accent"
      >
        <span className="relative flex h-2 w-2 items-center justify-center">
          {isLiveMode && (
            <span
              aria-hidden="true"
              className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60 motion-reduce:hidden"
            />
          )}
          <span
            className={cn(
              "relative inline-flex h-2 w-2 rounded-full",
              isLiveMode ? "bg-emerald-accent" : "bg-amber-500",
            )}
          />
        </span>
        <span>{label}</span>
        <ChevronDown
          className={cn(
            "h-3.5 w-3.5 text-ink-muted transition-transform duration-150",
            open && "rotate-180",
          )}
        />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Network and contract details"
          className="absolute right-0 z-40 mt-2 w-80 rounded-xl border border-neutral-200 bg-white p-3.5 shadow-xl"
        >
          <div className="flex items-start justify-between gap-2 border-b border-line pb-2.5">
            <div>
              <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                Target Network
              </p>
              <p className="mt-0.5 whitespace-nowrap text-sm font-bold text-ink">
                BSC Testnet (Chain ID: 97)
              </p>
            </div>
            <span
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 font-mono text-[11px] font-semibold",
                isLiveMode
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-amber-200 bg-amber-50 text-amber-800",
              )}
            >
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  isLiveMode ? "bg-emerald-500" : "bg-amber-500",
                )}
              />
              {isLiveMode ? "Live" : "Preview"}
            </span>
          </div>

          <div className="mt-2.5 rounded-lg border border-line bg-elevated px-2.5 py-2 font-mono text-[11px] text-ink-secondary">
            <span className="text-ink-muted">RPC: </span>
            <span>bsc-testnet-rpc.publicnode.com</span>
          </div>

          <div className="mt-2.5 space-y-1">
            <p className="px-1 font-mono text-[11px] font-bold uppercase tracking-wider text-ink-muted">
              Verified Contracts
            </p>
            {[
              { label: "USDCMock", addr: ADDRESSES.usdcMock },
              { label: "cUSDCMock (7984)", addr: ADDRESSES.cusdcMock },
              { label: "Token Registry", addr: ADDRESSES.registry },
              ...(IS_PAYROLL_DEPLOYED
                ? [{ label: "SlipSealPayroll", addr: ADDRESSES.payroll }]
                : []),
            ].map((item) => (
              <a
                key={item.label}
                href={bscScanAddressUrl(item.addr)}
                target="_blank"
                rel="noreferrer"
                className="flex cursor-pointer items-center justify-between rounded-md px-2 py-1.5 text-xs transition-colors hover:bg-muted-surface"
              >
                <span className="font-medium text-ink">{item.label}</span>
                <span className="inline-flex items-center gap-1 font-mono text-ink-muted">
                  <span>{shortHex(item.addr, 4, 4)}</span>
                  <ExternalLink className="h-3 w-3" />
                </span>
              </a>
            ))}
          </div>

          <div className="mt-3 border-t border-line pt-2.5">
            {isConnected ? (
              wrongNetwork ? (
                <Button
                  size="sm"
                  className="w-full"
                  disabled={isSwitching}
                  onClick={() => {
                    switchChain({ chainId: BSC_TESTNET_CHAIN_ID });
                    setOpen(false);
                  }}
                >
                  <AlertTriangle className="h-3.5 w-3.5" />
                  <span>{isSwitching ? "Switching…" : "Switch to BSC Testnet"}</span>
                </Button>
              ) : (
                <p className="flex items-center justify-center gap-1.5 rounded-lg bg-emerald-50 py-1.5 text-xs font-semibold text-emerald-800">
                  <Check className="h-3.5 w-3.5" />
                  <span>Wallet connected on Chain 97</span>
                </p>
              )
            ) : (
              <Button
                variant="outline"
                size="sm"
                className="w-full"
                disabled={isConnecting}
                onClick={() => {
                  setOpen(false);
                  connectOrPrompt();
                }}
              >
                <Wallet className="h-3.5 w-3.5" />
                <span>{isConnecting ? "Connecting…" : "Switch to BSC Testnet"}</span>
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
