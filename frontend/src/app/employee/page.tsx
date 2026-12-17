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
  Wallet,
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
import { usdcMockAbi } from "@/lib/abis/usdcMock";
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
  const { decryptHandles, getDecrypted, clearHandle, pendingKey, error: decryptError } =
    useSlipSealDecrypt();
  const demo = useDemoStore();

  const isLive = IS_PAYROLL_DEPLOYED && isConnected;

  const [pickedOrgId, setSelectedOrgId] = useState<bigint | null>(null);
  const [unshieldOpen, setUnshieldOpen] = useState(false);

  const [demoRevealed, setDemoRevealed] = useState<Record<string, boolean>>({});
  const [demoDecryptingId, setDemoDecryptingId] = useState<string | null>(null);

  const { data: cusdcHandle, refetch: refetchCusdc } = useReadContract({
    address: ADDRESSES.cusdcMock,
    abi: confidentialUsdcAbi,
    functionName: "confidentialBalanceOf",
    args: address ? [address] : undefined,
    query: { enabled: isLive },
  });

  const { data: publicUsdcBalance, refetch: refetchPublicUsdc } = useReadContract({
    address: ADDRESSES.usdcMock,
    abi: usdcMockAbi,
    functionName: "balanceOf",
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

  const orgName =
    orgData?.[2] ?? (selectedOrgId ? `Org #${selectedOrgId.toString()}` : "SlipSeal Labs");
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-mono text-xs text-ink-muted">/employee</p>
          <h2 className="mt-0.5 text-2xl font-semibold tracking-tight text-ink">
            Employee Payslip Vault
          </h2>
        </div>
        {!isLive && (
          <span className="unsealed-badge rounded-full px-3 py-1 text-xs font-medium">
            Interactive Preview
          </span>
        )}
      </div>

      {/* Hero Personal Balance Card */}
      <section className="card-crisp overflow-hidden rounded-2xl">
        <div className="dot-matrix border-b border-line px-6 py-4">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-line bg-surface/95 px-4 py-3 backdrop-blur-xs">
            <div className="flex items-center gap-2.5">
              <span className="unsealed-badge flex h-8 w-8 items-center justify-center rounded-lg">
                <Lock className="h-4 w-4" />
              </span>
              <div>
                <p className="text-xs font-semibold text-ink">Confidential Payroll Vault</p>
                <p className="text-[11px] text-ink-secondary">
                  Unseal locally with EIP-712 or convert 1:1 back to public USDCMock
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setUnshieldOpen(true)}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-cta px-4 text-xs font-semibold text-cta-text transition-colors hover:bg-cta-hover"
            >
              <ArrowDownToLine className="h-3.5 w-3.5" />
              <span>Unshield to Public USDC</span>
            </button>
          </div>
        </div>

        <div className="grid divide-y divide-line md:grid-cols-3 md:divide-x md:divide-y-0">
          <div className="p-6 md:col-span-2">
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

          <div className="flex flex-col justify-between bg-elevated/60 p-6">
            <div>
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-ink-secondary">Public USDCMock Wallet</p>
                <Wallet className="h-3.5 w-3.5 text-ink-muted" />
              </div>
              <p className="mt-3 font-mono text-2xl font-semibold tabular-nums text-ink">
                ${formatUsdc(isLive ? publicUsdcBalance : demo.publicUsdcBalance)}
              </p>
            </div>
            <p className="mt-3 text-[11px] text-ink-muted">
              1:1 ERC-20 destination when unshielding completes
            </p>
          </div>
        </div>
      </section>

      {decryptError && (
        <p className="danger-badge rounded-lg px-4 py-2.5 text-xs">{decryptError}</p>
      )}

      {/* My Sealed Payslips Table */}
      <section className="card-crisp rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-base font-semibold text-ink">My Sealed Payslips</h3>
          {isLive && employeeOrgIds && employeeOrgIds.length > 0 && (
            <select
              value={selectedOrgId?.toString() ?? ""}
              onChange={(e) => setSelectedOrgId(BigInt(e.target.value))}
              className="h-8 rounded-lg border border-line bg-surface px-2.5 text-xs text-ink"
            >
              {employeeOrgIds.map((id) => (
                <option key={id.toString()} value={id.toString()}>
                  Org #{id.toString()}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="mt-4 overflow-x-auto rounded-lg border border-line">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted-surface">
              <tr className="border-b border-line text-xs font-medium uppercase tracking-wider text-ink-muted">
                <th className="px-4 py-3">Period</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Organization</th>
                <th className="px-4 py-3">Net Pay</th>
                <th className="px-4 py-3 text-right">Action</th>
                <th className="px-4 py-3 text-right">Tx / BscScan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {isLive ? (
                livePayslips.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-xs text-ink-muted">
                      No sealed payslips recorded yet for this wallet on BSC Testnet.
                    </td>
                  </tr>
                ) : (
                  livePayslips.map((slip) => {
                    const gross = getDecrypted(slip.gross);
                    const bonus = getDecrypted(slip.bonus);
                    const deduction = getDecrypted(slip.deduction);
                    const net = getDecrypted(slip.net);
                    const unsealed = net !== undefined;
                    const busy = pendingKey === slip.net;
                    return (
                      <tr key={slip.periodId.toString()} className="hover:bg-elevated">
                        <td className="px-4 py-3.5 font-medium text-ink">
                          Period #{slip.periodId.toString()}
                        </td>
                        <td className="px-4 py-3.5 text-xs text-ink-secondary">
                          {formatTimestamp(slip.timestamp)}
                        </td>
                        <td className="px-4 py-3.5 text-xs text-ink-secondary">{orgName}</td>
                        <td className="px-4 py-3.5">
                          {unsealed ? (
                            <div className="space-y-1">
                              <span className="unsealed-badge inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums">
                                <LockOpen className="h-3 w-3" />${formatUsdc(net)} cUSDC
                              </span>
                              {(gross !== undefined ||
                                bonus !== undefined ||
                                deduction !== undefined) && (
                                <p className="font-mono text-[11px] tabular-nums text-ink-muted">
                                  Gross ${formatUsdc(gross)} · Bonus ${formatUsdc(bonus)} · Deduct $
                                  {formatUsdc(deduction)}
                                </p>
                              )}
                            </div>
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
                        <td className="px-4 py-3.5 text-right">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              if (unsealed) {
                                clearHandle(slip.gross);
                                clearHandle(slip.bonus);
                                clearHandle(slip.deduction);
                                clearHandle(slip.net);
                              } else {
                                decryptHandles(
                                  [
                                    { handle: slip.gross, contractAddress: PAYROLL_ADDR },
                                    { handle: slip.bonus, contractAddress: PAYROLL_ADDR },
                                    { handle: slip.deduction, contractAddress: PAYROLL_ADDR },
                                    { handle: slip.net, contractAddress: PAYROLL_ADDR },
                                  ],
                                  slip.net,
                                );
                              }
                            }}
                            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-xs font-medium text-ink hover:bg-muted-surface"
                          >
                            {busy ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : unsealed ? (
                              <EyeOff className="h-3 w-3" />
                            ) : (
                              <Eye className="h-3 w-3" />
                            )}
                            <span>{unsealed ? "Hide" : "Unseal"}</span>
                          </button>
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <a
                            href={bscScanAddressUrl(PAYROLL_ADDR)}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-xs text-ink-secondary hover:text-ink"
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
                    <tr key={slip.id} className="transition-colors hover:bg-elevated">
                      <td className="px-4 py-3.5 font-medium text-ink">{slip.periodLabel}</td>
                      <td className="px-4 py-3.5 text-xs text-ink-secondary">{slip.date}</td>
                      <td className="px-4 py-3.5 text-xs text-ink-secondary">
                        {slip.organization}
                      </td>
                      <td className="px-4 py-3.5">
                        {busy ? (
                          <span className="pending-badge inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px]">
                            <Loader2 className="h-3 w-3 animate-spin" />
                            <span>Decrypting…</span>
                          </span>
                        ) : revealed ? (
                          <div className="space-y-1">
                            <span className="unsealed-badge inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums">
                              <LockOpen className="h-3 w-3" />${formatUsdc(slip.netAmount)} cUSDC
                            </span>
                            <p className="font-mono text-[11px] tabular-nums text-ink-muted">
                              Gross ${formatUsdc(slip.grossAmount)} · Bonus $
                              {formatUsdc(slip.bonusAmount)} · Deduct $
                              {formatUsdc(slip.deductionAmount)}
                            </p>
                          </div>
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
                      <td className="px-4 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => toggleDemoPayslip(slip.id)}
                          disabled={busy}
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-xs font-medium text-ink transition-colors hover:bg-muted-surface"
                        >
                          {revealed ? (
                            <>
                              <EyeOff className="h-3 w-3 text-ink-secondary" />
                              <span>Hide</span>
                            </>
                          ) : (
                            <>
                              <Eye className="h-3 w-3 text-ink-secondary" />
                              <span>Unseal</span>
                            </>
                          )}
                        </button>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <a
                          href={bscScanTxUrl(slip.txHash)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-ink-secondary hover:text-ink"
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
          if (isLive) {
            refetchCusdc();
            refetchPublicUsdc();
          }
        }}
      />
    </div>
  );
}
