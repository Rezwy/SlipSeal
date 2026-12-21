"use client";

import { useMemo, useState } from "react";
import { useAccount, useReadContract, useReadContracts } from "wagmi";
import { ExternalLink, Loader2, Lock, LockOpen, Wallet } from "lucide-react";
import { SealedLedgerIcon } from "@/components/SlipSealIcons";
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
import { InteractiveHoverButton } from "@/components/magicui/interactive-hover-button";
import { PrivacySwitchPill } from "@/components/PrivacySwitchPill";
import { SealedValue } from "@/components/SealedValue";
import { UnshieldModal } from "@/components/UnshieldModal";
import { useDemoStore } from "@/lib/demo-store";
import { useSessionPrivacy } from "@/lib/session-decrypt";

const PAYROLL_ADDR = (IS_PAYROLL_DEPLOYED
  ? ADDRESSES.payroll
  : "0x0000000000000000000000000000000000000000") as Address;

export default function EmployeePage() {
  const { address, isConnected } = useAccount();
  const { decryptHandles, getDecrypted, clearHandle, pendingKey, error: decryptError } =
    useSlipSealDecrypt();
  const { getDecrypted: getCachedDecrypted } = useSessionPrivacy();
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
          <p className="font-mono text-xs font-semibold text-ink-muted">/employee</p>
          <h1 className="mt-0.5 text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            Employee Payslip Vault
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

      {/* Hero Personal Balance Card */}
      <section className="card-crisp overflow-hidden rounded-2xl">
        <div className="dot-matrix border-b border-line-strong px-6 py-4">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-line-strong bg-surface/95 px-5 py-3.5 backdrop-blur-xs">
            <div className="flex items-center gap-3">
              <span className="unsealed-badge flex h-10 w-10 items-center justify-center rounded-lg">
                <SealedLedgerIcon className="h-5 w-5" accentColor="#A7F3D0" />
              </span>
              <div>
                <p className="text-sm font-bold text-ink">Confidential Payroll Vault</p>
                <p className="text-xs font-medium text-ink-secondary">
                  Unseal locally with EIP-712 or convert 1:1 back to public USDCMock
                </p>
              </div>
            </div>
            <InteractiveHoverButton accent="emerald" onClick={() => setUnshieldOpen(true)}>
              Unshield to Public USDC
            </InteractiveHoverButton>
          </div>
        </div>

        <div className="grid divide-y divide-line-strong md:grid-cols-3 md:divide-x md:divide-y-0">
          <div className="p-6 md:col-span-2">
            <p className="text-sm font-semibold text-ink-secondary">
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

          <div className="flex flex-col justify-between bg-elevated p-6">
            <div>
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-ink-secondary">Public USDCMock Wallet</p>
                <Wallet className="h-4 w-4 text-ink-muted" />
              </div>
              <p className="mt-3 font-mono text-2xl font-bold tabular-nums text-ink sm:text-3xl">
                ${formatUsdc(isLive ? publicUsdcBalance : demo.publicUsdcBalance)}
              </p>
            </div>
            <p className="mt-3 text-xs font-medium text-ink-muted">
              1:1 ERC-20 destination when unshielding completes
            </p>
          </div>
        </div>
      </section>

      {decryptError && (
        <p className="danger-badge rounded-lg px-4 py-3 text-sm font-semibold">{decryptError}</p>
      )}

      {/* My Sealed Payslips Table */}
      <section className="card-crisp rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-ink">My Sealed Payslips</h2>
          {isLive && employeeOrgIds && employeeOrgIds.length > 0 && (
            <select
              value={selectedOrgId?.toString() ?? ""}
              onChange={(e) => setSelectedOrgId(BigInt(e.target.value))}
              className="h-9 rounded-lg border-[1.5px] border-line-strong bg-surface px-3 text-sm font-medium text-ink"
            >
              {employeeOrgIds.map((id) => (
                <option key={id.toString()} value={id.toString()}>
                  Org #{id.toString()}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="mt-4 overflow-x-auto rounded-lg border border-line-strong">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted-surface">
              <tr className="border-b border-line-strong text-xs font-bold uppercase tracking-wider text-ink-muted">
                <th className="px-4 py-3.5">Period</th>
                <th className="px-4 py-3.5">Date</th>
                <th className="px-4 py-3.5">Organization</th>
                <th className="px-4 py-3.5">Net Pay</th>
                <th className="px-4 py-3.5 text-right">Action</th>
                <th className="px-4 py-3.5 text-right">Tx / BscScan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {isLive ? (
                livePayslips.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-sm text-ink-muted">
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
                        <td className="px-4 py-4 font-semibold text-ink">
                          Period #{slip.periodId.toString()}
                        </td>
                        <td className="px-4 py-4 text-sm text-ink-secondary">
                          {formatTimestamp(slip.timestamp)}
                        </td>
                        <td className="px-4 py-4 text-sm font-medium text-ink-secondary">
                          {orgName}
                        </td>
                        <td className="px-4 py-4">
                          {unsealed ? (
                            <div className="space-y-1.5">
                              <span className="unsealed-badge inline-flex items-center gap-1.5 rounded-md px-3 py-1 font-mono text-[13px] font-semibold tabular-nums">
                                <LockOpen className="h-3.5 w-3.5" />${formatUsdc(net)} cUSDC
                              </span>
                              {(gross !== undefined ||
                                bonus !== undefined ||
                                deduction !== undefined) && (
                                <p className="font-mono text-xs font-medium tabular-nums text-ink-muted">
                                  Gross ${formatUsdc(gross)} · Bonus ${formatUsdc(bonus)} · Deduct $
                                  {formatUsdc(deduction)}
                                </p>
                              )}
                            </div>
                          ) : (
                            <span className="inline-flex items-center gap-2.5 font-mono text-base font-bold text-ink-secondary">
                              ••••••
                              <span className="sealed-badge inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-sans text-xs font-semibold">
                                <Lock className="h-3 w-3" />
                                Sealed
                              </span>
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-4 text-right">
                          <PrivacySwitchPill
                            isUnsealed={unsealed}
                            isBusy={busy}
                            onToggle={() => {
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
                          />
                        </td>
                        <td className="px-4 py-4 text-right">
                          <a
                            href={bscScanAddressUrl(PAYROLL_ADDR)}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-sm font-medium text-ink-secondary hover:text-ink"
                          >
                            <span>BscScan</span>
                            <ExternalLink className="h-3.5 w-3.5" />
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
                      <td className="px-4 py-4 font-semibold text-ink">{slip.periodLabel}</td>
                      <td className="px-4 py-4 text-sm text-ink-secondary">{slip.date}</td>
                      <td className="px-4 py-4 text-sm font-medium text-ink-secondary">
                        {slip.organization}
                      </td>
                      <td className="px-4 py-4">
                        {busy ? (
                          <span className="pending-badge inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold">
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            <span>Decrypting…</span>
                          </span>
                        ) : revealed ? (
                          <div className="space-y-1.5">
                            <span className="unsealed-badge inline-flex items-center gap-1.5 rounded-md px-3 py-1 font-mono text-[13px] font-semibold tabular-nums">
                              <LockOpen className="h-3.5 w-3.5" />${formatUsdc(slip.netAmount)} cUSDC
                            </span>
                            <p className="font-mono text-xs font-medium tabular-nums text-ink-muted">
                              Gross ${formatUsdc(slip.grossAmount)} · Bonus $
                              {formatUsdc(slip.bonusAmount)} · Deduct $
                              {formatUsdc(slip.deductionAmount)}
                            </p>
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-2.5 font-mono text-base font-bold tracking-widest text-ink-secondary">
                            ••••••
                            <span className="sealed-badge inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-sans text-xs font-semibold tracking-normal">
                              <Lock className="h-3 w-3" />
                              Sealed
                            </span>
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-4 text-right">
                        <PrivacySwitchPill
                          isUnsealed={revealed}
                          isBusy={busy}
                          onToggle={() => toggleDemoPayslip(slip.id)}
                        />
                      </td>
                      <td className="px-4 py-4 text-right">
                        <a
                          href={bscScanTxUrl(slip.txHash)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-sm font-medium text-ink-secondary hover:text-ink"
                        >
                          <span>BscScan</span>
                          <ExternalLink className="h-3.5 w-3.5" />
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
        availableBalance={
          isLive ? getCachedDecrypted(cusdcHandle as string | undefined) : demo.employeeBalance
        }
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
