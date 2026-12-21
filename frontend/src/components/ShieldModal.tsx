"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useShield } from "@zama-fhe/react-sdk";
import { formatUnits } from "viem";
import { Loader2, X } from "lucide-react";
import { CipherSplitIcon } from "@/components/SlipSealIcons";
import { ADDRESSES, USDC_DECIMALS } from "@/lib/contracts";
import { formatUsdc, friendlyError, parseUsdc } from "@/lib/format";
import { useSessionPrivacy } from "@/lib/session-decrypt";
import { useDemoStore } from "@/lib/demo-store";
import { Button } from "@/components/ui/button";

interface ShieldModalProps {
  open: boolean;
  onClose: () => void;
  publicBalance?: bigint;
  demoMode?: boolean;
  onSuccess?: () => void;
}

export function ShieldModal({
  open,
  onClose,
  publicBalance,
  demoMode = false,
  onSuccess,
}: ShieldModalProps) {
  const { mutateAsync: shield, isPending } = useShield({ address: ADDRESSES.cusdcMock });
  const { recordProof } = useSessionPrivacy();
  const demo = useDemoStore();
  const [amountInput, setAmountInput] = useState("2500");
  const [simPending, setSimPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const busy = isPending || simPending;
  const effectivePublic = publicBalance ?? (demoMode ? demo.publicUsdcBalance : undefined);

  const trimmedInput = amountInput.trim();
  const parsedAmount = parseUsdc(amountInput);
  const inlineValidationError = (() => {
    if (!trimmedInput) return null;
    if (parsedAmount === null || parsedAmount <= 0n) {
      return "Enter a valid positive USDCMock amount (up to 6 decimals).";
    }
    if (effectivePublic !== undefined && parsedAmount > effectivePublic) {
      return `Amount exceeds available balance (Max: ${formatUsdc(effectivePublic)} USDCMock).`;
    }
    return null;
  })();

  const displayedError = error ?? inlineValidationError;
  const canSubmit =
    !busy &&
    Boolean(trimmedInput) &&
    parsedAmount !== null &&
    parsedAmount > 0n &&
    (effectivePublic === undefined || parsedAmount <= effectivePublic);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [busy, onClose, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsed = parseUsdc(amountInput);
    if (!parsed || parsed <= 0n) {
      setError("Enter a valid positive USDCMock amount (up to 6 decimals).");
      return;
    }
    if (effectivePublic !== undefined && parsed > effectivePublic) {
      setError(`Amount exceeds available balance (Max: ${formatUsdc(effectivePublic)} USDCMock).`);
      return;
    }

    if (demoMode) {
      setSimPending(true);
      window.setTimeout(() => {
        demo.shieldTokens(parsed);
        recordProof({
          action: "Shield USDCMock to cUSDCMock (Preview)",
          txHash: "0x52c81a4e9d7b3f0618c2a4d8e0f1b3c5a7e9d2f4b6a8c0e2d4f6a8b0c2d477a1",
          localPlaintext: `${formatUsdc(parsed)} cUSDC`,
          roleNote: "Wrapped 1:1 into your encrypted treasury vault (Interactive Preview).",
        });
        setSimPending(false);
        onSuccess?.();
        onClose();
      }, 650);
      return;
    }

    try {
      const result = await shield({ amount: parsed });
      recordProof({
        action: "Shield USDCMock to cUSDCMock",
        txHash: result.txHash,
        localPlaintext: `${formatUsdc(parsed)} cUSDC`,
        roleNote: "Wrapped 1:1 into your encrypted ERC-7984 balance.",
      });
      onSuccess?.();
      onClose();
    } catch (err) {
      setError(friendlyError(err));
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={() => {
            if (!busy) onClose();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
        >
          <motion.div
            layout
            role="dialog"
            aria-modal="true"
            aria-labelledby="shield-modal-title"
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ type: "spring", stiffness: 360, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-6 shadow-xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="unsealed-badge inline-flex h-10 w-10 items-center justify-center rounded-lg">
                  <CipherSplitIcon className="h-5 w-5" accentColor="#A7F3D0" />
                </span>
                <div>
                  <h2 id="shield-modal-title" className="text-lg font-bold text-ink">
                    Shield USDCMock
                  </h2>
                  <p className="text-sm text-ink-secondary">
                    Wrap public ERC-20 into confidential cUSDCMock (1:1)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-ink-muted hover:bg-muted-surface hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <div className="flex items-center justify-between text-sm">
                  <label htmlFor="shield-amount" className="font-semibold text-ink-secondary">
                    Amount to shield
                  </label>
                  {effectivePublic !== undefined && (
                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        setAmountInput(formatUnits(effectivePublic, USDC_DECIMALS));
                      }}
                      className="cursor-pointer font-mono text-xs font-semibold text-emerald-accent hover:underline"
                    >
                      Max: {formatUsdc(effectivePublic)}
                    </button>
                  )}
                </div>
                <div className="mt-1.5 flex h-11 items-center rounded-lg border-[1.5px] border-line-strong bg-elevated px-3.5 focus-within:border-emerald-accent">
                  <input
                    id="shield-amount"
                    type="text"
                    inputMode="decimal"
                    value={amountInput}
                    aria-invalid={Boolean(displayedError)}
                    onChange={(e) => {
                      setError(null);
                      setAmountInput(e.target.value);
                    }}
                    placeholder="2500"
                    className="w-full bg-transparent font-mono text-base font-medium tabular-nums text-ink outline-none placeholder:text-ink-muted"
                  />
                  <span className="font-mono text-xs font-semibold text-ink-muted">USDCMock</span>
                </div>
              </div>

              <p className="rounded-lg border border-line-strong bg-elevated px-3.5 py-3 text-sm leading-relaxed text-ink-secondary">
                {demoMode
                  ? "Interactive Preview: simulates a 1:1 ERC-7984 wrap into your treasury vault."
                  : "Wallet will prompt to approve USDCMock spending (if needed), then confirm the 1:1 wrap into confidential cUSDCMock."}
              </p>

              {displayedError && (
                <p
                  role="alert"
                  className="danger-badge rounded-lg px-3.5 py-2.5 text-sm font-medium"
                >
                  {displayedError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <Button variant="outline" onClick={onClose} disabled={busy}>
                  Cancel
                </Button>
                <Button type="submit" disabled={!canSubmit}>
                  {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>{busy ? "Shielding…" : "Shield USDCMock"}</span>
                </Button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
