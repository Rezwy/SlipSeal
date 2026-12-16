"use client";

import { ExternalLink, Eye, Lock, X } from "lucide-react";
import { bscScanTxUrl } from "@/lib/contracts";
import { shortHex } from "@/lib/format";
import { useSessionPrivacy } from "@/lib/session-decrypt";

export function ExplorerComparisonBanner() {
  const { latestProof, dismissProof } = useSessionPrivacy();

  if (!latestProof) return null;

  return (
    <div className="mb-6 rounded-xl border border-line bg-surface p-4">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-seal-soft text-seal">
            <Lock className="h-3.5 w-3.5" />
          </span>
          <p className="text-sm font-semibold text-ink">
            {latestProof.action} confirmed on BSC Testnet
          </p>
        </div>
        <button
          type="button"
          onClick={dismissProof}
          aria-label="Dismiss transaction comparison"
          className="rounded-md p-1 text-ink-muted hover:bg-surface-subtle hover:text-ink"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg border border-brass-line bg-brass-soft/50 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-brass">What BscScan sees</span>
            <a
              href={bscScanTxUrl(latestProof.txHash)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs font-medium text-ink underline decoration-line-strong underline-offset-2 hover:text-seal"
            >
              <span>View on BscScan</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
          <p className="mt-1.5 font-mono text-xs text-ink">
            {latestProof.handle ? shortHex(latestProof.handle, 14, 10) : `tx ${shortHex(latestProof.txHash, 10, 8)}`}
          </p>
          <p className="mt-0.5 text-xs text-ink-muted">
            Opaque ciphertext handle only. No plaintext salary or balance in event logs.
          </p>
        </div>

        <div className="rounded-lg border border-seal/25 bg-seal-soft/50 p-3">
          <div className="flex items-center gap-1.5">
            <Eye className="h-3.5 w-3.5 text-seal" />
            <span className="text-xs font-medium text-seal">What you see locally</span>
          </div>
          <p className="mt-1.5 text-sm font-semibold tabular-nums text-ink">
            {latestProof.localPlaintext || "Authorized state updated"}
          </p>
          <p className="mt-0.5 text-xs text-ink-muted">{latestProof.roleNote}</p>
        </div>
      </div>
    </div>
  );
}
