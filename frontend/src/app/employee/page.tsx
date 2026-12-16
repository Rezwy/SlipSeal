"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useAccount, useReadContract, useReadContracts } from "wagmi";
import {
  ArrowDownToLine,
  ExternalLink,
  Eye,
  FileCheck2,
  Loader2,
  Lock,
  LockOpen,
} from "lucide-react";
import type { Address } from "viem";
import { ADDRESSES, IS_PAYROLL_DEPLOYED, bscScanAddressUrl } from "@/lib/contracts";
import { slipSealPayrollAbi } from "@/lib/abis/slipSealPayroll";
import { confidentialUsdcAbi } from "@/lib/abis/confidentialUsdc";
import {
  formatTimestamp,
  formatUsdc,
  isInitializedHandle,
  shortHex,
} from "@/lib/format";
import { useSlipSealDecrypt } from "@/hooks/useSlipSealDecrypt";
import { SealedValue } from "@/components/SealedValue";
import { UnshieldModal } from "@/components/UnshieldModal";
import { DeploymentNotice } from "@/components/DeploymentNotice";

const PAYROLL_ADDR = (IS_PAYROLL_DEPLOYED
  ? ADDRESSES.payroll
  : "0x0000000000000000000000000000000000000000") as Address;

export default function EmployeePage() {
  const { address, isConnected } = useAccount();
  const { decryptHandles, getDecrypted, pendingKey, error: decryptError } = useSlipSealDecrypt();

  const [pickedOrgId, setSelectedOrgId] = useState<bigint | null>(null);
  const [manualOrgInput, setManualOrgInput] = useState("");
  const [unshieldOpen, setUnshieldOpen] = useState(false);

  const { data: cusdcHandle, refetch: refetchCusdc } = useReadContract({
    address: ADDRESSES.cusdcMock,
    abi: confidentialUsdcAbi,
    functionName: "confidentialBalanceOf",
    args: address ? [address] : undefined,
    query: { enabled: Boolean(address) },
  });

  const { data: employeeOrgIds } = useReadContract({
    address: PAYROLL_ADDR,
    abi: slipSealPayrollAbi,
    functionName: "getEmployeeOrgIds",
    args: address ? [address] : undefined,
    query: { enabled: IS_PAYROLL_DEPLOYED && Boolean(address) },
  });

  const selectedOrgId =
    pickedOrgId ?? (employeeOrgIds && employeeOrgIds.length > 0 ? employeeOrgIds[0] : null);

  const { data: orgData } = useReadContract({
    address: PAYROLL_ADDR,
    abi: slipSealPayrollAbi,
    functionName: "getOrganization",
    args: selectedOrgId ? [selectedOrgId] : undefined,
    query: { enabled: IS_PAYROLL_DEPLOYED && Boolean(selectedOrgId) },
  });

  const orgName = orgData?.[2] ?? (selectedOrgId ? `Org #${selectedOrgId.toString()}` : "—");
  const periodCount = Number(orgData?.[3] ?? 0n);

  const payslipCalls = useMemo(() => {
    if (!selectedOrgId || !address || periodCount <= 0) return [];
    return Array.from({ length: periodCount }, (_, idx) => ({
      address: PAYROLL_ADDR,
      abi: slipSealPayrollAbi,
      functionName: "getPayslip" as const,
      args: [selectedOrgId, BigInt(idx + 1), address] as const,
    }));
  }, [address, periodCount, selectedOrgId]);

  const summaryCalls = useMemo(() => {
    if (!selectedOrgId || periodCount <= 0) return [];
    return Array.from({ length: periodCount }, (_, idx) => ({
      address: PAYROLL_ADDR,
      abi: slipSealPayrollAbi,
      functionName: "getPeriodSummary" as const,
      args: [selectedOrgId, BigInt(idx + 1)] as const,
    }));
  }, [periodCount, selectedOrgId]);

  const { data: payslipResults } = useReadContracts({
    contracts: payslipCalls,
    query: { enabled: IS_PAYROLL_DEPLOYED && payslipCalls.length > 0 },
  });

  const { data: summaryResults } = useReadContracts({
    contracts: summaryCalls,
    query: { enabled: IS_PAYROLL_DEPLOYED && summaryCalls.length > 0 },
  });

  const payslips = useMemo(() => {
    const list: {
      periodId: bigint;
      label: string;
      timestamp: bigint;
      gross: string;
      bonus: string;
      deduction: string;
      net: string;
    }[] = [];

    for (let i = 0; i < payslipCalls.length; i++) {
      const slipRes = payslipResults?.[i];
      if (!slipRes || slipRes.status !== "success") continue;
      const slip = slipRes.result;
      if (!slip.exists) continue;
      const sumRes = summaryResults?.[i];
      const label =
        sumRes && sumRes.status === "success" ? sumRes.result[1] : `Period #${i + 1}`;
      list.push({
        periodId: slip.periodId,
        label,
        timestamp: slip.timestamp,
        gross: slip.encryptedGross,
        bonus: slip.encryptedBonus,
        deduction: slip.encryptedDeduction,
        net: slip.encryptedNetAmount,
      });
    }
    return list.reverse();
  }, [payslipCalls.length, payslipResults, summaryResults]);

  const handleUnsealPayslip = async (slip: (typeof payslips)[number]) => {
    await decryptHandles(
      [
        { handle: slip.gross, contractAddress: PAYROLL_ADDR },
        { handle: slip.bonus, contractAddress: PAYROLL_ADDR },
        { handle: slip.deduction, contractAddress: PAYROLL_ADDR },
        { handle: slip.net, contractAddress: PAYROLL_ADDR },
      ],
      slip.net,
    );
  };

  if (!isConnected) {
    return (
      <div className="rounded-xl border border-line bg-surface p-10 text-center">
        <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-xl border border-unsealed-border bg-unsealed-bg text-unsealed-text">
          <FileCheck2 className="h-5 w-5" />
        </span>
        <h2 className="mt-4 text-lg font-semibold text-ink">Connect your Employee wallet</h2>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-ink-secondary">
          Inspect your confidential cUSDCMock balance, unseal your own payslips locally, and
          unshield to public USDCMock 1:1.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Personal Balance Hero Card (LlamaPay + Sablier inspired) */}
      <section className="rounded-xl border border-line bg-surface p-6">
        <div className="flex flex-wrap items-center justify-between gap-5">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-ink-muted">
              Personal Confidential Balance
            </p>
            <div className="mt-3">
              <SealedValue
                handle={cusdcHandle as string | undefined}
                contractAddress={ADDRESSES.cusdcMock}
                size="lg"
                buttonLabel="Unseal Balance"
              />
            </div>
            <p className="mt-2.5 text-xs text-ink-secondary">
              Only your connected wallet can decrypt this ERC-7984 balance via EIP-712 permit.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setUnshieldOpen(true)}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-gold px-5 text-sm font-semibold text-on-gold transition-colors hover:bg-gold-hover"
          >
            <ArrowDownToLine className="h-4 w-4" />
            <span>Unshield to Public USDC</span>
          </button>
        </div>
      </section>

      {!IS_PAYROLL_DEPLOYED ? (
        <DeploymentNotice />
      ) : (
        <section className="rounded-xl border border-line bg-surface p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-medium text-ink">My Sealed Payslips</h2>
              <p className="mt-0.5 text-xs text-ink-secondary">
                One EIP-712 signature unseals gross, bonus, deduction, and net pay strictly in memory.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {employeeOrgIds && employeeOrgIds.length > 0 && (
                <select
                  value={selectedOrgId?.toString() ?? ""}
                  onChange={(e) => setSelectedOrgId(BigInt(e.target.value))}
                  aria-label="Select organization"
                  className="h-10 rounded-lg border border-line bg-muted-surface px-3 text-xs font-medium text-ink"
                >
                  {employeeOrgIds.map((id) => (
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

          {decryptError && (
            <p className="mt-4 rounded-lg border border-danger-text/30 bg-danger-bg px-3 py-2 text-xs text-danger-text">
              {decryptError}
            </p>
          )}

          <div className="mt-5 overflow-x-auto rounded-lg border border-line">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted-surface">
                <tr className="border-b border-line text-xs uppercase tracking-wider text-ink-muted">
                  <th className="px-4 py-3 font-medium">Period</th>
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Organization</th>
                  <th className="px-4 py-3 font-medium">Breakdown</th>
                  <th className="px-4 py-3 font-medium">Net Pay</th>
                  <th className="px-4 py-3 font-medium">Tx Proof</th>
                  <th className="px-4 py-3 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {payslips.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-12 text-center">
                      <p className="text-sm font-medium text-ink">No sealed payslips yet</p>
                      <p className="mx-auto mt-1 max-w-md text-xs text-ink-secondary">
                        {selectedOrgId
                          ? `Your wallet has not received a payslip in ${orgName} yet.`
                          : "To test as an employee, create an organization and run batch payroll with this wallet address in the Employer Console."}
                      </p>
                      <Link
                        href="/employer"
                        className="mt-4 inline-flex h-9 items-center rounded-lg border border-line-strong bg-elevated px-4 text-xs font-medium text-gold hover:border-gold/50"
                      >
                        Go to Employer Console
                      </Link>
                    </td>
                  </tr>
                ) : (
                  payslips.map((slip) => {
                    const gross = getDecrypted(slip.gross);
                    const bonus = getDecrypted(slip.bonus);
                    const deduction = getDecrypted(slip.deduction);
                    const net = getDecrypted(slip.net);
                    const unsealed = net !== undefined;
                    const busy = pendingKey === slip.net;

                    return (
                      <tr key={slip.periodId.toString()} className="hover:bg-elevated/40">
                        <td className="px-4 py-3">
                          <p className="font-medium text-ink">{slip.label}</p>
                          <p className="font-mono text-[11px] text-ink-muted">
                            {shortHex(slip.net, 6, 4)}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-xs text-ink-secondary">
                          {formatTimestamp(slip.timestamp)}
                        </td>
                        <td className="px-4 py-3 text-xs text-ink-secondary">{orgName}</td>
                        <td className="px-4 py-3 font-mono text-xs tabular-nums">
                          {unsealed ? (
                            <span className="text-ink-secondary">
                              {gross !== undefined ? formatUsdc(gross) : "—"} /{" "}
                              <span className="text-unsealed-text">
                                +{bonus !== undefined ? formatUsdc(bonus) : "0.00"}
                              </span>{" "}
                              /{" "}
                              <span className="text-danger-text">
                                -{deduction !== undefined ? formatUsdc(deduction) : "0.00"}
                              </span>
                            </span>
                          ) : (
                            <span className="text-ink-muted">•••• / •••• / ••••</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          {unsealed ? (
                            <span className="unsealed-badge inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-mono text-xs font-semibold tabular-nums">
                              <LockOpen className="h-3 w-3" />
                              {formatUsdc(net)} cUSDC
                            </span>
                          ) : (
                            <span className="sealed-badge inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium">
                              <Lock className="h-3 w-3" />
                              Sealed
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <a
                            href={bscScanAddressUrl(PAYROLL_ADDR)}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-xs text-ink-secondary hover:text-gold"
                          >
                            <span>BscScan</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </td>
                        <td className="px-4 py-3 text-right">
                          {busy ? (
                            <span className="pending-badge inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs">
                              <Loader2 className="h-3 w-3 animate-spin" />
                              <span>Decrypting…</span>
                            </span>
                          ) : isInitializedHandle(slip.net) && !unsealed ? (
                            <button
                              type="button"
                              onClick={() => handleUnsealPayslip(slip)}
                              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line-strong bg-elevated px-3 text-xs font-medium text-ink hover:border-gold/50 hover:text-gold"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              <span>Unseal</span>
                            </button>
                          ) : (
                            <span className="text-xs text-unsealed-text">Decrypted Locally</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <UnshieldModal
        open={unshieldOpen}
        onClose={() => setUnshieldOpen(false)}
        onSuccess={() => refetchCusdc()}
      />
    </div>
  );
}
