"use client";

import { useMemo, useState } from "react";
import { useAccount, useReadContract, useReadContracts } from "wagmi";
import { ArrowDownToLine, FileCheck2, Loader2, Lock, LockOpen } from "lucide-react";
import type { Address } from "viem";
import { ADDRESSES, IS_PAYROLL_DEPLOYED } from "@/lib/contracts";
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
      <div className="rounded-2xl border border-line bg-surface p-8 text-center">
        <FileCheck2 className="mx-auto h-8 w-8 text-seal" />
        <h2 className="mt-3 text-lg font-semibold text-ink">Connect your Employee wallet</h2>
        <p className="mx-auto mt-1 max-w-md text-sm text-ink-muted">
          View your confidential cUSDCMock balance, unseal individual payslips, and unshield funds
          to public USDCMock 1:1.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Personal balance card */}
      <section className="rounded-2xl border border-line bg-surface p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-ink-muted">My confidential balance</p>
            <div className="mt-2.5">
              <SealedValue
                handle={cusdcHandle as string | undefined}
                contractAddress={ADDRESSES.cusdcMock}
                size="lg"
                buttonLabel="Unseal balance"
              />
            </div>
            <p className="mt-2 text-xs text-ink-muted">
              Only your connected wallet can decrypt this ERC-7984 balance.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setUnshieldOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-seal px-4 py-2.5 text-sm font-medium text-white hover:bg-seal-hover"
          >
            <ArrowDownToLine className="h-4 w-4" />
            <span>Unshield to public USDC</span>
          </button>
        </div>
      </section>

      {!IS_PAYROLL_DEPLOYED ? (
        <DeploymentNotice />
      ) : (
        <section className="rounded-2xl border border-line bg-surface p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-ink">My sealed payslips</h2>
              <p className="mt-0.5 text-xs text-ink-muted">
                Unseal any row to decrypt gross, bonus, deduction, and net paid locally with one EIP-712 signature.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {employeeOrgIds && employeeOrgIds.length > 0 && (
                <select
                  value={selectedOrgId?.toString() ?? ""}
                  onChange={(e) => setSelectedOrgId(BigInt(e.target.value))}
                  aria-label="Select organization"
                  className="rounded-lg border border-line bg-canvas px-3 py-2 text-xs font-medium text-ink"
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

          {decryptError && (
            <p className="mt-4 rounded-lg border border-danger/20 bg-danger-soft px-3 py-2 text-xs text-danger">
              {decryptError}
            </p>
          )}

          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-line text-xs text-ink-muted">
                  <th className="py-2.5 pr-4 font-medium">Period</th>
                  <th className="py-2.5 pr-4 font-medium">Date</th>
                  <th className="py-2.5 pr-4 font-medium">Gross</th>
                  <th className="py-2.5 pr-4 font-medium">Bonus</th>
                  <th className="py-2.5 pr-4 font-medium">Deduction</th>
                  <th className="py-2.5 pr-4 font-medium">Net paid</th>
                  <th className="py-2.5 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {payslips.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-xs text-ink-muted">
                      {selectedOrgId
                        ? `No payslips recorded yet for your wallet in Org #${selectedOrgId.toString()}.`
                        : "Select or enter an organization ID to check your payslip history."}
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
                      <tr key={slip.periodId.toString()}>
                        <td className="py-3 pr-4">
                          <p className="font-medium text-ink">{slip.label}</p>
                          <p className="font-mono text-xs text-ink-muted">
                            {shortHex(slip.net, 6, 4)}
                          </p>
                        </td>
                        <td className="py-3 pr-4 text-xs text-ink-muted">
                          {formatTimestamp(slip.timestamp)}
                        </td>
                        <td className="py-3 pr-4 tabular-nums text-xs">
                          {gross !== undefined ? formatUsdc(gross) : "••••"}
                        </td>
                        <td className="py-3 pr-4 tabular-nums text-xs text-seal">
                          {bonus !== undefined ? `+${formatUsdc(bonus)}` : "••••"}
                        </td>
                        <td className="py-3 pr-4 tabular-nums text-xs text-danger">
                          {deduction !== undefined ? `-${formatUsdc(deduction)}` : "••••"}
                        </td>
                        <td className="py-3 pr-4">
                          {unsealed ? (
                            <span className="inline-flex items-center gap-1 rounded-md bg-seal-soft px-2 py-0.5 text-xs font-semibold tabular-nums text-seal">
                              <LockOpen className="h-3 w-3" />
                              {formatUsdc(net)} cUSDC
                            </span>
                          ) : (
                            <span className="sealed-pattern inline-flex items-center gap-1 rounded-md border border-brass-line px-2 py-0.5 text-xs font-medium text-brass">
                              <Lock className="h-3 w-3" />
                              Sealed
                            </span>
                          )}
                        </td>
                        <td className="py-3 text-right">
                          {isInitializedHandle(slip.net) && !unsealed ? (
                            <button
                              type="button"
                              onClick={() => handleUnsealPayslip(slip)}
                              disabled={busy}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-seal px-3 py-1.5 text-xs font-medium text-white hover:bg-seal-hover disabled:opacity-60"
                            >
                              {busy ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <LockOpen className="h-3.5 w-3.5" />
                              )}
                              <span>{busy ? "Unsealing…" : "Unseal payslip"}</span>
                            </button>
                          ) : (
                            <span className="text-xs text-seal">Decrypted locally</span>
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
