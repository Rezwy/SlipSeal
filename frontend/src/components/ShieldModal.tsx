"use client";

import { useState } from "react";
import { useShield } from "@zama-fhe/react-sdk";
import { Loader2, Shield, X } from "lucide-react";
import { ADDRESSES } from "@/lib/contracts";
import { formatUsdc, friendlyError, parseUsdc } from "@/lib/format";
import { useSessionPrivacy } from "@/lib/session-decrypt";

interface ShieldModalProps {
  open: boolean;
  onClose: () => void;
  publicBalance?: bigint;
  onSuccess?: () => void;
}

export function ShieldModal({ open, onClose, publicBalance, onSuccess }: ShieldModalProps) {
  const { mutateAsync: shield, isPending } = useShield({ address: ADDRESSES.cusdcMock });
  const { recordProof } = useSessionPrivacy();
  const [amountInput, setAmountInput] = useState("1000");
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsed = parseUsdc(amountInput);
    if (!parsed || parsed <= 0n) {
      setError("Enter a valid positive USDCMock amount (up to 6 decimals).");
      return;
    }
    try {
      const result = await shield({ amount: parsed });
      recordProof({
        action: "Shield USDCMock to cUSDCMock",
        txHash: result.txHash,
        localPlaintext: `${formatUsdc(parsed)} cUSDCMock`,
        roleNote: "Wrapped 1:1 into your encrypted ERC-7984 balance.",
      });
      onSuccess?.();
      onClose();
    } catch (err) {
      setError(friendlyError(err));
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4">
      <div className="w-full max-w-md rounded-2xl border border-line bg-surface p-6 shadow-lg">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-seal-soft text-seal">
              <Shield className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-ink">Shield USDCMock</h2>
              <p className="text-xs text-ink-muted">Wrap public ERC-20 into confidential cUSDCMock (1:1)</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-md p-1 text-ink-muted hover:bg-surface-subtle hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="shield-amount" className="font-medium text-ink">
                Amount to shield
              </label>
              {publicBalance !== undefined && (
                <button
                  type="button"
                  onClick={() => setAmountInput((Number(publicBalance) / 1e6).toString())}
                  className="text-seal hover:underline"
                >
                  Available: {formatUsdc(publicBalance)} USDCMock
                </button>
              )}
            </div>
            <div className="mt-1.5 flex items-center rounded-lg border border-line bg-canvas px-3 focus-within:border-seal">
              <input
                id="shield-amount"
                type="text"
                inputMode="decimal"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                placeholder="1000"
                className="w-full bg-transparent py-2.5 text-sm font-medium tabular-nums text-ink outline-none"
              />
              <span className="text-xs font-medium text-ink-muted">USDCMock</span>
            </div>
          </div>

          <p className="rounded-lg bg-surface-subtle px-3 py-2 text-xs text-ink-muted">
            Your wallet may prompt twice: first to approve USDCMock spending, then to wrap into encrypted cUSDCMock.
          </p>

          {error && (
            <p className="rounded-lg border border-danger/20 bg-danger-soft px-3 py-2 text-xs text-danger">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-line px-4 py-2 text-xs font-medium text-ink-muted hover:bg-surface-subtle hover:text-ink"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex items-center gap-2 rounded-lg bg-seal px-4 py-2 text-xs font-medium text-white hover:bg-seal-hover disabled:opacity-60"
            >
              {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{isPending ? "Shielding…" : "Shield USDCMock"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
