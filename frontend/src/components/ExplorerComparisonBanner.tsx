"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ExternalLink, Eye, EyeOff, Loader2, Lock, LockOpen, X } from "lucide-react";
import { bscScanTxUrl } from "@/lib/contracts";
import { shortHex } from "@/lib/format";
import { useSessionPrivacy } from "@/lib/session-decrypt";
import { BorderBeam } from "@/components/magicui/border-beam";
import { NumberTicker } from "@/components/magicui/number-ticker";

interface ExplorerComparisonCardProps {
  title?: string;
  handle: string;
  txHash?: string;
  txUrl?: string;
  txLabel?: string;
  authorizedValue: string;
  interactiveAmount?: number;
  recipientLabel?: string;
  departmentLabel?: string;
  statusLabel?: string;
  roleNote?: string;
  onDismiss?: () => void;
  defaultUnsealed?: boolean;
}

export function ExplorerComparisonCard({
  title = "What BscScan sees vs what you see",
  handle,
  txHash = "0x8a1c72f40b93e5d1a6c2f08e4b91d73c5e0a8f12b4c6d9e0f1a2b3c4d5e690ef",
  txUrl,
  txLabel = "View on BscScan",
  authorizedValue,
  interactiveAmount,
  recipientLabel,
  departmentLabel,
  statusLabel,
  roleNote,
  onDismiss,
  defaultUnsealed = true,
}: ExplorerComparisonCardProps) {
  const [previewState, setPreviewState] = useState<"sealed" | "decrypting" | "unsealed">(
    defaultUnsealed ? "unsealed" : "sealed",
  );

  const isInteractive = interactiveAmount !== undefined;

  const toggleUnseal = () => {
    if (previewState === "unsealed") {
      setPreviewState("sealed");
      return;
    }
    setPreviewState("decrypting");
    window.setTimeout(() => setPreviewState("unsealed"), 580);
  };

  return (
    <div className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="mx-auto flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-ink-secondary">
          <Lock className="h-3.5 w-3.5 text-ink-muted" />
          <span>{title}</span>
        </div>
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss comparison card"
            className="rounded-lg p-1 text-ink-muted hover:bg-muted-surface hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {/* Left: Public Explorer · BscScan (#FAFAFA / #F4F4F5 monochrome muted) */}
        <div className="rounded-xl border border-line bg-elevated p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium text-ink">Public Explorer · BscScan</span>
            {txUrl && (
              <a
                href={txUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs text-ink-muted transition-colors hover:text-ink"
                title={txLabel}
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-xs text-ink-secondary">
              {shortHex(handle, 6, 4)} · Amount Hidden
            </span>
            <span className="sealed-badge inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium">
              <Lock className="h-2.5 w-2.5" />
              <span>Sealed</span>
            </span>
          </div>

          <dl className="mt-5 space-y-2 border-t border-line pt-4 font-mono text-xs">
            <div className="flex items-center justify-between gap-4">
              <dt className="text-ink-muted">TxHash</dt>
              <dd className="text-ink-secondary">{shortHex(txHash, 6, 4)}</dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-ink-muted">Value</dt>
              <dd className="text-ink-secondary">[Encrypted Payload]</dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-ink-muted">Gas Fees</dt>
              <dd className="tabular-nums text-ink-secondary">0.0012 tBNB</dd>
            </div>
          </dl>
        </div>

        {/* Right: SlipSeal Authorized View (#FFFFFF with subtle Emerald border + BorderBeam) */}
        <div className="relative overflow-hidden rounded-xl border border-unsealed-border bg-surface p-5">
          <BorderBeam
            size={125}
            duration={7}
            colorFrom="#10B981"
            colorTo="#34D399"
            borderWidth={1.5}
          />

          <div className="relative z-10">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-accent">
                <span>SlipSeal Authorized View</span>
              </span>
              {isInteractive && (
                <button
                  type="button"
                  onClick={toggleUnseal}
                  disabled={previewState === "decrypting"}
                  className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 text-[11px] font-medium text-ink transition-colors hover:bg-muted-surface disabled:opacity-60"
                >
                  {previewState === "decrypting" ? (
                    <Loader2 className="h-3 w-3 animate-spin text-pending-text" />
                  ) : previewState === "unsealed" ? (
                    <EyeOff className="h-3 w-3 text-ink-secondary" />
                  ) : (
                    <Eye className="h-3 w-3 text-ink-secondary" />
                  )}
                  <span>
                    {previewState === "decrypting"
                      ? "Unsealing…"
                      : previewState === "unsealed"
                        ? "Hide"
                        : "Unseal"}
                  </span>
                </button>
              )}
            </div>

            <div className="mt-3 flex min-h-[40px] flex-wrap items-center justify-between gap-2">
              <AnimatePresence mode="wait" initial={false}>
                {isInteractive && previewState === "decrypting" ? (
                  <motion.div
                    key="dec"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="pending-badge inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium"
                  >
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Signing EIP-712 permit…</span>
                  </motion.div>
                ) : isInteractive && previewState === "sealed" ? (
                  <motion.div
                    key="sld"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="flex w-full items-center justify-between gap-2"
                  >
                    <span className="font-mono text-2xl font-semibold tracking-[0.18em] text-ink-muted">
                      •••••• cUSDC
                    </span>
                    <span className="sealed-badge inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium">
                      <Lock className="h-2.5 w-2.5" />
                      <span>Sealed</span>
                    </span>
                  </motion.div>
                ) : (
                  <motion.div
                    key="uns"
                    initial={{ opacity: 0, y: 2 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -2 }}
                    className="flex w-full flex-wrap items-center justify-between gap-2"
                  >
                    <span className="font-mono text-2xl font-semibold tracking-tight text-emerald-accent sm:text-[26px]">
                      {isInteractive ? (
                        <NumberTicker
                          value={interactiveAmount}
                          prefix="$"
                          suffix=" cUSDC"
                          durationMs={320}
                        />
                      ) : (
                        authorizedValue
                      )}
                    </span>
                    <span className="unsealed-badge inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium">
                      <LockOpen className="h-3 w-3" />
                      <span>Decrypted Locally</span>
                    </span>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {recipientLabel || departmentLabel || statusLabel ? (
              <dl className="mt-5 space-y-2 border-t border-line pt-4 text-xs">
                {recipientLabel && (
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-ink-muted">Recipient</dt>
                    <dd className="font-medium text-ink">{recipientLabel}</dd>
                  </div>
                )}
                {departmentLabel && (
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-ink-muted">Department</dt>
                    <dd className="text-ink-secondary">{departmentLabel}</dd>
                  </div>
                )}
                {statusLabel && (
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-ink-muted">Status</dt>
                    <dd className="font-medium text-emerald-accent">{statusLabel}</dd>
                  </div>
                )}
              </dl>
            ) : (
              <p className="mt-5 border-t border-line pt-4 text-xs text-ink-secondary">
                {roleNote}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function ExplorerComparisonBanner() {
  const { latestProof, dismissProof } = useSessionPrivacy();

  if (!latestProof) return null;

  return (
    <div className="mb-6">
      <ExplorerComparisonCard
        title={`${latestProof.action} confirmed on BSC Testnet`}
        handle={latestProof.handle ?? latestProof.txHash}
        txHash={latestProof.txHash}
        txUrl={bscScanTxUrl(latestProof.txHash)}
        authorizedValue={latestProof.localPlaintext || "Authorized state updated"}
        roleNote={latestProof.roleNote}
        onDismiss={dismissProof}
      />
    </div>
  );
}
