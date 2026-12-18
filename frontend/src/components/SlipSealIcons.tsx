"use client";

import { cn } from "@/lib/utils";

interface IconProps {
  className?: string;
  accentColor?: string;
}

/**
 * Concept 1 — The Sealed Ledger (Segel + Buku Gaji):
 * Payslip rows inside a chamfered/notched ledger card with a sealed clasp bar
 * and emerald/accent corner seal block.
 */
export function SealedLedgerIcon({ className, accentColor = "#10B981" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={cn("h-5 w-5", className)}>
      {/* Main ledger card with notched top-right corner */}
      <path
        d="M4 5.5C4 4.12 5.12 3 6.5 3H14.5L20 8.5V18.5C20 19.88 18.88 21 17.5 21H6.5C5.12 21 4 19.88 4 18.5V5.5Z"
        fill="currentColor"
        fillOpacity="0.14"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      {/* Corner seal block */}
      <rect x="15.5" y="2.5" width="5" height="5" rx="1.2" fill={accentColor} />
      {/* Payslip horizontal ledger lines */}
      <rect x="7.5" y="9" width="6.5" height="2" rx="1" fill="currentColor" />
      <rect x="7.5" y="13" width="9" height="2" rx="1" fill="currentColor" />
      <rect x="7.5" y="17" width="4.5" height="2" rx="1" fill="currentColor" fillOpacity="0.7" />
      {/* Seal lock indicator on bottom-right line */}
      <circle cx="15" cy="18" r="1.4" fill={accentColor} />
    </svg>
  );
}

/**
 * Concept 2 — Cipher Split / FHE Block (Enkripsi Homomorfik):
 * Interlocking solid block (encrypted on-chain state) + dashed/accented proof block
 * (homomorphic verification without decryption).
 */
export function CipherSplitIcon({ className, accentColor = "#10B981" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={cn("h-5 w-5", className)}>
      {/* Left solid opaque ciphertext block */}
      <path
        d="M3 5.5C3 4.4 3.9 3.5 5 3.5H11.5V9.5H14V14.5H11.5V20.5H5C3.9 20.5 3 19.6 3 18.5V5.5Z"
        fill="currentColor"
      />
      {/* Right interlocking verification block */}
      <path
        d="M12.5 3.5H19C20.1 3.5 21 4.4 21 5.5V18.5C21 19.6 20.1 20.5 19 20.5H12.5V15.8H15.2V8.2H12.5V3.5Z"
        fill={accentColor}
        fillOpacity="0.22"
        stroke={accentColor}
        strokeWidth="1.75"
        strokeDasharray="2.5 1.8"
        strokeLinejoin="round"
      />
      {/* Interlocking key dot */}
      <circle cx="12.5" cy="12" r="1.6" fill={accentColor} />
    </svg>
  );
}

/**
 * Concept 3 — Geometric Seal + Negative Space Diamond Keyhole:
 * Faceted cryptographic shield/hexagon with a negative-space diamond keyhole
 * and an emerald seal dot (subtle BNB Chain geometric nod).
 */
export function DiamondKeyholeIcon({ className, accentColor = "#10B981" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={cn("h-5 w-5", className)}>
      <path
        d="M12 2.2L20 6.4V12.6C20 17.1 16.6 20.6 12 22C7.4 20.6 4 17.1 4 12.6V6.4L12 2.2Z"
        fill="currentColor"
        fillOpacity="0.16"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      {/* Faceted diamond keyhole */}
      <path
        d="M12 6.8L15.4 10.2L12 13.6L8.6 10.2L12 6.8Z"
        fill="currentColor"
      />
      <path
        d="M10.9 13.1H13.1L13.7 17.4H10.3L10.9 13.1Z"
        fill={accentColor}
      />
      <circle cx="12" cy="10.2" r="1.1" fill={accentColor} />
    </svg>
  );
}

/**
 * Concept 1 Variant — Team & Organization Ledger:
 * Multi-row organization/team directory sealed with an accent badge notch.
 */
export function TeamLedgerIcon({ className, accentColor = "#10B981" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={cn("h-5 w-5", className)}>
      {/* Back ledger sheet */}
      <rect
        x="6.5"
        y="3"
        width="14"
        height="15"
        rx="2.5"
        fill="currentColor"
        fillOpacity="0.12"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      {/* Front active payroll card */}
      <rect
        x="3.5"
        y="6.5"
        width="14"
        height="14.5"
        rx="2.5"
        fill="currentColor"
        fillOpacity="0.2"
        stroke="currentColor"
        strokeWidth="1.8"
      />
      {/* Two team member badges + salary bars */}
      <circle cx="7.5" cy="11.2" r="1.6" fill="currentColor" />
      <rect x="10.3" y="10.3" width="4.5" height="1.8" rx="0.9" fill="currentColor" />
      <circle cx="7.5" cy="16" r="1.6" fill={accentColor} />
      <rect x="10.3" y="15.1" width="4.5" height="1.8" rx="0.9" fill="currentColor" />
      {/* Top-right emerald corner seal */}
      <rect x="16.5" y="2.5" width="4.5" height="4.5" rx="1.1" fill={accentColor} />
    </svg>
  );
}

/**
 * Concept 1 + 2 Variant — Period Audit Batch:
 * Stacked period blocks with a notched verification corner.
 */
export function PeriodSealIcon({ className, accentColor = "#10B981" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={cn("h-5 w-5", className)}>
      <rect
        x="3.5"
        y="4.5"
        width="17"
        height="5.2"
        rx="1.5"
        fill="currentColor"
        fillOpacity="0.2"
        stroke="currentColor"
        strokeWidth="1.75"
      />
      <rect
        x="3.5"
        y="11.8"
        width="12"
        height="4"
        rx="1.2"
        fill="currentColor"
      />
      <rect
        x="3.5"
        y="17.5"
        width="17"
        height="3.2"
        rx="1.2"
        fill="currentColor"
        fillOpacity="0.24"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      {/* Verified FHE proof square */}
      <rect x="17" y="11.5" width="4" height="4.5" rx="1.1" fill={accentColor} />
    </svg>
  );
}
