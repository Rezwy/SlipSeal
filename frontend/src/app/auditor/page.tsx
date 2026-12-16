"use client";

import { useMemo, useState } from "react";
import { useAccount, useReadContract, useReadContracts } from "wagmi";
import { Lock, ShieldCheck } from "lucide-react";
import type { Address } from "viem";
import { ADDRESSES, IS_PAYROLL_DEPLOYED } from "@/lib/contracts";
import { slipSealPayrollAbi } from "@/lib/abis/slipSealPayroll";
import { formatTimestamp, shortHex } from "@/lib/format";
import { SealedValue } from "@/components/SealedValue";
import { DeploymentNotice } from "@/components/DeploymentNotice";

const PAYROLL_ADDR = (IS_PAYROLL_DEPLOYED
  ? ADDRESSES.payroll
  : "0x0000000000000000000000000000000000000000") as Address;

const PRIVACY_MATRIX = [
  {
    data: "Treasury vault balance",
    onChain: "Encrypted (euint64)",
    employer: "Decrypt",
    employee: "Denied",
    auditor: "Denied",
    explorer: "Ciphertext only",
  },
  {
    data: "All-time cumulative outflow",
    onChain: "Encrypted (euint64)",
    employer: "Decrypt",
    employee: "Denied",
    auditor: "Denied",
    explorer: "Ciphertext only",
  },
  {
    data: "Base salary, bonus & payslip",
    onChain: "Encrypted (euint64)",
    employer: "Decrypt",
    employee: "Own only",
    auditor: "Denied",
    explorer: "Ciphertext only",
  },
  {
    data: "Period payroll outflow (aggregate)",
    onChain: "Encrypted (euint64)",
    employer: "Decrypt",
    employee: "Denied",
    auditor: "Active period",
    explorer: "Ciphertext only",
  },
  {
    data: "Organization & wallet addresses",
    onChain: "Public EVM address",
    employer: "Public",
    employee: "Public",
    auditor: "Public",
    explorer: "Public",
  },
  {
    data: "Unshielded USDCMock withdrawal",
    onChain: "Public ERC-20",
    employer: "Public",
    employee: "Public",
    auditor: "Public",
    explorer: "Public",
  },
] as const;

export default function AuditorPage() {
  const { address, isConnected } = useAccount();
  const [pickedOrgId, setSelectedOrgId] = useState<bigint | null>(null);
  const [manualOrgInput, setManualOrgInput] = useState("");

  const { data: auditorOrgIds } = useReadContract({
    address: PAYROLL_ADDR,
    abi: slipSealPayrollAbi,
    functionName: "getAuditorOrgIds",
    args: address ? [address] : undefined,
    query: { enabled: IS_PAYROLL_DEPLOYED && Boolean(address) },
  });

  const selectedOrgId =
    pickedOrgId ?? (auditorOrgIds && auditorOrgIds.length > 0 ? auditorOrgIds[0] : null);

  const { data: orgData } = useReadContract({
    address: PAYROLL_ADDR,
    abi: slipSealPayrollAbi,
    functionName: "getOrganization",
    args: selectedOrgId ? [selectedOrgId] : undefined,
    query: { enabled: IS_PAYROLL_DEPLOYED && Boolean(selectedOrgId) },
  });

  const periodCount = Number(orgData?.[3] ?? 0n);

  const summaryCalls = useMemo(() => {
    if (!selectedOrgId || periodCount <= 0) return [];
    return Array.from({ length: periodCount }, (_, idx) => ({
      address: PAYROLL_ADDR,
      abi: slipSealPayrollAbi,
      functionName: "getPeriodSummary" as const,
      args: [selectedOrgId, BigInt(idx + 1)] as const,
    }));
  }, [periodCount, selectedOrgId]);

  const { data: summaryResults } = useReadContracts({
    contracts: summaryCalls,
    query: { enabled: IS_PAYROLL_DEPLOYED && summaryCalls.length > 0 },
  });

  const periods = useMemo(() => {
    const items: {
      periodId: bigint;
      label: string;
      recipientCount: bigint;
      timestamp: bigint;
      totalHandle: string;
    }[] = [];
    for (let i = 0; i < summaryCalls.length; i++) {
      const res = summaryResults?.[i];
      if (!res || res.status !== "success") continue;
      const [exists, label, recipientCount, timestamp, totalHandle] = res.result;
      if (!exists) continue;
      items.push({
        periodId: BigInt(i + 1),
        label,
        recipientCount,
        timestamp,
        totalHandle,
      });
    }
    return items.reverse();
  }, [summaryCalls.length, summaryResults]);

  return (
    <div className="space-y-6">
      {!IS_PAYROLL_DEPLOYED ? (
        <DeploymentNotice />
      ) : (
        <section className="rounded-xl border border-line bg-surface p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-pending-text/30 bg-pending-bg text-pending-text">
                  <ShieldCheck className="h-4 w-4" />
                </span>
                <h2 className="text-lg font-semibold text-ink">Selective-Disclosure Audit</h2>
              </div>
              <p className="mt-2 max-w-2xl text-xs leading-relaxed text-ink-secondary">
                Verify total payroll outflow per period.{" "}
                <strong className="font-medium text-ink">
                  Auditor only has ACL permission for period aggregates. Individual salaries remain
                  inaccessible.
                </strong>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {auditorOrgIds && auditorOrgIds.length > 0 && (
                <select
                  value={selectedOrgId?.toString() ?? ""}
                  onChange={(e) => setSelectedOrgId(BigInt(e.target.value))}
                  aria-label="Select organization"
                  className="h-10 rounded-lg border border-line bg-muted-surface px-3 text-xs font-medium text-ink"
                >
                  {auditorOrgIds.map((id) => (
                    <option key={id.toString()} value={id.toString()}>
                      Org #{id.toString()}
                    </option>
                  ))}
                </select>
              )}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const num = Number(manualOrgInput);
                  if (Number.isInteger(num) && num > 0) setSelectedOrgId(BigInt(num));
                }}
                className="flex gap-2"
              >
                <input
                  type="number"
                  min={1}
                  value={manualOrgInput}
                  onChange={(e) => setManualOrgInput(e.target.value)}
                  placeholder="Org ID"
                  className="h-10 w-24 rounded-lg border border-line bg-muted-surface px-3 font-mono text-xs text-ink outline-none focus:border-gold"
                />
                <button
                  type="submit"
                  className="h-10 rounded-lg border border-line-strong bg-elevated px-3.5 text-xs font-medium text-ink hover:border-gold/50 hover:text-gold"
                >
                  Load
                </button>
              </form>
            </div>
          </div>

          {!isConnected && (
            <p className="mt-4 rounded-lg border border-line bg-muted-surface px-3.5 py-2.5 text-xs text-ink-secondary">
              Connect an authorized Auditor wallet to decrypt period totals.
            </p>
          )}

          {orgData && (
            <div className="mt-5 flex flex-wrap gap-6 rounded-lg border border-line bg-muted-surface px-4 py-3 text-xs">
              <div>
                <p className="uppercase tracking-wider text-ink-muted">Organization</p>
                <p className="mt-0.5 font-semibold text-ink">
                  {orgData[2]} (#{selectedOrgId?.toString()})
                </p>
              </div>
              <div>
                <p className="uppercase tracking-wider text-ink-muted">Assigned Auditor</p>
                <p className="mt-0.5 font-mono text-ink">
                  {orgData[1] !== "0x0000000000000000000000000000000000000000"
                    ? shortHex(orgData[1], 8, 6)
                    : "None"}
                </p>
              </div>
              <div>
                <p className="uppercase tracking-wider text-ink-muted">Individual Salaries</p>
                <p className="mt-0.5 inline-flex items-center gap-1 font-medium text-danger-text">
                  <Lock className="h-3 w-3" />
                  <span>Blocked by FHEVM ACL</span>
                </p>
              </div>
            </div>
          )}

          <div className="mt-5 overflow-x-auto rounded-lg border border-line">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted-surface">
                <tr className="border-b border-line text-xs uppercase tracking-wider text-ink-muted">
                  <th className="px-4 py-3 font-medium">Period</th>
                  <th className="px-4 py-3 font-medium">Total Recipients (Public)</th>
                  <th className="px-4 py-3 font-medium">Executed</th>
                  <th className="px-4 py-3 font-medium">Total Payroll Outflow</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {periods.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-10 text-center text-xs text-ink-muted">
                      {selectedOrgId
                        ? "No payroll periods have been executed for this organization yet."
                        : "Select or enter an organization ID to inspect aggregate period totals."}
                    </td>
                  </tr>
                ) : (
                  periods.map((p) => (
                    <tr key={p.periodId.toString()} className="hover:bg-elevated/40">
                      <td className="px-4 py-3 font-medium text-ink">
                        #{p.periodId.toString()} {p.label}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs tabular-nums text-ink-secondary">
                        {p.recipientCount.toString()}
                      </td>
                      <td className="px-4 py-3 text-xs text-ink-secondary">
                        {formatTimestamp(p.timestamp)}
                      </td>
                      <td className="px-4 py-3">
                        <SealedValue
                          handle={p.totalHandle}
                          contractAddress={PAYROLL_ADDR}
                          size="sm"
                          buttonLabel="Verify Period Total"
                        />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Privacy & ACL Matrix Card */}
      <section className="rounded-xl border border-line bg-surface p-6">
        <h3 className="text-base font-medium text-ink">Privacy &amp; ACL Matrix</h3>
        <p className="mt-1 text-xs text-ink-secondary">
          Transparent access-control boundaries enforced on BNB Smart Chain by Zama FHEVM ACL.
        </p>

        <div className="mt-4 overflow-x-auto rounded-lg border border-line">
          <table className="w-full text-left text-xs">
            <thead className="bg-muted-surface">
              <tr className="border-b border-line uppercase tracking-wider text-ink-muted">
                <th className="px-4 py-3 font-medium">Data Field</th>
                <th className="px-4 py-3 font-medium">On-Chain State</th>
                <th className="px-4 py-3 font-medium">Employer</th>
                <th className="px-4 py-3 font-medium">Employee</th>
                <th className="px-4 py-3 font-medium">Auditor</th>
                <th className="px-4 py-3 font-medium">BscScan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {PRIVACY_MATRIX.map((row) => (
                <tr key={row.data} className="hover:bg-elevated/40">
                  <td className="px-4 py-3 font-medium text-ink">{row.data}</td>
                  <td className="px-4 py-3 font-mono text-ink-secondary">{row.onChain}</td>
                  <td className="px-4 py-3">
                    <span
                      className={
                        row.employer === "Decrypt"
                          ? "unsealed-badge rounded-full px-2 py-0.5 text-[11px] font-medium"
                          : "sealed-badge rounded-full px-2 py-0.5 text-[11px]"
                      }
                    >
                      {row.employer}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={
                        row.employee === "Denied"
                          ? "rounded-full border border-danger-text/25 bg-danger-bg px-2 py-0.5 text-[11px] text-danger-text"
                          : row.employee === "Own only"
                            ? "unsealed-badge rounded-full px-2 py-0.5 text-[11px] font-medium"
                            : "sealed-badge rounded-full px-2 py-0.5 text-[11px]"
                      }
                    >
                      {row.employee}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={
                        row.auditor === "Denied"
                          ? "rounded-full border border-danger-text/25 bg-danger-bg px-2 py-0.5 text-[11px] text-danger-text"
                          : row.auditor === "Active period"
                            ? "pending-badge rounded-full px-2 py-0.5 text-[11px] font-medium"
                            : "sealed-badge rounded-full px-2 py-0.5 text-[11px]"
                      }
                    >
                      {row.auditor}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-ink-muted">{row.explorer}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
