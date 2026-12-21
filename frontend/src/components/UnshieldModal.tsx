"use client";

import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { usePendingUnshield, useResumeUnshield, useUnshield } from "@zama-fhe/react-sdk";
import { formatUnits } from "viem";
import { Check, ExternalLink, Loader2, RefreshCw, X } from "lucide-react";
import { ADDRESSES, USDC_DECIMALS, bscScanTxUrl } from "@/lib/contracts";
import { formatUsdc, friendlyError, parseUsdc, shortHex } from "@/lib/format";
import { useSessionPrivacy } from "@/lib/session-decrypt";
import { useDemoStore } from "@/lib/demo-store";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type UnshieldStep = "idle" | "submitting" | "awaiting_proof" | "finalizing" | "done";

interface UnshieldModalProps {
  open: boolean;
  onClose: () => void;
  availableBalance?: bigint;
  demoMode?: boolean;
  onSuccess?: () => void;
}

export function UnshieldModal({
  open,
  onClose,
  availableBalance,
  demoMode = false,
  onSuccess,
}: UnshieldModalProps) {
  const { mutateAsync: unshield, isPending } = useUnshield(ADDRESSES.cusdcMock);
  const { mutateAsync: resumeUnshield, isPending: isResuming } = useResumeUnshield(
    ADDRESSES.cusdcMock,
  );
  const { data: pendingUnshield } = usePendingUnshield(ADDRESSES.cusdcMock);
  const { recordProof } = useSessionPrivacy();
  const demo = useDemoStore();

  const [amountInput, setAmountInput] = useState("1500");
  const [step, setStep] = useState<UnshieldStep>("idle");
  const [unwrapTxHash, setUnwrapTxHash] = useState<string | null>(null);
  const [finalizeTxHash, setFinalizeTxHash] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const busy =
    isPending ||
    isResuming ||
    step === "submitting" ||
    step === "awaiting_proof" ||
    step === "finalizing";
  const effectiveBalance = availableBalance ?? (demoMode ? demo.employeeBalance : undefined);
  const trimmedInput = amountInput.trim();
  const parsedPreview = parseUsdc(amountInput);

  const inlineValidationError = (() => {
    if (step !== "idle" || !trimmedInput) return null;
    if (parsedPreview === null || parsedPreview <= 0n) {
      return "Enter a valid positive cUSDCMock amount (up to 6 decimals).";
    }
    if (effectiveBalance !== undefined && parsedPreview > effectiveBalance) {
      return `Amount exceeds available cUSDCMock balance (Max: ${formatUsdc(effectiveBalance)} cUSDC).`;
    }
    return null;
  })();

  const displayedError = error ?? inlineValidationError;
  const canSubmit =
    !busy &&
    Boolean(trimmedInput) &&
    parsedPreview !== null &&
    parsedPreview > 0n &&
    (effectiveBalance === undefined || parsedPreview <= effectiveBalance);

  const resetAndClose = useCallback(() => {
    setStep("idle");
    setError(null);
    setUnwrapTxHash(null);
    setFinalizeTxHash(null);
    onClose();
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) resetAndClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [busy, open, resetAndClose]);

  const handleUnshield = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsed = parseUsdc(amountInput);
    if (!parsed || parsed <= 0n) {
      setError("Enter a valid positive cUSDCMock amount (up to 6 decimals).");
      return;
    }
    if (effectiveBalance !== undefined && parsed > effectiveBalance) {
      setError(
        `Amount exceeds available cUSDCMock balance (Max: ${formatUsdc(effectiveBalance)} cUSDC).`,
      );
      return;
    }

    if (demoMode) {
      setStep("submitting");
      window.setTimeout(() => {
        setUnwrapTxHash("0x4a9d81c2e7f03b6512a94c8e0f1d3b5a7c9e2f4b6d8a0c2e4f6a8b0c2d4ef28c");
        setStep("awaiting_proof");
        window.setTimeout(() => {
          setStep("finalizing");
          window.setTimeout(() => {
            const finalTx = "0x91e4b2c7d8a3f05619b2e4c7d8a3f05619b2e4c7d8a3f05619b2e4c7d8a381aa";
            setFinalizeTxHash(finalTx);
            demo.unshieldTokens(parsed);
            setStep("done");
            recordProof({
              action: "Unshield cUSDCMock to USDCMock (Preview)",
              txHash: finalTx,
              localPlaintext: `${formatUsdc(parsed)} USDCMock`,
              roleNote: "Simulated 1:1 unshield completion in Interactive Preview mode.",
            });
            onSuccess?.();
          }, 900);
        }, 1600);
      }, 750);
      return;
    }

    setStep("submitting");
    try {
      const result = await unshield({
        amount: parsed,
        skipBalanceCheck: false,
        onUnwrapSubmitted: (txHash) => {
          setUnwrapTxHash(txHash);
          setStep("awaiting_proof");
        },
        onFinalizing: () => {
          setStep("finalizing");
        },
        onFinalizeSubmitted: (txHash) => {
          setFinalizeTxHash(txHash);
        },
      });
      setFinalizeTxHash(result.txHash);
      setStep("done");
      recordProof({
        action: "Unshield cUSDCMock to USDCMock",
        txHash: result.txHash,
        localPlaintext: `${formatUsdc(parsed)} USDCMock`,
        roleNote: "Converted 1:1 to public USDCMock after KMS decryption proof verification.",
      });
      onSuccess?.();
    } catch (err) {
      setError(friendlyError(err));
      setStep("idle");
    }
  };

  const handleResume = async () => {
    if (!pendingUnshield) return;
    setError(null);
    setStep("awaiting_proof");
    try {
      const result = await resumeUnshield({
        unwrapTxHash: pendingUnshield,
        onFinalizing: () => setStep("finalizing"),
        onFinalizeSubmitted: (txHash) => setFinalizeTxHash(txHash),
      });
      setFinalizeTxHash(result.txHash);
      setStep("done");
      onSuccess?.();
    } catch (err) {
      setError(friendlyError(err));
      setStep("idle");
    }
  };

  const step1Done =
    Boolean(unwrapTxHash) || step === "awaiting_proof" || step === "finalizing" || step === "done";
  const step2Active = step === "awaiting_proof" || step === "finalizing";
  const step2Done = step === "done";

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={() => {
            if (!busy) resetAndClose();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
        >
          <motion.div
            layout
            role="dialog"
            aria-modal="true"
            aria-labelledby="unshield-modal-title"
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ type: "spring", stiffness: 360, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg overflow-hidden rounded-2xl border border-neutral-200 bg-white p-6 shadow-xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="unshield-modal-title" className="text-lg font-bold text-ink">
                  Unshield to Public USDC
                </h2>
                <p className="mt-0.5 text-sm text-ink-secondary">
                  Convert confidential cUSDC to public unshielded USDCMock
                </p>
              </div>
              <button
                type="button"
                onClick={resetAndClose}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-ink-muted hover:bg-muted-surface hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Conversion Amount Box */}
            <form
              id="unshield-form"
              onSubmit={handleUnshield}
              className="mt-5 rounded-xl border border-line-strong bg-elevated p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="unshield-amount"
                  className="text-xs font-bold uppercase tracking-wider text-ink-muted"
                >
                  Conversion Amount
                </label>
                {effectiveBalance !== undefined && step === "idle" && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setError(null);
                      setAmountInput(formatUnits(effectiveBalance, USDC_DECIMALS));
                    }}
                    className="cursor-pointer font-mono text-xs font-semibold text-emerald-accent hover:underline disabled:opacity-50"
                  >
                    Max: {formatUsdc(effectiveBalance)} cUSDC
                  </button>
                )}
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <input
                  id="unshield-amount"
                  type="text"
                  inputMode="decimal"
                  value={amountInput}
                  aria-invalid={Boolean(displayedError)}
                  onChange={(e) => {
                    setError(null);
                    setAmountInput(e.target.value);
                  }}
                  disabled={busy || step === "done"}
                  placeholder="1500"
                  className="w-36 rounded-lg border-[1.5px] border-line-strong bg-white px-3 py-1.5 font-mono text-base font-semibold tabular-nums text-ink outline-none focus:border-emerald-accent disabled:opacity-70"
                />
                <span className="font-mono text-sm font-medium text-ink-secondary">cUSDC</span>
                <span className="text-ink-muted">→</span>
                <span className="font-mono text-sm font-bold tabular-nums text-ink">
                  {parsedPreview && parsedPreview > 0n ? formatUsdc(parsedPreview) : "0.00"}{" "}
                  USDCMock
                </span>
                <span className="font-mono text-xs font-medium text-ink-muted">(1:1)</span>
              </div>
            </form>

            {/* Pending unwrap recovery */}
            {!demoMode && pendingUnshield && step === "idle" && (
              <div className="pending-surface mt-4 rounded-xl p-4">
                <p className="text-sm font-bold">Pending unwrap detected</p>
                <p className="mt-0.5 text-sm text-ink-secondary">
                  Resume step 2 to complete your interrupted USDCMock withdrawal.
                </p>
                <Button
                  size="sm"
                  onClick={handleResume}
                  disabled={busy}
                  className="mt-3 bg-[#0284C7] hover:bg-[#0369A1]"
                >
                  <RefreshCw className={cn("h-3.5 w-3.5", isResuming && "animate-spin")} />
                  <span>Resume Finalization</span>
                </Button>
              </div>
            )}

            {/* Vertical 2-Step Stepper */}
            <div className="relative mt-5 space-y-5 pl-1">
              <div
                aria-hidden="true"
                className={cn(
                  "absolute left-[17px] top-6 h-10 w-[2px] transition-colors",
                  step1Done ? "bg-emerald-beam" : "bg-line-strong",
                )}
              />

              {/* Step 1 */}
              <div className="relative flex items-start gap-3.5">
                <span
                  className={cn(
                    "relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border transition-colors",
                    step1Done
                      ? "border-emerald-accent bg-emerald-accent text-white"
                      : step === "submitting"
                        ? "border-pending-text bg-pending-bg text-pending-text"
                        : "border-line-strong bg-muted-surface text-ink-secondary",
                  )}
                >
                  {step1Done ? (
                    <Check className="h-4 w-4 stroke-[2.5]" />
                  ) : step === "submitting" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <span className="font-mono text-xs font-bold">1</span>
                  )}
                </span>
                <div className="min-w-0 flex-1 pt-0.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-ink">
                      Request Unwrap (<code className="font-mono text-xs">unwrap</code>)
                    </p>
                    {step1Done && (
                      <span className="unsealed-badge rounded-md px-2.5 py-0.5 text-xs font-semibold">
                        Completed
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 font-mono text-xs font-medium text-ink-muted">
                    {unwrapTxHash
                      ? `Completed · Tx: ${shortHex(unwrapTxHash, 6, 4)}`
                      : "Waiting for wallet transaction confirmation"}
                  </p>
                </div>
              </div>

              {/* Step 2 */}
              <div className="relative flex items-start gap-3.5">
                <span
                  className={cn(
                    "relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border transition-colors",
                    step2Done
                      ? "border-emerald-accent bg-emerald-accent text-white"
                      : step2Active
                        ? "border-pending-text bg-pending-bg text-pending-text"
                        : "border-line-strong bg-muted-surface text-ink-secondary",
                  )}
                >
                  {step2Done ? (
                    <Check className="h-4 w-4 stroke-[2.5]" />
                  ) : step2Active ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <span className="font-mono text-xs font-bold">2</span>
                  )}
                </span>
                <div className="min-w-0 flex-1 pt-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-ink">
                      Gateway Decryption &amp; Finalize
                    </p>
                    {step2Active && (
                      <span className="pending-badge animate-pulse rounded-md px-2.5 py-0.5 text-xs font-semibold">
                        Gateway Decryption Pending
                      </span>
                    )}
                    {step2Done && (
                      <span className="unsealed-badge rounded-md px-2.5 py-0.5 text-xs font-semibold">
                        Confirmed 1:1
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-sm text-ink-secondary">
                    {step2Done
                      ? "USDCMock transferred 1:1 to your wallet."
                      : step2Active
                        ? "Verifying FHE decryption proof… Estimated ~15s"
                        : "Calls finalizeUnwrap after decentralized KMS proof verification."}
                  </p>
                  {finalizeTxHash && (
                    <a
                      href={bscScanTxUrl(finalizeTxHash)}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1.5 inline-flex items-center gap-1 text-sm font-semibold text-emerald-accent hover:underline"
                    >
                      <span>View on BscScan</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              </div>
            </div>

            <p className="mt-5 border-t border-line-strong pt-4 text-xs font-medium text-ink-muted">
              FHE decryption proof is validated by decentralized threshold key-shares.
            </p>

            {displayedError && (
              <p
                role="alert"
                className="danger-badge mt-3 rounded-lg px-3.5 py-2.5 text-sm font-medium"
              >
                {displayedError}
              </p>
            )}

            <div className="mt-5 flex items-center justify-between gap-3">
              <Button variant="outline" onClick={resetAndClose} disabled={busy}>
                {step === "done" ? "Close" : "Cancel"}
              </Button>

              {step === "done" ? (
                <Button onClick={resetAndClose}>Done</Button>
              ) : (
                <Button type="submit" form="unshield-form" disabled={!canSubmit}>
                  {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>{busy ? "Processing FHE Proof…" : "Start Unshield"}</span>
                </Button>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
