"use client";

import { useState } from "react";
import { usePendingUnshield, useResumeUnshield, useUnshield } from "@zama-fhe/react-sdk";
import { ArrowDownToLine, CheckCircle2, ExternalLink, Loader2, RefreshCw, X } from "lucide-react";
import { ADDRESSES, bscScanTxUrl } from "@/lib/contracts";
import { formatUsdc, friendlyError, parseUsdc } from "@/lib/format";
import { useSessionPrivacy } from "@/lib/session-decrypt";
import { cn } from "@/lib/utils";

type UnshieldStep = "idle" | "submitting" | "awaiting_proof" | "finalizing" | "done";

interface UnshieldModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export function UnshieldModal({ open, onClose, onSuccess }: UnshieldModalProps) {
  const { mutateAsync: unshield, isPending } = useUnshield(ADDRESSES.cusdcMock);
  const { mutateAsync: resumeUnshield, isPending: isResuming } = useResumeUnshield(
    ADDRESSES.cusdcMock,
  );
  const { data: pendingUnshield } = usePendingUnshield(ADDRESSES.cusdcMock);
  const { recordProof } = useSessionPrivacy();

  const [amountInput, setAmountInput] = useState("");
  const [step, setStep] = useState<UnshieldStep>("idle");
  const [unwrapTxHash, setUnwrapTxHash] = useState<string | null>(null);
  const [finalizeTxHash, setFinalizeTxHash] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const busy = isPending || isResuming;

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
  const step2Done = step === "done";
  const step2Active = step === "awaiting_proof" || step === "finalizing";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-xl border border-line-strong bg-surface p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-gold/25 bg-gold-tint text-gold">
              <ArrowDownToLine className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-ink">Unshield to Public USDC</h2>
              <p className="text-xs text-ink-secondary">
                1:1 conversion via Zama KMS decryption proof
              </p>
            </div>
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

        {/* Recovery banner if an earlier unwrap was interrupted */}
        {pendingUnshield && step === "idle" && (
          <div className="mt-4 rounded-xl border border-pending-text/30 bg-pending-bg p-3.5">
            <p className="text-xs font-semibold text-pending-text">Pending unwrap detected</p>
            <p className="mt-0.5 text-xs text-ink-secondary">
              An earlier unwrap request is waiting for finalization. Resume step 2 to receive your
              USDCMock 1:1.
            </p>
            <button
              type="button"
              onClick={handleResume}
              disabled={busy}
              className="mt-2.5 inline-flex h-8 items-center gap-1.5 rounded-lg bg-pending-text px-3 text-xs font-semibold text-canvas hover:opacity-90 disabled:opacity-60"
            >
              <RefreshCw className={cn("h-3.5 w-3.5", isResuming && "animate-spin")} />
              <span>Resume finalization</span>
            </button>
          </div>
        )}

        {/* 2-Step Visual Stepper */}
        <ol className="mt-5 space-y-2.5">
          <li
            className={cn(
              "rounded-xl border p-3.5",
              step1Done
                ? "border-unsealed-border bg-unsealed-bg"
                : step === "submitting"
                  ? "border-pending-text/30 bg-pending-bg"
                  : "border-line bg-muted-surface",
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                {step1Done ? (
                  <CheckCircle2 className="h-4 w-4 text-unsealed-text" />
                ) : step === "submitting" ? (
                  <Loader2 className="h-4 w-4 animate-spin text-pending-text" />
                ) : (
                  <span className="flex h-4 w-4 items-center justify-center rounded-full border border-line-strong font-mono text-[10px] font-semibold text-ink-muted">
                    1
                  </span>
                )}
                <span className="text-xs font-semibold text-ink">
                  Step 1 — Request Unwrap (<code className="font-mono text-[11px]">unwrap</code>)
                </span>
              </div>
              {unwrapTxHash && (
                <a
                  href={bscScanTxUrl(unwrapTxHash)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-unsealed-text hover:underline"
                >
                  <span>BscScan</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
            <p className="mt-1 pl-6 text-xs text-ink-secondary">
              Waiting for wallet transaction confirmation to emit the unwrap request handle.
            </p>
          </li>

          <li
            className={cn(
              "rounded-xl border p-3.5",
              step2Done
                ? "border-unsealed-border bg-unsealed-bg"
                : step2Active
                  ? "border-pending-text/30 bg-pending-bg"
                  : "border-line bg-muted-surface",
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                {step2Done ? (
                  <CheckCircle2 className="h-4 w-4 text-unsealed-text" />
                ) : step2Active ? (
                  <Loader2 className="h-4 w-4 animate-spin text-pending-text" />
                ) : (
                  <span className="flex h-4 w-4 items-center justify-center rounded-full border border-line-strong font-mono text-[10px] font-semibold text-ink-muted">
                    2
                  </span>
                )}
                <span className="text-xs font-semibold text-ink">
                  Step 2 — Gateway Decryption &amp; Finalize
                </span>
              </div>
              {finalizeTxHash && (
                <a
                  href={bscScanTxUrl(finalizeTxHash)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-unsealed-text hover:underline"
                >
                  <span>View on BscScan</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>

            {step2Active && (
              <div className="mt-2 pl-6">
                <span className="pending-badge inline-flex animate-pulse items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium">
                  Verifying FHE decryption proof…
                </span>
              </div>
            )}

            <p className="mt-1 pl-6 text-xs text-ink-secondary">
              {step2Done
                ? "Public USDCMock transferred 1:1 to your wallet."
                : "Calls finalizeUnwrap after Zama KMS verifies the public decryption proof."}
            </p>
          </li>
        </ol>

        {step === "done" ? (
          <div className="mt-5 flex justify-end">
            <button
              type="button"
              onClick={resetAndClose}
              className="h-10 rounded-lg bg-gold px-5 text-xs font-semibold text-on-gold hover:bg-gold-hover"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleUnshield} className="mt-5 space-y-4">
            <div>
              <label htmlFor="unshield-amount" className="text-xs font-medium text-ink-secondary">
                Amount to unshield (1:1 ratio)
              </label>
              <div className="mt-1.5 flex h-10 items-center rounded-lg border border-line bg-muted-surface px-3 focus-within:border-gold">
                <input
                  id="unshield-amount"
                  type="text"
                  inputMode="decimal"
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  placeholder="500"
                  disabled={busy}
                  className="w-full bg-transparent font-mono text-sm tabular-nums text-ink outline-none placeholder:text-ink-muted disabled:opacity-50"
                />
                <span className="font-mono text-xs text-ink-muted">cUSDC</span>
              </div>
              <p className="mt-1.5 text-xs text-ink-muted">
                Unshielded amounts become public ERC-20 USDCMock transfers upon finalization.
              </p>
            </div>

            {error && (
              <p className="rounded-lg border border-danger-text/30 bg-danger-bg px-3 py-2 text-xs text-danger-text">
                {error}
              </p>
            )}

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={resetAndClose}
                className="h-10 rounded-lg border border-line bg-elevated px-4 text-xs font-medium text-ink-secondary hover:border-line-strong hover:text-ink"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-gold px-4 text-xs font-semibold text-on-gold hover:bg-gold-hover disabled:opacity-60"
              >
                {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{busy ? "Processing…" : "Start Unshield"}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
