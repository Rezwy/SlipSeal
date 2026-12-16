"use client";

import { ExternalLink, Eye, Lock, LockOpen, X } from "lucide-react";
import { bscScanTxUrl } from "@/lib/contracts";
import { shortHex } from "@/lib/format";
import { useSessionPrivacy } from "@/lib/session-decrypt";

interface ExplorerComparisonCardProps {
  title?: string;
  handle: string;
  txUrl?: string;
  txLabel?: string;
  authorizedValue: string;
  roleNote: string;
  onDismiss?: () => void;
  previewBadge?: string;
}

export function ExplorerComparisonCard({
  title,
  handle,
  txUrl,
  txLabel = "View on BscScan",
  authorizedValue,
  roleNote,
  onDismiss,
  previewBadge,
}: ExplorerComparisonCardProps) {
  return (
    <div className="rounded-xl border border-line bg-surface p-5">
      {(title || onDismiss || previewBadge) && (
        <div className="mb-4 flex items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {title && (
              <p className="text-sm font-semibold text-ink">{title}</p>
            )}
            {previewBadge && (
              <span className="sealed-badge rounded-full px-2.5 py-0.5 text-[11px] font-medium">
                {previewBadge}
              </span>
            )}
          </div>
          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Dismiss comparison card"
              className="rounded-lg p-1 text-ink-muted hover:bg-elevated hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      )}

      <div className="grid gap-3 md:grid-cols-2">
        {/* Left: Public Explorer / BscScan (#0F1522) */}
        <div className="rounded-xl border border-line bg-muted-surface p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary">
              <Eye className="h-3.5 w-3.5 text-ink-muted" />
              <span>Public on BscScan</span>
            </span>
            {txUrl && (
              <a
                href={txUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-gold hover:underline"
              >
                <span>{txLabel}</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="font-mono text-sm font-medium text-ink">
              {shortHex(handle, 12, 8)}
            </span>
            <span className="sealed-badge inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium">
              <Lock className="h-2.5 w-2.5" />
              <span>Amount Hidden</span>
            </span>
          </div>
          <p className="mt-2 text-xs text-ink-muted">
            On-chain storage and event logs expose only opaque ciphertext handles.
          </p>
        </div>

        {/* Right: SlipSeal Authorized View (Emerald tint) */}
        <div className="rounded-xl border border-unsealed-border bg-unsealed-bg p-4">
          <div className="flex items-center gap-1.5">
            <LockOpen className="h-3.5 w-3.5 text-unsealed-text" />
            <span className="text-xs font-medium text-unsealed-text">
              Only Visible to Authorized Role
            </span>
          </div>
          <p className="mt-3 font-mono text-xl font-semibold tabular-nums text-unsealed-text">
            {authorizedValue}
          </p>
          <p className="mt-2 text-xs text-ink-secondary">{roleNote}</p>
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
        txUrl={bscScanTxUrl(latestProof.txHash)}
        authorizedValue={latestProof.localPlaintext || "Authorized state updated"}
        roleNote={latestProof.roleNote}
        onDismiss={dismissProof}
      />
    </div>
  );
}
