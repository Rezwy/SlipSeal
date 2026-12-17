"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  LockOpen,
  ShieldAlert,
  X,
} from "lucide-react";
import { bscScanTxUrl } from "@/lib/contracts";
import { shortHex } from "@/lib/format";
import { useSessionPrivacy } from "@/lib/session-decrypt";
import { BorderBeam } from "@/components/magicui/border-beam";
import { NumberTicker } from "@/components/magicui/number-ticker";
import { cn } from "@/lib/utils";

type Perspective = "employee" | "auditor" | "stranger";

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
  showPerspectiveSwitch?: boolean;
}

const PERSPECTIVES: { id: Perspective; label: string }[] = [
  { id: "employee", label: "Employee (Elena)" },
  { id: "auditor", label: "Auditor (Aggregate)" },
  { id: "stranger", label: "Unauthorized" },
];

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
  showPerspectiveSwitch = false,
}: ExplorerComparisonCardProps) {
  const [previewState, setPreviewState] = useState<"sealed" | "decrypting" | "unsealed">(
    defaultUnsealed ? "unsealed" : "sealed",
  );
  const [perspective, setPerspective] = useState<Perspective>("employee");

  const isInteractive = interactiveAmount !== undefined;

  const toggleUnseal = () => {
    if (previewState === "unsealed") {
      setPreviewState("sealed");
      return;
    }
    setPreviewState("decrypting");
    window.setTimeout(() => setPreviewState("unsealed"), 520);
  };

  const switchPerspective = (next: Perspective) => {
    if (next === perspective) return;
    setPerspective(next);
    setPreviewState("decrypting");
    window.setTimeout(() => setPreviewState("unsealed"), 420);
  };

  const activeAmount = perspective === "auditor" ? 27200 : interactiveAmount ?? 4500;
  const isDenied = isInteractive && perspective === "stranger" && previewState === "unsealed";

  return (
    <div className="hero-frame relative rounded-2xl p-5 sm:p-6">
      {showPerspectiveSwitch && (
        <>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -left-[5px] -top-[5px] select-none font-mono text-xs leading-none text-line-strong"
          >
            +
          </span>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -right-[5px] -top-[5px] select-none font-mono text-xs leading-none text-line-strong"
          >
            +
          </span>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-[5px] -left-[5px] select-none font-mono text-xs leading-none text-line-strong"
          >
            +
          </span>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-[5px] -right-[5px] select-none font-mono text-xs leading-none text-line-strong"
          >
            +
          </span>
        </>
      )}

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-ink-secondary">
          <span className="flex h-6 w-6 items-center justify-center rounded-md border border-line bg-elevated text-ink-muted">
            <Lock className="h-3 w-3" />
          </span>
          <span>{title}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {showPerspectiveSwitch && isInteractive && (
            <div
              className="inline-flex rounded-lg border border-line bg-elevated p-0.5"
              role="tablist"
              aria-label="Viewer ACL role"
            >
              {PERSPECTIVES.map((item) => {
                const selected = perspective === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => switchPerspective(item.id)}
                    className={cn(
                      "rounded-md px-2.5 py-1 text-[11px] font-medium transition-all",
                      selected
                        ? "bg-surface text-ink shadow-xs"
                        : "text-ink-muted hover:text-ink",
                    )}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          )}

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
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {/* Left: Public Explorer · BscScan (#FAFAFA monochrome muted) */}
        <div className="overflow-hidden rounded-xl border border-line bg-elevated">
          <div className="flex items-center justify-between border-b border-line bg-muted-surface/70 px-4 py-2.5">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-ink-muted/60" />
              <span className="text-xs font-semibold text-ink">Public Explorer · BscScan</span>
            </div>
            {txUrl ? (
              <a
                href={txUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-md border border-line bg-surface px-2 py-0.5 font-mono text-[11px] text-ink-secondary transition-colors hover:text-ink"
                title={txLabel}
              >
                <span>Chain 97</span>
                <ExternalLink className="h-2.5 w-2.5" />
              </a>
            ) : (
              <span className="font-mono text-[11px] text-ink-muted">Chain 97</span>
            )}
          </div>

          <div className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-xs text-ink-secondary">
                {shortHex(handle, 6, 4)} · Amount Hidden
              </span>
              <span className="sealed-badge inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium">
                <Lock className="h-2.5 w-2.5" />
                <span>Sealed</span>
              </span>
            </div>

            <div className="mt-4 rounded-lg border border-line bg-surface/80 px-3 py-2 font-mono text-[11px] leading-relaxed text-ink-muted">
              <div>event PayrollExecuted(orgId=1, period=4)</div>
              <div className="truncate text-ink-secondary">
                handle: {shortHex(handle, 14, 10)}
              </div>
            </div>

            <dl className="mt-4 space-y-2 border-t border-line pt-3.5 font-mono text-xs">
              <div className="flex items-center justify-between gap-4">
                <dt className="text-ink-muted">TxHash</dt>
                <dd className="text-ink-secondary">{shortHex(txHash, 6, 4)}</dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-ink-muted">Value</dt>
                <dd className="text-ink-secondary">[Encrypted euint64]</dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-ink-muted">Gas Fees</dt>
                <dd className="tabular-nums text-ink-secondary">0.0012 tBNB</dd>
              </div>
            </dl>
          </div>
        </div>

        {/* Right: SlipSeal Authorized View (#FFFFFF + Emerald border + BorderBeam) */}
        <div
          className={cn(
            "relative overflow-hidden rounded-xl border bg-surface",
            isDenied ? "border-danger-border" : "border-unsealed-border",
          )}
        >
          <BorderBeam
            size={135}
            duration={6.5}
            colorFrom={isDenied ? "#E11D48" : "#10B981"}
            colorTo={isDenied ? "#FB7185" : "#34D399"}
            borderWidth={1.75}
          />

          <div className="relative z-10 flex items-center justify-between border-b border-line/80 bg-elevated/60 px-4 py-2.5">
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  "h-2 w-2 rounded-full",
                  isDenied ? "bg-danger-text" : "bg-emerald-beam",
                )}
              />
              <span
                className={cn(
                  "text-xs font-semibold",
                  isDenied ? "text-danger-text" : "text-emerald-accent",
                )}
              >
                {perspective === "stranger" && isInteractive
                  ? "Unauthorized Wallet View"
                  : perspective === "auditor" && isInteractive
                    ? "Auditor Selective View"
                    : "SlipSeal Authorized View"}
              </span>
            </div>

            {isInteractive && (
              <button
                type="button"
                onClick={toggleUnseal}
                disabled={previewState === "decrypting"}
                className="inline-flex h-6 items-center gap-1 rounded-md border border-line bg-surface px-2 text-[11px] font-medium text-ink transition-colors hover:bg-muted-surface disabled:opacity-60"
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
                    ? "Checking…"
                    : previewState === "unsealed"
                      ? "Hide"
                      : "Unseal"}
                </span>
              </button>
            )}
          </div>

          <div className="relative z-10 p-5">
            <div className="flex min-h-[42px] flex-wrap items-center justify-between gap-2">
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
                    <span>Verifying EIP-712 &amp; FHEVM ACL…</span>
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
                ) : isDenied ? (
                  <motion.div
                    key="denied"
                    initial={{ opacity: 0, y: 2 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -2 }}
                    className="flex w-full flex-wrap items-center justify-between gap-2"
                  >
                    <span className="font-mono text-xl font-semibold tracking-tight text-danger-text">
                      •••••• Access Denied
                    </span>
                    <span className="danger-badge inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium">
                      <ShieldAlert className="h-3 w-3" />
                      <span>ACL Blocked</span>
                    </span>
                  </motion.div>
                ) : (
                  <motion.div
                    key={`uns-${perspective}`}
                    initial={{ opacity: 0, y: 2 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -2 }}
                    className="flex w-full flex-wrap items-center justify-between gap-2"
                  >
                    <span className="font-mono text-2xl font-semibold tracking-tight text-emerald-accent sm:text-[26px]">
                      {isInteractive ? (
                        <NumberTicker
                          value={activeAmount}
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

            {isInteractive ? (
              <dl className="mt-4 space-y-2 border-t border-line pt-3.5 text-xs">
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-ink-muted">
                    {perspective === "auditor" ? "Scope" : "Recipient"}
                  </dt>
                  <dd className="font-medium text-ink">
                    {perspective === "stranger"
                      ? "Any Non-ACL Address"
                      : perspective === "auditor"
                        ? "Period #4 Aggregate Total (5 members)"
                        : recipientLabel}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-ink-muted">
                    {perspective === "auditor" ? "Individual Salaries" : "Breakdown"}
                  </dt>
                  <dd className="font-mono text-ink-secondary">
                    {perspective === "stranger"
                      ? "Ciphertext only (No FHE.allow)"
                      : perspective === "auditor"
                        ? "Sealed from Auditor"
                        : departmentLabel
                          ? `Base $4,250 · Bonus $250 · ${departmentLabel}`
                          : "Base $4,250 · Bonus $250"}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-ink-muted">Status</dt>
                  <dd
                    className={cn(
                      "font-medium",
                      isDenied ? "text-danger-text" : "text-emerald-accent",
                    )}
                  >
                    {isDenied
                      ? "Rejected by Zama ACL"
                      : perspective === "auditor"
                        ? "Aggregate Verified · Zero Individual Leak"
                        : statusLabel ?? "Fully Disbursed · Confirmed"}
                  </dd>
                </div>
              </dl>
            ) : recipientLabel || departmentLabel || statusLabel ? (
              <dl className="mt-4 space-y-2 border-t border-line pt-3.5 text-xs">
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
              <p className="mt-4 border-t border-line pt-3.5 text-xs text-ink-secondary">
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
