"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ExternalLink, Loader2, Lock, LockOpen, ShieldAlert, X } from "lucide-react";
import { bscScanTxUrl } from "@/lib/contracts";
import { shortHex } from "@/lib/format";
import { useSessionPrivacy } from "@/lib/session-decrypt";
import { BorderBeam } from "@/components/magicui/border-beam";
import { DecryptedText } from "@/components/magicui/decrypted-text";
import { NumberTicker } from "@/components/magicui/number-ticker";
import { UnsealToggleButton } from "@/components/magicui/shiny-button";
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
  const reduced = useReducedMotion();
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
    window.setTimeout(() => setPreviewState("unsealed"), 460);
  };

  const switchPerspective = (next: Perspective) => {
    if (next === perspective) return;
    setPerspective(next);
    setPreviewState("decrypting");
    window.setTimeout(() => setPreviewState("unsealed"), 360);
  };

  const activeAmount = perspective === "auditor" ? 27200 : interactiveAmount ?? 4500;
  const isDenied = isInteractive && perspective === "stranger" && previewState === "unsealed";

  return (
    <div className="hero-frame relative overflow-hidden rounded-2xl p-5 sm:p-6">
      <BorderBeam
        size={180}
        duration={8}
        colorFrom={isDenied ? "#E11D48" : "#059669"}
        colorTo={isDenied ? "#FB7185" : "#10B981"}
        borderWidth={1.5}
      />

      {showPerspectiveSwitch && (
        <>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-2 top-1.5 select-none font-mono text-xs leading-none text-line-strong"
          >
            +
          </span>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-2 top-1.5 select-none font-mono text-xs leading-none text-line-strong"
          >
            +
          </span>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-1.5 left-2 select-none font-mono text-xs leading-none text-line-strong"
          >
            +
          </span>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-1.5 right-2 select-none font-mono text-xs leading-none text-line-strong"
          >
            +
          </span>
        </>
      )}

      <div className="relative z-10 mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 font-mono text-xs font-bold uppercase tracking-wider text-ink sm:text-[13px]">
          <span className="flex h-7 w-7 items-center justify-center rounded-md border border-line-strong bg-elevated text-ink">
            <Lock className="h-3.5 w-3.5" />
          </span>
          <span>{title}</span>
        </div>

        <div className="flex max-w-full flex-wrap items-center gap-2">
          {showPerspectiveSwitch && isInteractive && (
            <div
              className="flex max-w-full flex-wrap items-center gap-1 rounded-lg border-[1.5px] border-line-strong bg-muted-surface p-1 sm:inline-flex sm:flex-nowrap"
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
                      "relative shrink-0 cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition-colors",
                      selected ? "text-white" : "text-ink-secondary hover:text-ink",
                    )}
                  >
                    {selected && (
                      <motion.span
                        layoutId="explorer-role-pill"
                        transition={
                          reduced
                            ? { duration: 0.01 }
                            : { type: "spring", stiffness: 420, damping: 32 }
                        }
                        className={cn(
                          "absolute inset-0 rounded-md shadow-xs",
                          item.id === "stranger" ? "bg-[#E11D48]" : "bg-cta",
                        )}
                      />
                    )}
                    <span className="relative z-10">{item.label}</span>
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
              className="rounded-lg p-1.5 text-ink-muted hover:bg-muted-surface hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      <div className="relative z-10 grid gap-4 md:grid-cols-2">
        {/* Left: Public On-Chain · BscScan */}
        <div className="overflow-hidden rounded-xl border-[1.5px] border-line-strong bg-elevated">
          <div className="flex items-center justify-between border-b border-line-strong bg-muted-surface px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-xs bg-ink-secondary" />
              <span className="text-sm font-semibold text-ink">Public On-Chain · BscScan</span>
            </div>
            {txUrl ? (
              <a
                href={txUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-md border border-line-strong bg-surface px-2.5 py-1 font-mono text-xs font-semibold text-ink transition-colors hover:bg-muted-surface"
                title={txLabel}
              >
                <span>Chain 97</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            ) : (
              <span className="font-mono text-xs font-semibold text-ink-muted">Chain 97</span>
            )}
          </div>

          <div className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[13px] font-semibold text-ink-secondary">
                {shortHex(handle, 6, 4)} · [ENCRYPTED_HANDLE]
              </span>
              <span className="sealed-badge inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold">
                <Lock className="h-3.5 w-3.5" />
                <span>Sealed on BNB Chain</span>
              </span>
            </div>

            <div className="mt-4 rounded-lg border border-line-strong bg-surface px-3.5 py-2.5 font-mono text-xs leading-relaxed text-ink-muted">
              <div>event PayrollExecuted(orgId=1, period=4)</div>
              <div className="truncate font-medium text-ink-secondary">
                euint64 handle: {shortHex(handle, 12, 8)}
              </div>
            </div>

            <dl className="mt-4 space-y-2.5 border-t border-line-strong pt-3.5 font-mono text-[13px]">
              <div className="flex items-center justify-between gap-4">
                <dt className="text-ink-muted">TxHash</dt>
                <dd className="font-semibold text-ink">{shortHex(txHash, 6, 4)}</dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-ink-muted">Salary Amount</dt>
                <dd className="font-semibold text-ink">[ENCRYPTED_HANDLE]</dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-ink-muted">Gas Fees</dt>
                <dd className="font-medium tabular-nums text-ink">0.0012 tBNB</dd>
              </div>
            </dl>
          </div>
        </div>

        {/* Right: Client Decrypted View (Dynamic by Tab) */}
        <div
          className={cn(
            "relative overflow-hidden rounded-xl border-[1.5px] bg-surface",
            isDenied ? "border-[#E11D48]" : "border-emerald-accent",
          )}
        >
          <BorderBeam
            size={135}
            duration={6.5}
            colorFrom={isDenied ? "#E11D48" : "#10B981"}
            colorTo={isDenied ? "#FB7185" : "#34D399"}
            borderWidth={1.75}
          />

          <div className="relative z-10 flex items-center justify-between border-b border-line-strong bg-elevated px-4 py-2.5">
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  "h-2.5 w-2.5 rounded-xs",
                  isDenied ? "bg-[#E11D48]" : "bg-emerald-accent",
                )}
              />
              <span
                className={cn(
                  "text-sm font-semibold",
                  isDenied ? "text-[#BE123C]" : "text-emerald-accent",
                )}
              >
                {perspective === "stranger" && isInteractive
                  ? "Unauthorized Wallet View"
                  : perspective === "auditor" && isInteractive
                    ? "Auditor Selective View"
                    : "Client Decrypted View"}
              </span>
            </div>

            {isInteractive && (
              <UnsealToggleButton
                isUnsealed={previewState === "unsealed"}
                isBusy={previewState === "decrypting"}
                onClick={toggleUnseal}
                busyLabel="Checking…"
                size="sm"
              />
            )}
          </div>

          <div className="relative z-10 p-5">
            <div className="flex min-h-[52px] flex-wrap items-center justify-between gap-2">
              <AnimatePresence mode="wait" initial={false}>
                {isInteractive && previewState === "decrypting" ? (
                  <motion.div
                    key="dec"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="pending-badge inline-flex items-center gap-2 rounded-md px-3.5 py-1.5 text-[13px] font-semibold"
                  >
                    <Loader2 className="h-4 w-4 animate-spin" />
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
                    <span className="font-mono text-2xl font-bold tracking-[0.18em] text-ink-secondary sm:text-3xl">
                      •••••• cUSDC
                    </span>
                    <span className="sealed-badge inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold">
                      <Lock className="h-3.5 w-3.5" />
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
                    <span className="font-mono text-xl font-bold tracking-tight text-danger-text sm:text-2xl">
                      <DecryptedText
                        text="•••••• [CIPHERTEXT]"
                        durationMs={340}
                        triggerKey="denied"
                      />
                    </span>
                    <span className="danger-badge inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold">
                      <ShieldAlert className="h-3.5 w-3.5" />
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
                    <span className="font-mono text-2xl font-bold tracking-tight text-emerald-accent sm:text-3xl">
                      {isInteractive ? (
                        <NumberTicker
                          value={activeAmount}
                          prefix="$"
                          suffix=" cUSDC"
                          durationMs={340}
                        />
                      ) : (
                        authorizedValue
                      )}
                    </span>
                    <span className="unsealed-badge inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold">
                      <LockOpen className="h-3.5 w-3.5" />
                      <span>
                        {perspective === "auditor" && isInteractive
                          ? "Compliance Proof Verified"
                          : "Re-encryption Proof Verified"}
                      </span>
                    </span>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {isInteractive ? (
              <dl className="mt-4 space-y-2.5 border-t border-line-strong pt-3.5 text-[13px]">
                {perspective === "stranger" ? (
                  <>
                    <div className="flex items-center justify-between gap-4">
                      <dt className="text-ink-muted">Wallet Role</dt>
                      <dd className="font-semibold text-ink">Any Non-ACL Address</dd>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <dt className="text-ink-muted">Payload</dt>
                      <dd className="font-mono font-semibold text-ink-secondary">
                        <DecryptedText
                          text="0x9f3a...c21b (No FHE.allow)"
                          durationMs={360}
                          triggerKey="stranger-payload"
                        />
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <dt className="text-ink-muted">Authorization</dt>
                      <dd className="font-semibold text-danger-text">
                        Access Denied — Missing FHE Re-encryption Signature
                      </dd>
                    </div>
                  </>
                ) : perspective === "auditor" ? (
                  <>
                    <div className="flex items-center justify-between gap-4">
                      <dt className="text-ink-muted">Batch Scope</dt>
                      <dd className="font-semibold text-ink">
                        <DecryptedText
                          text="Period #4 Aggregate Total (5 Members)"
                          durationMs={360}
                          triggerKey="auditor-scope"
                        />
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <dt className="text-ink-muted">Individual Salaries</dt>
                      <dd className="font-mono font-semibold text-ink-secondary">
                        [MASKED · SEALED BY ACL]
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <dt className="text-ink-muted">Compliance Rule</dt>
                      <dd className="font-semibold text-emerald-accent">
                        Aggregate Verified · Zero Individual Leak
                      </dd>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex items-center justify-between gap-4">
                      <dt className="text-ink-muted">Recipient</dt>
                      <dd className="font-semibold text-ink">
                        <DecryptedText
                          text={recipientLabel ?? "Elena Rostova · Lead Engineer"}
                          durationMs={360}
                          triggerKey="employee-recipient"
                        />
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <dt className="text-ink-muted">Salary Breakdown</dt>
                      <dd className="font-mono font-semibold text-ink-secondary">
                        Gross $4,750.00 · Tax Withheld $250.00
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <dt className="text-ink-muted">Net Disbursement</dt>
                      <dd className="font-semibold text-emerald-accent">
                        {departmentLabel
                          ? `$4,500.00 cUSDC · ${departmentLabel}`
                          : statusLabel ?? "Fully Disbursed · Confirmed"}
                      </dd>
                    </div>
                  </>
                )}
              </dl>
            ) : recipientLabel || departmentLabel || statusLabel ? (
              <dl className="mt-4 space-y-2.5 border-t border-line-strong pt-3.5 text-[13px]">
                {recipientLabel && (
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-ink-muted">Recipient</dt>
                    <dd className="font-semibold text-ink">{recipientLabel}</dd>
                  </div>
                )}
                {departmentLabel && (
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-ink-muted">Department</dt>
                    <dd className="font-medium text-ink-secondary">{departmentLabel}</dd>
                  </div>
                )}
                {statusLabel && (
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-ink-muted">Status</dt>
                    <dd className="font-semibold text-emerald-accent">{statusLabel}</dd>
                  </div>
                )}
              </dl>
            ) : (
              <p className="mt-4 border-t border-line-strong pt-3.5 text-sm text-ink-secondary">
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
