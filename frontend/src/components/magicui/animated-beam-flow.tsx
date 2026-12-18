"use client";

import { motion, useReducedMotion } from "motion/react";
import {
  CipherSplitIcon,
  DiamondKeyholeIcon,
  PeriodSealIcon,
  TeamLedgerIcon,
} from "@/components/SlipSealIcons";

const FLOW_NODES = [
  {
    step: "01",
    title: "Employer Console",
    subtitle: "Encrypt inputs & sign batch",
    tag: "Browser Client",
    icon: TeamLedgerIcon,
    accent: "#10B981",
    tone: "bg-cta text-white border-cta",
  },
  {
    step: "02",
    title: "Zama FHEVM",
    subtitle: "Client-side & On-chain FHE",
    tag: "euint64 + Input Proof",
    icon: CipherSplitIcon,
    accent: "#A7F3D0",
    tone: "bg-emerald-accent text-white border-[#047857]",
  },
  {
    step: "03",
    title: "BNB Smart Chain",
    subtitle: "Immutable sealed ledger",
    tag: "Chain ID 97 · ERC-7984",
    icon: PeriodSealIcon,
    accent: "#059669",
    tone: "bg-surface text-ink border-ink",
  },
  {
    step: "04",
    title: "Authorized Payslip / Auditor Proof",
    subtitle: "Selective EIP-712 unseal",
    tag: "FHE.allow ACL",
    icon: DiamondKeyholeIcon,
    accent: "#BAE6FD",
    tone: "bg-[#0284C7] text-white border-[#0369A1]",
  },
] as const;

/**
 * Horizontal 4-node Animated Beam architecture flow inspired by Magic UI.
 */
export function AnimatedBeamFlow() {
  const reduced = useReducedMotion();

  return (
    <div className="card-crisp relative overflow-hidden rounded-2xl p-6 sm:p-8">
      {/* Subtle corner + crosshairs */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-2.5 top-2 select-none font-mono text-xs text-line-strong"
      >
        +
      </span>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute right-2.5 top-2 select-none font-mono text-xs text-line-strong"
      >
        +
      </span>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-2 left-2.5 select-none font-mono text-xs text-line-strong"
      >
        +
      </span>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-2 right-2.5 select-none font-mono text-xs text-line-strong"
      >
        +
      </span>

      <div className="relative grid gap-4 md:grid-cols-4 md:gap-5">
        {/* Desktop horizontal SVG animated connector rail behind the 4 nodes */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-[12%] right-[12%] top-[38px] hidden h-6 md:block"
        >
          <svg className="h-full w-full" preserveAspectRatio="none" viewBox="0 0 900 24">
            <line
              x1="0"
              y1="12"
              x2="900"
              y2="12"
              stroke="#D4D4D8"
              strokeWidth="2"
              strokeDasharray="5 5"
            />
            {!reduced && (
              <motion.line
                x1="0"
                y1="12"
                x2="900"
                y2="12"
                stroke="url(#slipSealBeamGrad)"
                strokeWidth="3"
                strokeLinecap="round"
                strokeDasharray="120 780"
                animate={{ strokeDashoffset: [900, 0] }}
                transition={{ duration: 3.2, repeat: Infinity, ease: "linear" }}
              />
            )}
            <defs>
              <linearGradient id="slipSealBeamGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#10B981" stopOpacity="0" />
                <stop offset="50%" stopColor="#059669" stopOpacity="1" />
                <stop offset="100%" stopColor="#34D399" stopOpacity="0.9" />
              </linearGradient>
            </defs>
          </svg>
        </div>

        {FLOW_NODES.map(({ step, title, subtitle, tag, icon: Icon, accent, tone }) => (
          <div
            key={step}
            className="relative z-10 flex flex-col justify-between rounded-xl border border-line-strong bg-surface p-4 shadow-2xs transition-colors hover:border-ink"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`inline-flex h-10 w-10 items-center justify-center rounded-lg border shadow-2xs ${tone}`}
                >
                  <Icon className="h-5 w-5" accentColor={accent} />
                </span>
                <span className="rounded-md border border-line-strong bg-elevated px-2 py-0.5 font-mono text-xs font-bold text-ink-muted">
                  {step}
                </span>
              </div>

              <h3 className="mt-4 text-sm font-bold text-ink sm:text-base">{title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-ink-secondary sm:text-sm">
                {subtitle}
              </p>
            </div>

            <div className="mt-4 border-t border-line pt-2.5">
              <span className="font-mono text-xs font-semibold text-emerald-accent">{tag}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
