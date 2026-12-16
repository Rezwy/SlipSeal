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
  const { mutateAsync: resumeUnshield, isPending: isResuming } = useResumeUnshield(ADDRESSES.cusdcMock);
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

  const step1Done = Boolean(unwrapTxHash) || step === "awaiting_proof" || step === "finalizing" || step === "done";
  const step2Done = step === "done";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4">
      <div className="w-full max-w-md rounded-2xl border border-line bg-surface p-6 shadow-lg">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-seal-soft text-seal">
              <ArrowDownToLine className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-ink">Unshield to public USDC</h2>
              <p className="text-xs text-ink-muted">Two-step unwrap via Zama KMS decryption proof</p>
            </div>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label="Close modal"
            className="rounded-md p-1 text-ink-muted hover:bg-surface-subtle hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Recovery banner if an earlier unwrap was interrupted */}
        {pendingUnshield && step === "idle" && (
          <div className="mt-4 rounded-xl border border-brass-line bg-brass-soft/60 p-3.5">
            <p className="text-xs font-semibold text-ink">Pending unwrap found</p>
            <p className="mt-0.5 text-xs text-ink-muted">
              An earlier unwrap request is waiting for finalization. Resume step 2 to receive USDCMock.
            </p>
            <button
              type="button"
              onClick={handleResume}
              disabled={busy}
              className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg bg-brass px-3 py-1.5 text-xs font-medium text-white hover:opacity-90 disabled:opacity-60"
            >
              <RefreshCw className={cn("h-3.5 w-3.5", isResuming && "animate-spin")} />
              <span>Resume finalization</span>
            </button>
          </div>
        )}

        {/* 2-Step Tracker */}
        <ol className="mt-5 space-y-2.5">
          <li
            className={cn(
              "rounded-xl border p-3.5",
              step1Done ? "border-seal/30 bg-seal-soft/50" : step === "submitting" ? "border-brass-line bg-brass-soft/40" : "border-line bg-canvas",
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                {step1Done ? (
                  <CheckCircle2 className="h-4 w-4 text-seal" />
                ) : step === "submitting" ? (
                  <Loader2 className="h-4 w-4 animate-spin text-brass" />
                ) : (
                  <span className="flex h-4 w-4 items-center justify-center rounded-full border border-line-strong text-[10px] font-semibold text-ink-muted">
                    1
                  </span>
                )}
                <span className="text-xs font-semibold text-ink">Submit unwrap request</span>
              </div>
              {unwrapTxHash && (
                <a
                  href={bscScanTxUrl(unwrapTxHash)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-seal hover:underline"
                >
                  <span>Tx</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
            <p className="mt-1 pl-6 text-xs text-ink-muted">
              Burns encrypted cUSDCMock and emits an unwrap handle for KMS verification.
            </p>
          </li>

          <li
            className={cn(
              "rounded-xl border p-3.5",
              step2Done
                ? "border-seal/30 bg-seal-soft/50"
                : step === "awaiting_proof" || step === "finalizing"
                  ? "border-brass-line bg-brass-soft/40"
                  : "border-line bg-canvas",
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                {step2Done ? (
                  <CheckCircle2 className="h-4 w-4 text-seal" />
                ) : step === "awaiting_proof" || step === "finalizing" ? (
                  <Loader2 className="h-4 w-4 animate-spin text-brass" />
                ) : (
                  <span className="flex h-4 w-4 items-center justify-center rounded-full border border-line-strong text-[10px] font-semibold text-ink-muted">
                    2
                  </span>
                )}
                <span className="text-xs font-semibold text-ink">
                  {step === "awaiting_proof"
                    ? "Waiting for KMS decryption proof…"
                    : step === "finalizing"
                      ? "Finalizing USDCMock payout…"
                      : "Gateway decryption & finalize"}
                </span>
              </div>
              {finalizeTxHash && (
                <a
                  href={bscScanTxUrl(finalizeTxHash)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-seal hover:underline"
                >
                  <span>Tx</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
            <p className="mt-1 pl-6 text-xs text-ink-muted">
              Verifies the cryptographic proof on-chain and transfers USDCMock 1:1 to your wallet.
            </p>
          </li>
        </ol>

        {step === "done" ? (
          <div className="mt-5 flex justify-end">
            <button
              type="button"
              onClick={resetAndClose}
              className="rounded-lg bg-seal px-4 py-2 text-xs font-medium text-white hover:bg-seal-hover"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleUnshield} className="mt-5 space-y-4">
            <div>
              <label htmlFor="unshield-amount" className="text-xs font-medium text-ink">
                Amount to unshield
              </label>
              <div className="mt-1.5 flex items-center rounded-lg border border-line bg-canvas px-3 focus-within:border-seal">
                <input
                  id="unshield-amount"
                  type="text"
                  inputMode="decimal"
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  placeholder="500"
                  disabled={busy}
                  className="w-full bg-transparent py-2.5 text-sm font-medium tabular-nums text-ink outline-none disabled:opacity-50"
                />
                <span className="text-xs font-medium text-ink-muted">cUSDCMock</span>
              </div>
              <p className="mt-1 text-xs text-ink-muted">
                Unshielded amounts become publicly visible as standard USDCMock ERC-20 transfers.
              </p>
            </div>

            {error && (
              <p className="rounded-lg border border-danger/20 bg-danger-soft px-3 py-2 text-xs text-danger">
                {error}
              </p>
            )}

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={resetAndClose}
                className="rounded-lg border border-line px-4 py-2 text-xs font-medium text-ink-muted hover:bg-surface-subtle hover:text-ink"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-2 rounded-lg bg-seal px-4 py-2 text-xs font-medium text-white hover:bg-seal-hover disabled:opacity-60"
              >
                {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{busy ? "Processing…" : "Start unshield"}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
