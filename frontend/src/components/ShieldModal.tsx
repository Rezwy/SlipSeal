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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-xl border border-line-strong bg-surface p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-gold/25 bg-gold-tint text-gold">
              <Shield className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-ink">Shield USDCMock</h2>
              <p className="text-xs text-ink-secondary">
                Wrap public ERC-20 into encrypted cUSDCMock (1:1)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-ink-muted hover:bg-elevated hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="shield-amount" className="font-medium text-ink-secondary">
                Amount to shield
              </label>
              {publicBalance !== undefined && (
                <button
                  type="button"
                  onClick={() => setAmountInput((Number(publicBalance) / 1e6).toString())}
                  className="font-mono text-gold hover:underline"
                >
                  Max: {formatUsdc(publicBalance)}
                </button>
              )}
            </div>
            <div className="mt-1.5 flex h-10 items-center rounded-lg border border-line bg-muted-surface px-3 focus-within:border-gold">
              <input
                id="shield-amount"
                type="text"
                inputMode="decimal"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                placeholder="1000"
                className="w-full bg-transparent font-mono text-sm tabular-nums text-ink outline-none placeholder:text-ink-muted"
              />
              <span className="font-mono text-xs text-ink-muted">USDCMock</span>
            </div>
          </div>

          <p className="rounded-lg border border-line bg-muted-surface px-3 py-2.5 text-xs leading-relaxed text-ink-secondary">
            Wallet will prompt to approve USDCMock spending (if needed), then confirm the 1:1 wrap
            into confidential cUSDCMock.
          </p>

          {error && (
            <p className="rounded-lg border border-danger-text/30 bg-danger-bg px-3 py-2 text-xs text-danger-text">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="h-10 rounded-lg border border-line bg-elevated px-4 text-xs font-medium text-ink-secondary hover:border-line-strong hover:text-ink"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-gold px-4 text-xs font-semibold text-on-gold hover:bg-gold-hover disabled:opacity-60"
            >
              {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{isPending ? "Confirming…" : "Shield USDCMock"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
