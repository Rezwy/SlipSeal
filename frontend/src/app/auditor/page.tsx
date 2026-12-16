"use client";

import { useMemo, useState } from "react";
import { useAccount, useReadContract, useReadContracts } from "wagmi";
import { ShieldCheck, Lock } from "lucide-react";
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
    allowed: "Employer Admin",
    blocked: "Employees, Auditor, Public / BscScan",
  },
  {
    data: "All-time cumulative payroll",
    onChain: "Encrypted (euint64)",
    allowed: "Employer Admin",
    blocked: "Employees, Rotated Auditors, Public",
  },
  {
    data: "Base salary, bonus, deduction & payslip",
    onChain: "Encrypted (euint64)",
    allowed: "Employer Admin + specific Employee",
    blocked: "Other Employees, Auditor, Public / BscScan",
  },
  {
    data: "Period aggregate expenditure",
    onChain: "Encrypted (euint64)",
    allowed: "Employer Admin + active Auditor",
    blocked: "Unassigned / rotated Auditors, Public",
  },
  {
    data: "Organization & recipient wallets",
    onChain: "Public EVM address",
    allowed: "Everyone",
    blocked: "Metadata addresses remain public on-chain",
  },
  {
    data: "Unshielded USDCMock withdrawal",
    onChain: "Public ERC-20 (on finalize)",
    allowed: "Everyone",
    blocked: "Employee chooses when and how much to unshield",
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
        <section className="rounded-2xl border border-line bg-surface p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-seal" />
                <h2 className="text-base font-semibold text-ink">
                  Selective-disclosure period audit
                </h2>
              </div>
              <p className="mt-1 max-w-2xl text-xs leading-relaxed text-ink-muted">
                Verify aggregate payroll totals per period without gaining ACL access to any
                individual employee salary, bonus, deduction, or the treasury vault balance.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {auditorOrgIds && auditorOrgIds.length > 0 && (
                <select
                  value={selectedOrgId?.toString() ?? ""}
                  onChange={(e) => setSelectedOrgId(BigInt(e.target.value))}
                  aria-label="Select organization"
                  className="rounded-lg border border-line bg-canvas px-3 py-2 text-xs font-medium text-ink"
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
                className="flex gap-1.5"
              >
                <input
                  type="number"
                  min={1}
                  value={manualOrgInput}
                  onChange={(e) => setManualOrgInput(e.target.value)}
                  placeholder="Org ID"
                  className="w-24 rounded-lg border border-line bg-canvas px-2.5 py-1.5 text-xs text-ink outline-none focus:border-seal"
                />
                <button
                  type="submit"
                  className="rounded-lg border border-line px-3 py-1.5 text-xs font-medium text-ink-muted hover:bg-surface-subtle hover:text-ink"
                >
                  Load
                </button>
              </form>
            </div>
          </div>

          {!isConnected && (
            <p className="mt-4 rounded-lg bg-surface-subtle px-3 py-2 text-xs text-ink-muted">
              Connect an authorized Auditor wallet to decrypt period totals.
            </p>
          )}

          {orgData && (
            <div className="mt-4 flex flex-wrap gap-6 border-t border-line pt-4 text-xs">
              <div>
                <p className="text-ink-muted">Organization</p>
                <p className="mt-0.5 font-semibold text-ink">
                  {orgData[2]} (#{selectedOrgId?.toString()})
                </p>
              </div>
              <div>
                <p className="text-ink-muted">Assigned auditor</p>
                <p className="mt-0.5 font-mono text-ink">
                  {orgData[1] !== "0x0000000000000000000000000000000000000000"
                    ? shortHex(orgData[1], 8, 6)
                    : "None"}
                </p>
              </div>
              <div>
                <p className="text-ink-muted">Individual salaries</p>
                <p className="mt-0.5 inline-flex items-center gap-1 font-medium text-brass">
                  <Lock className="h-3 w-3" />
                  <span>Blocked by FHEVM ACL</span>
                </p>
              </div>
            </div>
          )}

          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-line text-xs text-ink-muted">
                  <th className="py-2.5 pr-4 font-medium">Period</th>
                  <th className="py-2.5 pr-4 font-medium">Recipients</th>
                  <th className="py-2.5 pr-4 font-medium">Executed</th>
                  <th className="py-2.5 font-medium">Total payroll expenditure</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {periods.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-xs text-ink-muted">
                      {selectedOrgId
                        ? "No payroll periods have been executed for this organization yet."
                        : "Select or enter an organization ID to inspect aggregate totals."}
                    </td>
                  </tr>
                ) : (
                  periods.map((p) => (
                    <tr key={p.periodId.toString()}>
                      <td className="py-3 pr-4">
                        <p className="font-medium text-ink">
                          #{p.periodId.toString()} {p.label}
                        </p>
                      </td>
                      <td className="py-3 pr-4 text-xs tabular-nums text-ink-muted">
                        {p.recipientCount.toString()} employee(s)
                      </td>
                      <td className="py-3 pr-4 text-xs text-ink-muted">
                        {formatTimestamp(p.timestamp)}
                      </td>
                      <td className="py-3">
                        <SealedValue
                          handle={p.totalHandle}
                          contractAddress={PAYROLL_ADDR}
                          size="sm"
                          buttonLabel="Verify total"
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

      {/* Privacy & ACL Matrix */}
      <section className="rounded-2xl border border-line bg-surface p-6">
        <h3 className="text-base font-semibold text-ink">Privacy &amp; ACL matrix</h3>
        <p className="mt-1 text-xs text-ink-muted">
          Explicit summary of what remains encrypted on BNB Smart Chain and which wallet roles can
          decrypt each field via Zama FHEVM ACL.
        </p>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-line text-ink-muted">
                <th className="py-2.5 pr-4 font-medium">Data field</th>
                <th className="py-2.5 pr-4 font-medium">On-chain state</th>
                <th className="py-2.5 pr-4 font-medium">Allowed to decrypt</th>
                <th className="py-2.5 font-medium">Cannot access</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {PRIVACY_MATRIX.map((row) => (
                <tr key={row.data}>
                  <td className="py-3 pr-4 font-medium text-ink">{row.data}</td>
                  <td className="py-3 pr-4 text-ink-muted">{row.onChain}</td>
                  <td className="py-3 pr-4 font-medium text-seal">{row.allowed}</td>
                  <td className="py-3 text-ink-muted">{row.blocked}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
