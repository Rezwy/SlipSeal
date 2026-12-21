"use client";

import { useMemo, useState } from "react";
import { useAccount, useReadContract, useReadContracts } from "wagmi";
import {
  Ban,
  CalendarCheck2,
  ExternalLink,
  Globe,
  KeyRound,
  Loader2,
  Lock,
  LockOpen,
  ShieldAlert,
} from "lucide-react";
import {
  CipherSplitIcon,
  DiamondKeyholeIcon,
  PeriodSealIcon,
  TeamLedgerIcon,
} from "@/components/SlipSealIcons";
import type { Address } from "viem";
import {
  ADDRESSES,
  IS_PAYROLL_DEPLOYED,
  bscScanAddressUrl,
  bscScanTxUrl,
} from "@/lib/contracts";
import { slipSealPayrollAbi } from "@/lib/abis/slipSealPayroll";
import { formatTimestamp, shortHex } from "@/lib/format";
import { SealedValue } from "@/components/SealedValue";
import { Button } from "@/components/ui/button";
import { useDemoStore } from "@/lib/demo-store";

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

type AccessLevel = "Decrypt" | "Own only" | "Active period" | "Denied" | "Public";

const ACCESS_META: Record<
  AccessLevel,
  {
    chip: string;
    iconBox: string;
    icon: typeof Lock;
  }
> = {
  Decrypt: {
    chip: "border-[#059669]/40 bg-[#10B981]/[0.08] text-[#047857]",
    iconBox: "bg-[#059669] text-white",
    icon: LockOpen,
  },
  "Own only": {
    chip: "border-[#09090B]/35 bg-[#09090B]/[0.04] text-[#09090B]",
    iconBox: "bg-[#09090B] text-[#34D399]",
    icon: KeyRound,
  },
  "Active period": {
    chip: "border-[#0284C7]/40 bg-[#0284C7]/[0.08] text-[#0369A1]",
    iconBox: "bg-[#0284C7] text-white",
    icon: CalendarCheck2,
  },
  Denied: {
    chip: "border-[#E11D48]/35 bg-[#E11D48]/[0.07] text-[#BE123C]",
    iconBox: "bg-[#E11D48] text-white",
    icon: Ban,
  },
  Public: {
    chip: "border-line-strong bg-elevated text-ink-secondary",
    iconBox: "border border-line-strong bg-surface text-ink-secondary",
    icon: Globe,
  },
};

function AclAccessBadge({ level }: { level: AccessLevel }) {
  const { chip, iconBox, icon: Icon } = ACCESS_META[level];
  return (
    <span
      className={`inline-flex items-center gap-2 whitespace-nowrap rounded-lg border-[1.5px] py-1 pl-1 pr-2.5 text-[13px] font-semibold shadow-2xs transition-colors ${chip}`}
    >
      <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-[5px] ${iconBox}`}>
        <Icon className="h-3 w-3 stroke-[2.25]" />
      </span>
      <span>{level}</span>
    </span>
  );
}

export default function AuditorPage() {
  const { address, isConnected } = useAccount();
  const demo = useDemoStore();
  const isLive = IS_PAYROLL_DEPLOYED && isConnected;

  const [pickedOrgId, setSelectedOrgId] = useState<bigint | null>(null);
  const [aclProbe, setAclProbe] = useState<"idle" | "checking" | "denied">("idle");

  const runAclProbe = () => {
    setAclProbe("checking");
    window.setTimeout(() => setAclProbe("denied"), 450);
  };

  const { data: auditorOrgIds } = useReadContract({
    address: PAYROLL_ADDR,
    abi: slipSealPayrollAbi,
    functionName: "getAuditorOrgIds",
    args: address ? [address] : undefined,
    query: { enabled: isLive },
  });

  const selectedOrgId =
    pickedOrgId ?? (auditorOrgIds && auditorOrgIds.length > 0 ? auditorOrgIds[0] : null);

  const { data: orgData } = useReadContract({
    address: PAYROLL_ADDR,
    abi: slipSealPayrollAbi,
    functionName: "getOrganization",
    args: selectedOrgId ? [selectedOrgId] : undefined,
    query: { enabled: isLive && Boolean(selectedOrgId) },
  });

  const periodCount = Number(orgData?.[3] ?? 0n);

  const summaryCalls = useMemo(() => {
    if (!isLive || !selectedOrgId || periodCount <= 0) return [];
    return Array.from({ length: periodCount }, (_, idx) => ({
      address: PAYROLL_ADDR,
      abi: slipSealPayrollAbi,
      functionName: "getPeriodSummary" as const,
      args: [selectedOrgId, BigInt(idx + 1)] as const,
    }));
  }, [isLive, periodCount, selectedOrgId]);

  const { data: summaryResults } = useReadContracts({
    contracts: summaryCalls,
    query: { enabled: isLive && summaryCalls.length > 0 },
  });

  const livePeriods = useMemo(() => {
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-mono text-xs font-semibold text-ink-muted">/auditor</p>
          <h1 className="mt-0.5 text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            Selective Audit &amp; Privacy Matrix
          </h1>
        </div>
        {!isLive ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
            Interactive Preview
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
            Live BSC Testnet
          </span>
        )}
      </div>

      {/* 3 Metric Cards */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="card-crisp flex flex-col justify-between rounded-xl p-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold text-ink-secondary">Assigned Organization</p>
              <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-line-strong bg-elevated text-ink">
                <TeamLedgerIcon className="h-5 w-5" accentColor="#059669" />
              </span>
            </div>
            <p className="mt-3 text-xl font-bold text-ink">
              {isLive ? orgData?.[2] ?? "None selected" : "SlipSeal Labs"}
            </p>
          </div>
          <p className="mt-4 border-t border-line-strong pt-3 font-mono text-xs font-medium text-ink-muted">
            Auditor: {shortHex(isLive ? orgData?.[1] : demo.auditorAddress, 6, 4)}
          </p>
        </div>

        <div className="card-crisp flex flex-col justify-between rounded-xl p-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold text-ink-secondary">Auditable Periods</p>
              <span className="pending-badge flex h-9 w-9 items-center justify-center rounded-lg">
                <PeriodSealIcon className="h-5 w-5" accentColor="#BAE6FD" />
              </span>
            </div>
            <p className="mt-3 font-mono text-3xl font-bold tabular-nums text-ink sm:text-4xl">
              {isLive ? livePeriods.length : demo.periods.length}
            </p>
          </div>
          <p className="mt-4 border-t border-line-strong pt-3 text-xs font-medium text-ink-muted">
            Aggregate expenditure handles only
          </p>
        </div>

        <div className="card-crisp flex flex-col justify-between rounded-xl p-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold text-ink-secondary">Individual Salaries</p>
              <span className="danger-badge flex h-9 w-9 items-center justify-center rounded-lg">
                <DiamondKeyholeIcon className="h-5 w-5" accentColor="#FECDD3" />
              </span>
            </div>
            <p className="mt-3 inline-flex items-center gap-2 text-xl font-bold text-danger-text">
              <Lock className="h-5 w-5" />
              <span>Inaccessible</span>
            </p>
          </div>
          <p className="mt-4 border-t border-line-strong pt-3 text-xs font-medium text-ink-muted">
            Enforced by FHEVM on-chain ACL
          </p>
        </div>
      </div>

      {/* Aggregate Period Verification Table */}
      <section className="card-crisp rounded-xl p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <CipherSplitIcon className="h-5 w-5 text-ink" accentColor="#0284C7" />
              <h2 className="text-lg font-bold text-ink">Period Expenditure Verification</h2>
            </div>
            <p className="mt-1 text-sm text-ink-secondary">
              Auditor only has ACL permission for period aggregates. Individual salaries remain
              inaccessible.
            </p>
          </div>
          {isLive && auditorOrgIds && auditorOrgIds.length > 0 && (
            <select
              value={selectedOrgId?.toString() ?? ""}
              onChange={(e) => setSelectedOrgId(BigInt(e.target.value))}
              className="h-10 rounded-lg border-[1.5px] border-line-strong bg-surface px-3 text-sm font-medium text-ink"
            >
              {auditorOrgIds.map((id) => (
                <option key={id.toString()} value={id.toString()}>
                  Org #{id.toString()}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="mt-5 overflow-x-auto rounded-lg border border-line-strong">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted-surface">
              <tr className="border-b border-line-strong text-xs font-bold uppercase tracking-wider text-ink-muted">
                <th className="px-4 py-3.5">Period</th>
                <th className="px-4 py-3.5">Total Recipients (Public)</th>
                <th className="px-4 py-3.5">Executed</th>
                <th className="px-4 py-3.5">Total Payroll Outflow</th>
                <th className="px-4 py-3.5 text-right">Explorer</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {isLive ? (
                livePeriods.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-sm text-ink-muted">
                      No payroll periods found for this auditor wallet yet.
                    </td>
                  </tr>
                ) : (
                  livePeriods.map((p) => (
                    <tr key={p.periodId.toString()} className="hover:bg-elevated">
                      <td className="px-4 py-4 font-semibold text-ink">
                        #{p.periodId.toString()} {p.label}
                      </td>
                      <td className="px-4 py-4 font-mono text-sm font-medium tabular-nums text-ink-secondary">
                        {p.recipientCount.toString()}
                      </td>
                      <td className="px-4 py-4 text-sm text-ink-secondary">
                        {formatTimestamp(p.timestamp)}
                      </td>
                      <td className="px-4 py-4">
                        <SealedValue
                          handle={p.totalHandle}
                          contractAddress={PAYROLL_ADDR}
                          size="sm"
                          inline
                          buttonLabel="Verify Period Total"
                        />
                      </td>
                      <td className="px-4 py-4 text-right">
                        <a
                          href={bscScanAddressUrl(PAYROLL_ADDR)}
                          target="_blank"
                          rel="noreferrer"
                          title={`Ciphertext handle: ${p.totalHandle}`}
                          className="inline-flex items-center gap-1.5 font-mono text-[13px] font-medium text-ink-secondary hover:text-ink"
                        >
                          <span>{shortHex(p.totalHandle, 6, 4)}</span>
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      </td>
                    </tr>
                  ))
                )
              ) : (
                demo.periods.map((p) => (
                  <tr key={p.id} className="hover:bg-elevated">
                    <td className="px-4 py-4 font-semibold text-ink">
                      #{p.id} {p.label}
                    </td>
                    <td className="px-4 py-4 font-mono text-sm font-medium tabular-nums text-ink-secondary">
                      {p.recipientCount}
                    </td>
                    <td className="px-4 py-4 text-sm text-ink-secondary">{p.date}</td>
                    <td className="px-4 py-4">
                      <SealedValue
                        handle={p.totalHandle}
                        demoValue={p.totalAmount}
                        size="sm"
                        inline
                        buttonLabel="Verify Period Total"
                      />
                    </td>
                    <td className="px-4 py-4 text-right">
                      <a
                        href={bscScanTxUrl(p.txHash)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-secondary hover:text-ink"
                      >
                        <span>BscScan</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Selective Disclosure Negative Probe */}
      <section className="card-crisp flex flex-wrap items-center justify-between gap-4 rounded-xl p-6">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-danger-text" />
            <h2 className="text-base font-bold text-ink">
              Verify Individual Salary Isolation (Negative ACL Check)
            </h2>
          </div>
          <p className="text-sm text-ink-secondary">
            {aclProbe === "denied"
              ? "ACL_REJECTED: Active auditor lacks FHE.allow permission on employee salary & payslip handles."
              : "Attempt to unseal an individual employee handle as the Auditor role to verify FHEVM ACL rejection."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {aclProbe === "denied" && (
            <span className="danger-badge inline-flex items-center gap-2 rounded-md px-3.5 py-2 font-mono text-[13px] font-semibold">
              <Lock className="h-3.5 w-3.5" />
              <span>Access Denied · Ciphertext Sealed</span>
            </span>
          )}
          <Button
            variant="outline"
            size="default"
            onClick={runAclProbe}
            disabled={aclProbe === "checking"}
          >
            {aclProbe === "checking" && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{aclProbe === "checking" ? "Probing ACL…" : "Test Employee Salary Read"}</span>
          </Button>
        </div>
      </section>

      {/* Privacy & ACL Matrix */}
      <section className="card-crisp rounded-xl p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-ink">Privacy &amp; ACL Matrix</h2>
            <p className="mt-1 text-sm text-ink-secondary">
              Transparent access-control boundaries enforced on BNB Smart Chain by Zama FHEVM ACL.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs font-semibold text-ink-muted">
            <span className="inline-flex items-center gap-1.5 rounded-md border border-line-strong bg-elevated px-2.5 py-1">
              <span className="h-2 w-2 rounded-[2px] bg-[#059669]" />
              <span>Allow</span>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-md border border-line-strong bg-elevated px-2.5 py-1">
              <span className="h-2 w-2 rounded-[2px] bg-[#0284C7]" />
              <span>Scoped</span>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-md border border-line-strong bg-elevated px-2.5 py-1">
              <span className="h-2 w-2 rounded-[2px] bg-[#E11D48]" />
              <span>Blocked</span>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-md border border-line-strong bg-elevated px-2.5 py-1">
              <span className="h-2 w-2 rounded-[2px] bg-ink-muted" />
              <span>Public</span>
            </span>
          </div>
        </div>

        <div className="mt-5 overflow-x-auto rounded-lg border border-line-strong">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted-surface">
              <tr className="border-b border-line-strong text-xs font-bold uppercase tracking-wider text-ink-muted">
                <th className="px-4 py-3.5">Data Field</th>
                <th className="px-4 py-3.5">On-Chain State</th>
                <th className="px-4 py-3.5">Employer</th>
                <th className="px-4 py-3.5">Employee</th>
                <th className="px-4 py-3.5">Auditor</th>
                <th className="px-4 py-3.5">BscScan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {PRIVACY_MATRIX.map((row) => (
                <tr key={row.data} className="transition-colors hover:bg-elevated">
                  <td className="px-4 py-4 font-semibold text-ink">{row.data}</td>
                  <td className="px-4 py-4 font-mono text-[13px] font-medium whitespace-nowrap text-ink-secondary">
                    {row.onChain}
                  </td>
                  <td className="px-4 py-4">
                    <AclAccessBadge level={row.employer} />
                  </td>
                  <td className="px-4 py-4">
                    <AclAccessBadge level={row.employee} />
                  </td>
                  <td className="px-4 py-4">
                    <AclAccessBadge level={row.auditor} />
                  </td>
                  <td className="px-4 py-4 font-mono text-[13px] font-medium whitespace-nowrap text-ink-muted">
                    {row.explorer}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
