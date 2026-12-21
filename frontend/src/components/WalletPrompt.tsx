"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useConnect } from "wagmi";
import { ExternalLink, ShieldCheck, Wallet, X } from "lucide-react";
import { Button } from "@/components/ui/button";

const METAMASK_URL = "https://metamask.io/download/";
const RABBY_URL = "https://rabby.io/";

export function hasInjectedWallet(): boolean {
  if (typeof window === "undefined") return false;
  return Boolean((window as Window & { ethereum?: unknown }).ethereum);
}

interface WalletPromptContextValue {
  /** Attempts to connect via injected wallet, or opens the No Wallet Detected prompt gracefully. */
  connectOrPrompt: () => boolean;
  openNoWalletPrompt: () => void;
  closeNoWalletPrompt: () => void;
  isConnecting: boolean;
}

const WalletPromptContext = createContext<WalletPromptContextValue | null>(null);

export function WalletPromptProvider({ children }: { children: React.ReactNode }) {
  const { connect, connectors, isPending: isConnecting } = useConnect();
  const [promptOpen, setPromptOpen] = useState(false);

  const openNoWalletPrompt = useCallback(() => setPromptOpen(true), []);
  const closeNoWalletPrompt = useCallback(() => setPromptOpen(false), []);

  useEffect(() => {
    if (!promptOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPromptOpen(false);
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [promptOpen]);

  const connectOrPrompt = useCallback((): boolean => {
    const connector = connectors[0];
    if (!hasInjectedWallet() || !connector) {
      setPromptOpen(true);
      return false;
    }

    try {
      connect(
        { connector },
        {
          onError: (err) => {
            const msg = `${err?.name ?? ""} ${err?.message ?? ""}`;
            if (/provider not found|not detected|no provider|window\.ethereum/i.test(msg)) {
              setPromptOpen(true);
            }
          },
        },
      );
      return true;
    } catch {
      setPromptOpen(true);
      return false;
    }
  }, [connect, connectors]);

  const value = useMemo(
    () => ({
      connectOrPrompt,
      openNoWalletPrompt,
      closeNoWalletPrompt,
      isConnecting,
    }),
    [closeNoWalletPrompt, connectOrPrompt, isConnecting, openNoWalletPrompt],
  );

  return (
    <WalletPromptContext.Provider value={value}>
      {children}

      <AnimatePresence>
        {promptOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={closeNoWalletPrompt}
            className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="no-wallet-title"
              aria-describedby="no-wallet-desc"
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 6 }}
              transition={{ type: "spring", stiffness: 380, damping: 32 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-6 shadow-xl"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-amber-200 bg-amber-50 text-amber-700">
                    <Wallet className="h-5 w-5" />
                  </span>
                  <div>
                    <h2 id="no-wallet-title" className="text-lg font-bold text-neutral-950">
                      No Web3 wallet detected
                    </h2>
                    <p className="text-xs font-mono font-medium text-neutral-500">
                      BSC Testnet (Chain ID: 97)
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={closeNoWalletPrompt}
                  aria-label="Close wallet dialog"
                  className="cursor-pointer rounded-lg p-1.5 text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-accent"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <p id="no-wallet-desc" className="mt-4 text-sm leading-relaxed text-neutral-600">
                No browser wallet extension (such as MetaMask or Rabby) was found in this browser.
                Install a wallet to mint testnet USDCMock and sign on-chain FHE transactions, or
                keep exploring right now in{" "}
                <strong className="font-semibold text-neutral-950">Interactive Preview</strong>{" "}
                mode.
              </p>

              <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-emerald-200/80 bg-emerald-50/60 px-3.5 py-3 text-xs leading-relaxed text-emerald-900">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>
                  Interactive Preview simulates Shield, Unshield, Batch Payroll, and ACL checks
                  entirely in session memory with no wallet required.
                </span>
              </div>

              <div className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                <a
                  href={RABBY_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-neutral-600 hover:text-neutral-950 hover:underline"
                >
                  <span>Or try Rabby Wallet</span>
                  <ExternalLink className="h-3 w-3" />
                </a>

                <div className="flex flex-wrap items-center justify-end gap-2">
                  <Button variant="outline" size="sm" onClick={closeNoWalletPrompt}>
                    Continue in Preview
                  </Button>
                  <a
                    href={METAMASK_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[#09090B] px-3.5 text-[13px] font-semibold text-white transition-colors hover:bg-[#27272A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-accent"
                  >
                    <span>Install MetaMask</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </WalletPromptContext.Provider>
  );
}

export function useWalletPrompt() {
  const ctx = useContext(WalletPromptContext);
  if (!ctx) {
    throw new Error("useWalletPrompt must be used inside WalletPromptProvider");
  }
  return ctx;
}
