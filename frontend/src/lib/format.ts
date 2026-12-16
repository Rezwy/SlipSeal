import { formatUnits, parseUnits } from "viem";
import { USDC_DECIMALS, ZERO_HANDLE } from "./contracts";

export function formatUsdc(amount: bigint | undefined | null, maximumFractionDigits = 2): string {
  if (amount === undefined || amount === null) return "0.00";
  const str = formatUnits(amount, USDC_DECIMALS);
  const num = Number(str);
  if (!Number.isFinite(num)) return str;
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits,
  }).format(num);
}

export function parseUsdc(input: string): bigint | null {
  const cleaned = input.replace(/,/g, "").trim();
  if (!cleaned || !/^\d+(\.\d{0,6})?$/.test(cleaned)) return null;
  try {
    return parseUnits(cleaned, USDC_DECIMALS);
  } catch {
    return null;
  }
}

export function shortHex(value: string | undefined | null, head = 6, tail = 4): string {
  if (!value) return "—";
  if (value.length <= head + tail + 2) return value;
  return `${value.slice(0, head)}…${value.slice(-tail)}`;
}

export function isInitializedHandle(handle: string | undefined | null): handle is `0x${string}` {
  return typeof handle === "string" && handle.startsWith("0x") && handle.length === 66 && handle !== ZERO_HANDLE;
}

export function formatTimestamp(ts: bigint | number | undefined): string {
  if (!ts) return "—";
  const ms = Number(ts) * 1000;
  if (!Number.isFinite(ms) || ms <= 0) return "—";
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(ms));
}

export function friendlyError(err: unknown): string {
  if (!err) return "Something went wrong.";
  if (typeof err === "string") return err;
  const e = err as { shortMessage?: string; message?: string; name?: string };
  const raw = e.shortMessage || e.message || e.name || "Transaction failed.";
  if (/user rejected|denied transaction|cancelled/i.test(raw)) {
    return "Request cancelled in wallet.";
  }
  if (/UnauthorizedAdmin/i.test(raw)) {
    return "Only the organization admin wallet can perform this action.";
  }
  if (/EmployeeNotActive/i.test(raw)) {
    return "One of the selected recipients is inactive. Reactivate them before running payroll.";
  }
  if (/DuplicateRecipientInPeriod/i.test(raw)) {
    return "Duplicate recipient detected in the same payroll batch.";
  }
  if (/AuditorNotSet/i.test(raw)) {
    return "Set an auditor address before granting historical period access.";
  }
  if (/insufficient funds/i.test(raw)) {
    return "Insufficient tBNB for gas fees. Grab testnet BNB from the faucet on Overview.";
  }
  if (/not authorized|acl|permit/i.test(raw)) {
    return "This wallet does not have ACL permission to decrypt this ciphertext.";
  }
  return raw.length > 220 ? `${raw.slice(0, 220)}…` : raw;
}
