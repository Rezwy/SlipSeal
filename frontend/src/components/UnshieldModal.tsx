"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { usePendingUnshield, useResumeUnshield, useUnshield } from "@zama-fhe/react-sdk";
import { Check, ExternalLink, Loader2, RefreshCw, X } from "lucide-react";
import { ADDRESSES, IS_PAYROLL_DEPLOYED, bscScanTxUrl } from "@/lib/contracts";
import { formatUsdc, friendlyError, parseUsdc, shortHex } from "@/lib/format";
import { useSessionPrivacy } from "@/lib/session-decrypt";
import { useDemoStore } from "@/lib/demo-store";
import { cn } from "@/lib/utils";

type UnshieldStep = "idle" | "submitting" | "awaiting_proof" | "finalizing" | "done";

interface UnshieldModalProps {
  open: boolean;
  onClose: () => void;
  demoMode?: boolean;
  onSuccess?: () => void;
}

export function UnshieldModal({ open, onClose, demoMode = false, onSuccess }: UnshieldModalProps) {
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

  const busy = isPending || isResuming || step === "submitting" || step === "awaiting_proof" || step === "finalizing";
  const parsedPreview = parseUsdc(amountInput);

  const resetAndClose = () => {
    setStep("idle");
    setError(null);
    setUnwrapTxHash(null);
    setFinalizeTxHash(null);
    onClose();
  };

  const handleUnshield = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsed = parseUsdc(amountInput);
    if (!parsed || parsed <= 0n) {
      setError("Enter a valid positive cUSDCMock amount.");
      return;
    }

    // Clean interactive simulation when running preview mode without deployed SlipSealPayroll
    if (demoMode && !IS_PAYROLL_DEPLOYED) {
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
        >
          <motion.div
            layout
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ type: "spring", stiffness: 360, damping: 32 }}
            className="w-full max-w-lg overflow-hidden rounded-2xl border border-line-strong bg-surface p-6"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-ink">Unshield to Public USDC</h2>
                <p className="mt-0.5 text-xs text-ink-secondary">
                  Convert confidential cUSDC to public unshielded USDCMock
                </p>
              </div>
              <button
                type="button"
                onClick={resetAndClose}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-ink-muted hover:bg-elevated hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Conversion Amount Box (matches 03-employee-vault-unshield-modal.jpg) */}
            <div className="mt-5 rounded-xl border border-line bg-muted-surface p-4">
              <label
                htmlFor="unshield-amount"
                className="text-[11px] font-medium uppercase tracking-wider text-ink-muted"
              >
                Conversion Amount
              </label>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <input
                  id="unshield-amount"
                  type="text"
                  inputMode="decimal"
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  disabled={busy || step === "done"}
                  placeholder="1500"
                  className="w-32 rounded-lg border border-line bg-surface px-2.5 py-1.5 font-mono text-base font-medium tabular-nums text-ink outline-none focus:border-gold disabled:opacity-70"
                />
                <span className="font-mono text-sm text-ink-secondary">cUSDC</span>
                <span className="text-ink-muted">→</span>
                <span className="font-mono text-sm font-medium tabular-nums text-ink">
                  {parsedPreview ? formatUsdc(parsedPreview) : "0.00"} USDCMock
                </span>
                <span className="font-mono text-xs text-ink-muted">(1:1)</span>
              </div>
            </div>

            {/* Pending unwrap recovery */}
            {!demoMode && pendingUnshield && step === "idle" && (
              <div className="mt-4 rounded-xl border border-pending-text/30 bg-pending-bg p-3.5">
                <p className="text-xs font-semibold text-pending-text">Pending unwrap detected</p>
                <p className="mt-0.5 text-xs text-ink-secondary">
                  Resume step 2 to complete your interrupted USDCMock withdrawal.
                </p>
                <button
                  type="button"
                  onClick={handleResume}
                  disabled={busy}
                  className="mt-2.5 inline-flex h-8 items-center gap-1.5 rounded-lg bg-pending-text px-3 text-xs font-semibold text-canvas"
                >
                  <RefreshCw className={cn("h-3.5 w-3.5", isResuming && "animate-spin")} />
                  <span>Resume Finalization</span>
                </button>
              </div>
            )}

            {/* Vertical 2-Step Progress Stepper */}
            <div className="relative mt-5 space-y-5 pl-1">
              {/* Vertical connector line */}
              <div
                aria-hidden="true"
                className={cn(
                  "absolute left-[17px] top-6 h-10 w-[2px] transition-colors",
                  step1Done ? "bg-emerald-500/60" : "bg-line-strong",
                )}
              />

              {/* Step 1 */}
              <div className="relative flex items-start gap-3.5">
                <span
                  className={cn(
                    "relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition-colors",
                    step1Done
                      ? "border-emerald-400 bg-emerald-500 text-canvas"
                      : step === "submitting"
                        ? "border-pending-text bg-pending-bg text-pending-text"
                        : "border-line-strong bg-muted-surface text-ink-muted",
                  )}
                >
                  {step1Done ? (
                    <Check className="h-4 w-4 stroke-[2.5]" />
                  ) : step === "submitting" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <span className="font-mono text-xs">1</span>
                  )}
                </span>
                <div className="min-w-0 flex-1 pt-0.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-medium text-ink">
                      Request Unwrap (<code className="font-mono text-xs">unwrap</code>)
                    </p>
                    {step1Done && (
                      <span className="unsealed-badge rounded-full px-2 py-0.5 text-[11px] font-medium">
                        Completed
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 font-mono text-xs text-ink-muted">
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
                    "relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition-colors",
                    step2Done
                      ? "border-emerald-400 bg-emerald-500 text-canvas"
                      : step2Active
                        ? "border-pending-text bg-pending-bg text-pending-text"
                        : "border-line-strong bg-muted-surface text-ink-muted",
                  )}
                >
                  {step2Done ? (
                    <Check className="h-4 w-4 stroke-[2.5]" />
                  ) : step2Active ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <span className="font-mono text-xs">2</span>
                  )}
                </span>
                <div className="min-w-0 flex-1 pt-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-medium text-ink">
                      Gateway Decryption &amp; Finalize
                    </p>
                    {step2Active && (
                      <span className="pending-badge animate-pulse rounded-full px-2.5 py-0.5 text-[11px] font-medium">
                        Gateway Decryption Pending
                      </span>
                    )}
                    {step2Done && (
                      <span className="unsealed-badge rounded-full px-2.5 py-0.5 text-[11px] font-medium">
                        Confirmed 1:1
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-ink-secondary">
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
                      className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-unsealed-text hover:underline"
                    >
                      <span>View on BscScan</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </div>
            </div>

            <p className="mt-5 border-t border-line pt-4 text-xs text-ink-muted">
              FHE decryption proof is validated by decentralized threshold key-shares.
            </p>

            {error && (
              <p className="mt-3 rounded-lg border border-danger-text/30 bg-danger-bg px-3 py-2 text-xs text-danger-text">
                {error}
              </p>
            )}

            {/* Footer */}
            <div className="mt-5 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={resetAndClose}
                className="h-10 rounded-lg border border-line-strong bg-elevated px-4 text-xs font-medium text-ink-secondary hover:text-ink"
              >
                {step === "done" ? "Close" : "Cancel"}
              </button>

              {step === "done" ? (
                <button
                  type="button"
                  onClick={resetAndClose}
                  className="h-10 rounded-lg bg-gold px-5 text-xs font-semibold text-on-gold hover:bg-gold-hover"
                >
                  Done
                </button>
              ) : (
                <form onSubmit={handleUnshield}>
                  <button
                    type="submit"
                    disabled={busy}
                    className={cn(
                      "inline-flex h-10 items-center gap-2 rounded-lg px-5 text-xs font-semibold transition-colors",
                      busy
                        ? "border border-gold/30 bg-gold-tint text-gold"
                        : "bg-gold text-on-gold hover:bg-gold-hover",
                    )}
                  >
                    {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    <span>
                      {busy ? "Processing FHE Proof…" : "Start Unshield"}
                    </span>
                  </button>
                </form>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
