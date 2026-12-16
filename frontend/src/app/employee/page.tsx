"use client";

import { useMemo, useState } from "react";
import { useAccount, useReadContract, useReadContracts } from "wagmi";
import {
  ArrowDownToLine,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  LockOpen,
} from "lucide-react";
import type { Address } from "viem";
import {
  ADDRESSES,
  IS_PAYROLL_DEPLOYED,
  bscScanAddressUrl,
  bscScanTxUrl,
} from "@/lib/contracts";
import { slipSealPayrollAbi } from "@/lib/abis/slipSealPayroll";
import { confidentialUsdcAbi } from "@/lib/abis/confidentialUsdc";
import { formatTimestamp, formatUsdc } from "@/lib/format";
import { useSlipSealDecrypt } from "@/hooks/useSlipSealDecrypt";
import { SealedValue } from "@/components/SealedValue";
import { UnshieldModal } from "@/components/UnshieldModal";
import { useDemoStore } from "@/lib/demo-store";

const PAYROLL_ADDR = (IS_PAYROLL_DEPLOYED
  ? ADDRESSES.payroll
  : "0x0000000000000000000000000000000000000000") as Address;

export default function EmployeePage() {
  const { address, isConnected } = useAccount();
  const { decryptHandles, getDecrypted, pendingKey, error: decryptError } = useSlipSealDecrypt();
  const demo = useDemoStore();

  const isLive = IS_PAYROLL_DEPLOYED && isConnected;

  const [pickedOrgId, setSelectedOrgId] = useState<bigint | null>(null);
  const [unshieldOpen, setUnshieldOpen] = useState(false);

  // Demo payslip unseal states
  const [demoRevealed, setDemoRevealed] = useState<Record<string, boolean>>({});
  const [demoDecryptingId, setDemoDecryptingId] = useState<string | null>(null);

  const { data: cusdcHandle, refetch: refetchCusdc } = useReadContract({
    address: ADDRESSES.cusdcMock,
    abi: confidentialUsdcAbi,
    functionName: "confidentialBalanceOf",
    args: address ? [address] : undefined,
    query: { enabled: isLive },
  });

  const { data: employeeOrgIds } = useReadContract({
    address: PAYROLL_ADDR,
    abi: slipSealPayrollAbi,
    functionName: "getEmployeeOrgIds",
    args: address ? [address] : undefined,
    query: { enabled: isLive },
  });

  const selectedOrgId =
    pickedOrgId ?? (employeeOrgIds && employeeOrgIds.length > 0 ? employeeOrgIds[0] : null);

  const { data: orgData } = useReadContract({
    address: PAYROLL_ADDR,
    abi: slipSealPayrollAbi,
    functionName: "getOrganization",
    args: selectedOrgId ? [selectedOrgId] : undefined,
    query: { enabled: isLive && Boolean(selectedOrgId) },
  });

  const orgName = orgData?.[2] ?? (selectedOrgId ? `Org #${selectedOrgId.toString()}` : "SlipSeal Labs");
  const periodCount = Number(orgData?.[3] ?? 0n);

  const payslipCalls = useMemo(() => {
    if (!isLive || !selectedOrgId || !address || periodCount <= 0) return [];
    return Array.from({ length: periodCount }, (_, idx) => ({
      address: PAYROLL_ADDR,
      abi: slipSealPayrollAbi,
      functionName: "getPayslip" as const,
      args: [selectedOrgId, BigInt(idx + 1), address] as const,
    }));
  }, [address, isLive, periodCount, selectedOrgId]);

  const { data: payslipResults } = useReadContracts({
    contracts: payslipCalls,
    query: { enabled: isLive && payslipCalls.length > 0 },
  });

  const livePayslips = useMemo(() => {
    const list: {
      periodId: bigint;
      timestamp: bigint;
      gross: string;
      bonus: string;
      deduction: string;
      net: string;
    }[] = [];
    for (let i = 0; i < payslipCalls.length; i++) {
      const slipRes = payslipResults?.[i];
      if (!slipRes || slipRes.status !== "success" || !slipRes.result.exists) continue;
      const s = slipRes.result;
      list.push({
        periodId: s.periodId,
        timestamp: s.timestamp,
        gross: s.encryptedGross,
        bonus: s.encryptedBonus,
        deduction: s.encryptedDeduction,
        net: s.encryptedNetAmount,
      });
    }
    return list.reverse();
  }, [payslipCalls.length, payslipResults]);

  const toggleDemoPayslip = (id: string) => {
    if (demoRevealed[id]) {
      setDemoRevealed((prev) => ({ ...prev, [id]: false }));
      return;
    }
    setDemoDecryptingId(id);
    window.setTimeout(() => {
      setDemoDecryptingId(null);
      setDemoRevealed((prev) => ({ ...prev, [id]: true }));
    }, 580);
  };

  return (
    <div className="space-y-6">
      {/* Page Title */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-mono text-xs text-ink-muted">/employee</p>
          <h2 className="mt-0.5 text-2xl font-semibold tracking-tight text-ink">
            Employee Payslip Vault
          </h2>
        </div>
        {!isLive && (
          <span className="rounded-full border border-gold/25 bg-gold-tint px-3 py-1 text-xs font-medium text-gold">
            Interactive Preview
          </span>
        )}
      </div>

      {/* Hero Personal Balance Card (matches 03-employee-vault-unshield-modal.jpg) */}
      <section className="rounded-xl border border-line bg-surface p-6">
        <div className="flex flex-wrap items-center justify-between gap-5">
          <div>
            <p className="text-xs font-medium text-ink-secondary">
              Total Sealed Balance (cUSDC)
            </p>
            <div className="mt-3">
              {isLive ? (
                <SealedValue
                  handle={cusdcHandle as string | undefined}
                  contractAddress={ADDRESSES.cusdcMock}
                  size="lg"
                  buttonLabel="Unseal Balance"
                />
              ) : (
                <SealedValue
                  handle={demo.payslips[0]?.handle}
                  demoValue={demo.employeeBalance}
                  defaultUnsealed={true}
                  size="lg"
                  buttonLabel="Unseal Balance"
                />
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setUnshieldOpen(true)}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-gold px-5 text-sm font-semibold text-on-gold transition-colors hover:bg-gold-hover"
            >
              <ArrowDownToLine className="h-4 w-4" />
              <span>Unshield to Public USDC</span>
            </button>
          </div>
        </div>
      </section>

      {decryptError && (
        <p className="rounded-lg border border-danger-text/30 bg-danger-bg px-4 py-2.5 text-xs text-danger-text">
          {decryptError}
        </p>
      )}

      {/* My Sealed Payslips Table */}
      <section className="rounded-xl border border-line bg-surface p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-base font-semibold text-ink">My Sealed Payslips</h3>
          {isLive && employeeOrgIds && employeeOrgIds.length > 0 && (
            <select
              value={selectedOrgId?.toString() ?? ""}
              onChange={(e) => setSelectedOrgId(BigInt(e.target.value))}
              className="h-8 rounded-lg border border-line bg-muted-surface px-2.5 text-xs text-ink"
            >
              {employeeOrgIds.map((id) => (
                <option key={id.toString()} value={id.toString()}>
                  Org #{id.toString()}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-line text-xs font-medium uppercase tracking-wider text-ink-muted">
                <th className="py-3 pr-4">Period</th>
                <th className="py-3 pr-4">Date</th>
                <th className="py-3 pr-4">Organization</th>
                <th className="py-3 pr-4">Net Pay</th>
                <th className="py-3 pr-4 text-right">Action</th>
                <th className="py-3 text-right">Tx / BscScan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {isLive ? (
                livePayslips.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-xs text-ink-muted">
                      No sealed payslips recorded yet for this wallet on BSC Testnet.
                    </td>
                  </tr>
                ) : (
                  livePayslips.map((slip) => {
                    const net = getDecrypted(slip.net);
                    const unsealed = net !== undefined;
                    const busy = pendingKey === slip.net;
                    return (
                      <tr key={slip.periodId.toString()} className="hover:bg-elevated/35">
                        <td className="py-3.5 pr-4 font-medium text-ink">
                          Period #{slip.periodId.toString()}
                        </td>
                        <td className="py-3.5 pr-4 text-xs text-ink-secondary">
                          {formatTimestamp(slip.timestamp)}
                        </td>
                        <td className="py-3.5 pr-4 text-xs text-ink-secondary">{orgName}</td>
                        <td className="py-3.5 pr-4">
                          {unsealed ? (
                            <span className="unsealed-badge inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums">
                              <LockOpen className="h-3 w-3" />${formatUsdc(net)} cUSDC
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-2 font-mono text-sm text-ink-muted">
                              ••••••
                              <span className="sealed-badge inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-sans text-[11px]">
                                <Lock className="h-2.5 w-2.5" />
                                Sealed
                              </span>
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 pr-4 text-right">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              decryptHandles(
                                [
                                  { handle: slip.gross, contractAddress: PAYROLL_ADDR },
                                  { handle: slip.bonus, contractAddress: PAYROLL_ADDR },
                                  { handle: slip.deduction, contractAddress: PAYROLL_ADDR },
                                  { handle: slip.net, contractAddress: PAYROLL_ADDR },
                                ],
                                slip.net,
                              )
                            }
                            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-gold/40 bg-gold-tint px-3 text-xs font-medium text-gold hover:bg-gold hover:text-on-gold"
                          >
                            {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Eye className="h-3 w-3" />}
                            <span>{unsealed ? "Re-seal" : "Unseal"}</span>
                          </button>
                        </td>
                        <td className="py-3.5 text-right">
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
                      </tr>
                    );
                  })
                )
              ) : (
                demo.payslips.map((slip) => {
                  const revealed = Boolean(demoRevealed[slip.id]);
                  const busy = demoDecryptingId === slip.id;
                  return (
                    <tr key={slip.id} className="transition-colors hover:bg-elevated/35">
                      <td className="py-3.5 pr-4 font-medium text-ink">{slip.periodLabel}</td>
                      <td className="py-3.5 pr-4 text-xs text-ink-secondary">{slip.date}</td>
                      <td className="py-3.5 pr-4 text-xs text-ink-secondary">
                        {slip.organization}
                      </td>
                      <td className="py-3.5 pr-4">
                        {busy ? (
                          <span className="pending-badge inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px]">
                            <Loader2 className="h-3 w-3 animate-spin" />
                            <span>Decrypting…</span>
                          </span>
                        ) : revealed ? (
                          <span className="unsealed-badge inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums">
                            <LockOpen className="h-3 w-3" />${formatUsdc(slip.netAmount)} cUSDC
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-2 font-mono text-sm tracking-widest text-ink-muted">
                            ••••••
                            <span className="sealed-badge inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-sans text-[11px] tracking-normal">
                              <Lock className="h-2.5 w-2.5" />
                              Sealed
                            </span>
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 pr-4 text-right">
                        <button
                          type="button"
                          onClick={() => toggleDemoPayslip(slip.id)}
                          disabled={busy}
                          className={
                            revealed
                              ? "inline-flex h-8 items-center gap-1.5 rounded-lg border border-line-strong bg-elevated px-3 text-xs font-medium text-ink-secondary hover:text-ink"
                              : "inline-flex h-8 items-center gap-1.5 rounded-lg border border-gold/45 bg-gold-tint px-3.5 text-xs font-medium text-gold transition-colors hover:bg-gold hover:text-on-gold"
                          }
                        >
                          {revealed ? (
                            <>
                              <EyeOff className="h-3 w-3" />
                              <span>Hide</span>
                            </>
                          ) : (
                            <span>Unseal</span>
                          )}
                        </button>
                      </td>
                      <td className="py-3.5 text-right">
                        <a
                          href={bscScanTxUrl(slip.txHash)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-ink-secondary hover:text-gold"
                        >
                          <span>BscScan</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      <UnshieldModal
        open={unshieldOpen}
        onClose={() => setUnshieldOpen(false)}
        demoMode={!isLive}
        onSuccess={() => {
          if (isLive) refetchCusdc();
        }}
      />
    </div>
  );
}
