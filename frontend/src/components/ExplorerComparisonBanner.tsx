"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  CheckCircle2,
  ExternalLink,
  Loader2,
  Lock,
  LockKeyhole,
  LockOpen,
  ShieldAlert,
  ShieldCheck,
  User,
  X,
} from "lucide-react";
import { bscScanTxUrl } from "@/lib/contracts";
import { shortHex } from "@/lib/format";
import { useSessionPrivacy } from "@/lib/session-decrypt";
import { BorderBeam } from "@/components/magicui/border-beam";
import { NumberTicker } from "@/components/magicui/number-ticker";
import { PrivacySwitchPill } from "@/components/PrivacySwitchPill";
import { Button } from "@/components/ui/button";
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

const PERSPECTIVES: { id: Perspective; label: string; icon: typeof User }[] = [
  { id: "employee", label: "Employee (Elena)", icon: User },
  { id: "auditor", label: "Auditor (Aggregate)", icon: ShieldCheck },
  { id: "stranger", label: "Unauthorized", icon: LockKeyhole },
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
  const timerRef = useRef<number | null>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const isInteractive = interactiveAmount !== undefined;
  const isUnauthorized = isInteractive && perspective === "stranger";
  const isSealed = isInteractive && !isUnauthorized && previewState === "sealed";
  const isChecking = isInteractive && previewState === "decrypting";
  const isUnsealed = isInteractive && !isUnauthorized && previewState === "unsealed";

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const clearPendingTimer = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const toggleUnseal = () => {
    if (isUnauthorized) return;
    clearPendingTimer();
    if (previewState === "unsealed") {
      setPreviewState("sealed");
      return;
    }
    setPreviewState("decrypting");
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      setPreviewState("unsealed");
    }, reduced ? 40 : 320);
  };

  const switchPerspective = (next: Perspective) => {
    if (next === perspective) return;
    clearPendingTimer();
    setPerspective(next);
    setPreviewState("decrypting");
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      setPreviewState("unsealed");
    }, reduced ? 40 : 190);
  };

  const handleTabKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const idx = PERSPECTIVES.findIndex((p) => p.id === perspective);
    if (idx === -1) return;

    let nextIdx: number | null = null;
    if (event.key === "ArrowRight") nextIdx = (idx + 1) % PERSPECTIVES.length;
    if (event.key === "ArrowLeft") nextIdx = (idx - 1 + PERSPECTIVES.length) % PERSPECTIVES.length;
    if (event.key === "Home") nextIdx = 0;
    if (event.key === "End") nextIdx = PERSPECTIVES.length - 1;
    if (nextIdx === null) return;

    event.preventDefault();
    const nextRole = PERSPECTIVES[nextIdx].id;
    switchPerspective(nextRole);
    tabRefs.current[nextIdx]?.focus();
  };

  const activeAmount = perspective === "auditor" ? 27200 : interactiveAmount ?? 4500;
  const isDenied = isUnauthorized;
  const panelKey = `${perspective}-${previewState}`;

  return (
    <div className="hero-frame relative overflow-hidden rounded-2xl p-5 sm:p-6">
      <BorderBeam
        size={180}
        duration={8}
        colorFrom={isDenied ? "#DC2626" : "#059669"}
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
          <span className="flex h-7 w-7 items-center justify-center rounded-md border border-neutral-200 bg-neutral-100 text-neutral-700">
            <Lock className="h-3.5 w-3.5" />
          </span>
          <span>{title}</span>
        </div>

        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          {showPerspectiveSwitch && isInteractive && (
            <div
              className="flex w-full flex-col gap-1 rounded-xl border border-neutral-200 bg-neutral-100/90 p-1 sm:inline-flex sm:w-auto sm:flex-row sm:flex-nowrap"
              role="tablist"
              aria-label="Viewer ACL role"
              onKeyDown={handleTabKeyDown}
            >
              {PERSPECTIVES.map((item, idx) => {
                const selected = perspective === item.id;
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    ref={(el) => {
                      tabRefs.current[idx] = el;
                    }}
                    type="button"
                    role="tab"
                    tabIndex={selected ? 0 : -1}
                    aria-selected={selected}
                    onClick={() => switchPerspective(item.id)}
                    className={cn(
                      "relative inline-flex w-full shrink-0 cursor-pointer items-center justify-start gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-semibold transition-colors active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-accent sm:w-auto sm:justify-center sm:py-1.5",
                      selected ? "text-white" : "text-neutral-600 hover:text-neutral-950",
                    )}
                  >
                    {selected && (
                      <motion.span
                        layoutId="acl-role-pill"
                        transition={
                          reduced
                            ? { duration: 0.01 }
                            : { type: "spring", stiffness: 420, damping: 32 }
                        }
                        className={cn(
                          "absolute inset-0 rounded-lg shadow-xs",
                          item.id === "stranger" ? "bg-[#DC2626]" : "bg-[#0A0A0A]",
                        )}
                      />
                    )}
                    <Icon className="relative z-10 h-3.5 w-3.5 shrink-0" />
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
              className="cursor-pointer rounded-lg p-1.5 text-ink-muted transition-colors hover:bg-muted-surface hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-accent"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      <div className="relative z-10 grid gap-4 md:grid-cols-2">
        {/* Left: Public On-Chain · BscScan */}
        <div className="overflow-hidden rounded-xl border border-neutral-200 bg-neutral-50/80">
          <div className="flex items-center justify-between gap-2 border-b border-neutral-200 bg-neutral-100/80 px-4 py-3">
            <div className="flex min-w-0 items-center gap-2">
              <span className="h-2 w-2 shrink-0 rounded-full bg-neutral-500" />
              <span className="truncate text-sm font-semibold text-ink">
                Public On-Chain · BscScan
              </span>
            </div>
            {txUrl ? (
              <a
                href={txUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-md border border-neutral-200 bg-surface px-2.5 py-1 font-mono text-xs font-semibold text-ink transition-colors hover:border-neutral-400 hover:bg-neutral-50"
                title={txLabel}
              >
                <span>Chain 97</span>
                <ExternalLink className="h-3 w-3 shrink-0" />
              </a>
            ) : (
              <span className="shrink-0 cursor-default whitespace-nowrap font-mono text-xs font-medium text-neutral-500">
                Chain 97
              </span>
            )}
          </div>

          <div className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[13px] font-semibold text-neutral-600">
                {shortHex(handle, 6, 4)} · [ENCRYPTED_HANDLE]
              </span>
              <span className="inline-flex cursor-default items-center gap-1.5 rounded-full border border-neutral-200/80 bg-neutral-100/90 px-2.5 py-0.5 font-mono text-[11px] font-medium text-neutral-600">
                <Lock className="h-3 w-3" />
                <span>Sealed on BNB Chain</span>
              </span>
            </div>

            <div className="mt-4 rounded-lg border border-neutral-200 bg-surface px-3.5 py-2.5 font-mono text-xs leading-relaxed text-ink-muted">
              <div>event PayrollExecuted(orgId=1, period=4)</div>
              <div className="truncate font-medium text-neutral-700">
                euint64 handle: {shortHex(handle, 12, 8)}
              </div>
            </div>

            <dl className="mt-4 space-y-2.5 border-t border-neutral-200 pt-3.5 font-mono text-[13px]">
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
            "relative overflow-hidden rounded-xl border-[1.5px] bg-surface transition-colors duration-200",
            isDenied
              ? "border-red-500/80"
              : isSealed
                ? "border-neutral-300"
                : "border-emerald-accent",
          )}
        >
          <BorderBeam
            size={135}
            duration={6.5}
            colorFrom={isDenied ? "#DC2626" : isSealed ? "#A1A1AA" : "#10B981"}
            colorTo={isDenied ? "#FB7185" : isSealed ? "#D4D4D8" : "#34D399"}
            borderWidth={1.75}
          />

          <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200 bg-neutral-50/90 px-4 py-2.5">
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  "h-2 w-2 rounded-full transition-colors duration-200",
                  isDenied
                    ? "bg-[#DC2626]"
                    : isSealed
                      ? "bg-neutral-400"
                      : "bg-emerald-accent",
                )}
              />
              <span
                className={cn(
                  "text-sm font-semibold transition-colors duration-200",
                  isDenied
                    ? "text-[#DC2626]"
                    : isSealed
                      ? "text-neutral-700"
                      : "text-emerald-accent",
                )}
              >
                {isUnauthorized
                  ? "Unauthorized Wallet View"
                  : perspective === "auditor" && isInteractive
                    ? "Auditor Selective View"
                    : "Client Decrypted View"}
              </span>
            </div>

            {isInteractive && (
              <PrivacySwitchPill
                isUnsealed={isUnsealed}
                isBusy={isChecking}
                isLocked={isUnauthorized}
                onToggle={toggleUnseal}
              />
            )}
          </div>

          <div className="relative z-10 p-5">
            <div className="flex min-h-[52px] flex-wrap items-center justify-between gap-2">
              <AnimatePresence mode="wait" initial={false}>
                {isChecking ? (
                  <motion.div
                    key={`dec-${perspective}`}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: reduced ? 0.01 : 0.14 }}
                    className={cn(
                      "inline-flex cursor-default items-center gap-2 rounded-full border px-3 py-1 font-mono text-xs font-medium",
                      isUnauthorized
                        ? "border-red-200 bg-red-50/90 text-red-700"
                        : "border-sky-200 bg-sky-50/90 text-sky-700",
                    )}
                  >
                    <Loader2 className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" />
                    <span>
                      {isUnauthorized
                        ? "Verifying ACL signature…"
                        : "Verifying EIP-712 & FHEVM ACL…"}
                    </span>
                  </motion.div>
                ) : isDenied ? (
                  <motion.div
                    key="denied"
                    initial={{ opacity: 0, y: 2 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -2 }}
                    transition={{ duration: reduced ? 0.01 : 0.18 }}
                    className="flex w-full flex-wrap items-center justify-between gap-2"
                  >
                    <span className="font-mono text-xl font-bold tracking-tight text-[#DC2626] sm:text-2xl">
                      •••••• [CIPHERTEXT]
                    </span>
                    <span className="inline-flex cursor-default items-center gap-1.5 rounded-full border border-red-200/90 bg-red-50/90 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-red-700">
                      <ShieldAlert className="h-3 w-3" />
                      <span>ACL Blocked</span>
                    </span>
                  </motion.div>
                ) : isSealed ? (
                  <motion.div
                    key={`sld-${perspective}`}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: reduced ? 0.01 : 0.18 }}
                    className="flex w-full flex-wrap items-center justify-between gap-2"
                  >
                    <span
                      aria-label="Encrypted amount hidden"
                      className="select-none font-mono text-2xl font-bold tracking-[0.18em] text-neutral-400 blur-[2px] transition-all duration-200 sm:text-3xl"
                    >
                      •••••• cUSDC
                    </span>
                    <span className="inline-flex cursor-default items-center gap-1.5 rounded-full border border-neutral-200 bg-neutral-100/90 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-neutral-600">
                      <Lock className="h-3 w-3" />
                      <span>Sealed</span>
                    </span>
                  </motion.div>
                ) : (
                  <motion.div
                    key={`uns-${perspective}`}
                    initial={{ opacity: 0, y: 2 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -2 }}
                    transition={{ duration: reduced ? 0.01 : 0.18 }}
                    className="flex w-full flex-wrap items-center justify-between gap-2"
                  >
                    <span className="min-w-[11ch] font-mono text-2xl font-bold tracking-tight tabular-nums text-emerald-accent sm:text-3xl">
                      {isInteractive ? (
                        <NumberTicker
                          value={activeAmount}
                          prefix="$"
                          suffix=" cUSDC"
                          durationMs={reduced ? 1 : 200}
                        />
                      ) : (
                        authorizedValue
                      )}
                    </span>
                    <span className="inline-flex cursor-default items-center gap-1.5 rounded-full border border-emerald-200/90 bg-emerald-50/90 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-800">
                      <LockOpen className="h-3 w-3" />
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
              <AnimatePresence mode="wait" initial={false}>
                <motion.dl
                  key={panelKey}
                  initial={{ opacity: 0.65 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0.65 }}
                  transition={{ duration: reduced ? 0.01 : 0.16 }}
                  className="mt-4 space-y-2.5 border-t border-neutral-200 pt-3.5 text-[13px]"
                >
                  {isUnauthorized ? (
                    <>
                      <div className="flex items-center justify-between gap-4">
                        <dt className="text-ink-muted">Wallet Role</dt>
                        <dd className="font-semibold text-ink">Any Non-ACL Address</dd>
                      </div>
                      <div className="flex items-center justify-between gap-4">
                        <dt className="text-ink-muted">Payload</dt>
                        <dd className="font-mono font-semibold text-neutral-600">
                          0x9f3a...c21b (No FHE.allow)
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-4">
                        <dt className="text-ink-muted">Authorization</dt>
                        <dd className="text-right font-semibold text-[#DC2626]">
                          Access Denied — Missing FHE Re-encryption Signature
                        </dd>
                      </div>
                    </>
                  ) : perspective === "auditor" ? (
                    <>
                      <div className="flex items-center justify-between gap-4">
                        <dt className="text-ink-muted">Batch Scope</dt>
                        <dd
                          className={cn(
                            "font-semibold transition-all duration-200",
                            isSealed
                              ? "select-none font-mono text-neutral-400 blur-[3px]"
                              : "text-ink",
                          )}
                        >
                          {isSealed
                            ? "•••••• Aggregate Total (•••)"
                            : "Period #4 Aggregate Total (5 Members)"}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-4">
                        <dt className="text-ink-muted">Individual Salaries</dt>
                        <dd className="font-mono font-semibold text-neutral-600">
                          [MASKED · SEALED BY ACL]
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-4">
                        <dt className="text-ink-muted">Compliance Rule</dt>
                        <dd
                          className={cn(
                            "font-semibold",
                            isSealed ? "text-neutral-500" : "text-emerald-accent",
                          )}
                        >
                          {isSealed
                            ? "Sealed — Toggle to verify proof"
                            : "Aggregate Verified · Zero Individual Leak"}
                        </dd>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="flex items-center justify-between gap-4">
                        <dt className="text-ink-muted">Recipient</dt>
                        <dd className="font-semibold text-ink">
                          {recipientLabel ?? "Elena Rostova · Lead Engineer"}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-4">
                        <dt className="text-ink-muted">Salary Breakdown</dt>
                        <dd
                          className={cn(
                            "font-mono font-semibold transition-all duration-200",
                            isSealed
                              ? "select-none text-neutral-400 blur-[3px]"
                              : "text-neutral-700",
                          )}
                        >
                          {isSealed
                            ? "Gross •••••• · Tax Withheld ••••••"
                            : "Gross $4,750.00 · Tax Withheld $250.00"}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-4">
                        <dt className="text-ink-muted">Net Disbursement</dt>
                        <dd
                          className={cn(
                            "font-semibold transition-all duration-200",
                            isSealed
                              ? "select-none font-mono text-neutral-400 blur-[3px]"
                              : "text-emerald-accent",
                          )}
                        >
                          {isSealed
                            ? "•••••• cUSDC · ••••••"
                            : departmentLabel
                              ? `$4,500.00 cUSDC · ${departmentLabel}`
                              : statusLabel ?? "Fully Disbursed · Confirmed"}
                        </dd>
                      </div>
                    </>
                  )}
                </motion.dl>
              </AnimatePresence>
            ) : recipientLabel || departmentLabel || statusLabel ? (
              <dl className="mt-4 space-y-2.5 border-t border-neutral-200 pt-3.5 text-[13px]">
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
              <p className="mt-4 border-t border-neutral-200 pt-3.5 text-sm text-ink-secondary">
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
  const [detailsProofId, setDetailsProofId] = useState<string | null>(null);
  const detailsOpen = Boolean(latestProof && detailsProofId === latestProof.id);
  const setDetailsOpen = (open: boolean) => {
    setDetailsProofId(open && latestProof ? latestProof.id : null);
  };

  useEffect(() => {
    if (!detailsOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setDetailsProofId(null);
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [detailsOpen]);

  return (
    <>
      <AnimatePresence>
        {latestProof && (
          <motion.div
            key={latestProof.id}
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 380, damping: 32 }}
            className="fixed bottom-4 right-4 z-40 w-[calc(100vw-2rem)] max-w-md rounded-2xl border border-neutral-200 bg-white p-4 shadow-xl sm:bottom-5 sm:right-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-start gap-2.5">
                <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700">
                  <CheckCircle2 className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                    Confirmed on BSC Testnet
                  </p>
                  <p className="mt-0.5 truncate text-sm font-bold text-neutral-950">
                    {latestProof.action}
                  </p>
                  <p className="mt-0.5 font-mono text-xs font-semibold tabular-nums text-neutral-700">
                    {latestProof.localPlaintext || "Authorized state updated"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={dismissProof}
                aria-label="Dismiss confirmation"
                className="cursor-pointer rounded-lg p-1 text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-accent"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-neutral-200 pt-3">
              <a
                href={bscScanTxUrl(latestProof.txHash)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-mono text-xs font-medium text-neutral-600 transition-colors hover:text-emerald-700"
              >
                <span>Tx: {shortHex(latestProof.txHash, 6, 4)}</span>
                <ExternalLink className="h-3 w-3" />
              </a>

              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={dismissProof}>
                  Dismiss
                </Button>
                <Button size="sm" onClick={() => setDetailsOpen(true)}>
                  View details
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {latestProof && detailsOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setDetailsOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Transaction privacy comparison"
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 6 }}
              transition={{ type: "spring", stiffness: 360, damping: 32 }}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white shadow-xl"
            >
              <ExplorerComparisonCard
                title={`${latestProof.action} confirmed on BSC Testnet`}
                handle={latestProof.handle ?? latestProof.txHash}
                txHash={latestProof.txHash}
                txUrl={bscScanTxUrl(latestProof.txHash)}
                authorizedValue={latestProof.localPlaintext || "Authorized state updated"}
                roleNote={latestProof.roleNote}
                onDismiss={() => setDetailsOpen(false)}
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
