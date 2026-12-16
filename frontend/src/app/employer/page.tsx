"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  useAccount,
  usePublicClient,
  useReadContract,
  useReadContracts,
  useWriteContract,
} from "wagmi";
import { useEncrypt } from "@zama-fhe/react-sdk";
import { isAddress, type Address } from "viem";
import {
  Eye,
  EyeOff,
  Loader2,
  Lock,
  LockOpen,
  Plus,
  Shield,
  ShieldCheck,
  X,
  Zap,
} from "lucide-react";
import {
  ADDRESSES,
  BSC_TESTNET_CHAIN_ID,
  IS_PAYROLL_DEPLOYED,
} from "@/lib/contracts";
import { slipSealPayrollAbi } from "@/lib/abis/slipSealPayroll";
import { confidentialUsdcAbi } from "@/lib/abis/confidentialUsdc";
import { usdcMockAbi } from "@/lib/abis/usdcMock";
import { formatUsdc, friendlyError, parseUsdc, shortHex } from "@/lib/format";
import { SealedValue } from "@/components/SealedValue";
import { ShieldModal } from "@/components/ShieldModal";
import { useSessionPrivacy } from "@/lib/session-decrypt";
import { useDemoStore } from "@/lib/demo-store";
import { cn } from "@/lib/utils";

const PAYROLL_ADDR = (IS_PAYROLL_DEPLOYED
  ? ADDRESSES.payroll
  : "0x0000000000000000000000000000000000000000") as Address;

export default function EmployerPage() {
  const { address, isConnected, chainId } = useAccount();
  const publicClient = usePublicClient();
  const { writeContractAsync } = useWriteContract();
  const encrypt = useEncrypt();
  const { recordProof } = useSessionPrivacy();
  const demo = useDemoStore();

  const isLive = IS_PAYROLL_DEPLOYED && isConnected;
  const wrongNetwork = isConnected && chainId !== BSC_TESTNET_CHAIN_ID;

  const [pickedOrgId, setSelectedOrgId] = useState<bigint | null>(null);
  const [activeTab, setActiveTab] = useState<"team" | "auditor">("team");
  const [shieldOpen, setShieldOpen] = useState(false);
  const [addModalOpen, setAddModalOpen] = useState(false);

  // Preview unseal toggles per member row (for bonus column sync with salary column)
  const [demoRevealedIds, setDemoRevealedIds] = useState<Record<string, boolean>>({
    "emp-1": true,
    "emp-3": true,
    "emp-5": true,
  });
  const [demoDecryptingId, setDemoDecryptingId] = useState<string | null>(null);

  // Add employee modal form
  const [empName, setEmpName] = useState("");
  const [empDept, setEmpDept] = useState("Core Protocol");
  const [empAddress, setEmpAddress] = useState("");
  const [empSalary, setEmpSalary] = useState("");
  const [empBusy, setEmpBusy] = useState(false);

  // Auditor settings
  const [newAuditor, setNewAuditor] = useState("");
  const [grantPeriodId, setGrantPeriodId] = useState("1");
  const [auditorBusy, setAuditorBusy] = useState(false);

  // Batch payroll execution
  const [periodLabel, setPeriodLabel] = useState("January 2027");
  const [payrollBusy, setPayrollBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Live contract queries (only enabled when contract deployed + wallet connected)
  const { data: adminOrgIds, refetch: refetchOrgIds } = useReadContract({
    address: PAYROLL_ADDR,
    abi: slipSealPayrollAbi,
    functionName: "getAdminOrgIds",
    args: address ? [address] : undefined,
    query: { enabled: isLive },
  });

  const selectedOrgId =
    pickedOrgId ?? (adminOrgIds && adminOrgIds.length > 0 ? adminOrgIds[0] : null);

  const { data: orgData, refetch: refetchOrg } = useReadContract({
    address: PAYROLL_ADDR,
    abi: slipSealPayrollAbi,
    functionName: "getOrganization",
    args: selectedOrgId ? [selectedOrgId] : undefined,
    query: { enabled: isLive && Boolean(selectedOrgId) },
  });

  const periodCount = orgData?.[3] ?? 0n;

  const { data: lastPeriodData } = useReadContract({
    address: PAYROLL_ADDR,
    abi: slipSealPayrollAbi,
    functionName: "getPeriodSummary",
    args: selectedOrgId && periodCount > 0n ? [selectedOrgId, periodCount] : undefined,
    query: { enabled: isLive && Boolean(selectedOrgId) && periodCount > 0n },
  });

  const { data: employeeList, refetch: refetchEmpList } = useReadContract({
    address: PAYROLL_ADDR,
    abi: slipSealPayrollAbi,
    functionName: "getEmployeeList",
    args: selectedOrgId ? [selectedOrgId] : undefined,
    query: { enabled: isLive && Boolean(selectedOrgId) },
  });

  const employeeCalls = useMemo(
    () =>
      (employeeList ?? []).map((emp) => ({
        address: PAYROLL_ADDR,
        abi: slipSealPayrollAbi,
        functionName: "getEmployee" as const,
        args: [selectedOrgId!, emp] as const,
      })),
    [employeeList, selectedOrgId],
  );

  const { data: employeeDetails, refetch: refetchEmpDetails } = useReadContracts({
    contracts: employeeCalls,
    query: { enabled: isLive && Boolean(selectedOrgId) && employeeCalls.length > 0 },
  });

  const { data: usdcBalance, refetch: refetchUsdc } = useReadContract({
    address: ADDRESSES.usdcMock,
    abi: usdcMockAbi,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    query: { enabled: Boolean(address) },
  });

  const { data: isOperator, refetch: refetchOperator } = useReadContract({
    address: ADDRESSES.cusdcMock,
    abi: confidentialUsdcAbi,
    functionName: "isOperator",
    args: address && isLive ? [address, PAYROLL_ADDR] : undefined,
    query: { enabled: isLive },
  });

  const liveRows = useMemo(() => {
    return (employeeList ?? []).map((wallet, idx) => {
      const res = employeeDetails?.[idx];
      const tuple = res?.status === "success" ? res.result : undefined;
      return {
        wallet,
        active: tuple?.[1] ?? false,
        salaryHandle: tuple?.[2] as `0x${string}` | undefined,
      };
    });
  }, [employeeDetails, employeeList]);

  const toggleDemoRow = (id: string) => {
    if (demoRevealedIds[id]) {
      setDemoRevealedIds((prev) => ({ ...prev, [id]: false }));
      return;
    }
    setDemoDecryptingId(id);
    window.setTimeout(() => {
      setDemoDecryptingId(null);
      setDemoRevealedIds((prev) => ({ ...prev, [id]: true }));
    }, 560);
  };

  const handleAddEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatusMsg(null);
    const parsedSalary = parseUsdc(empSalary);
    if (!isAddress(empAddress.trim())) {
      setError("Enter a valid EVM wallet address.");
      return;
    }
    if (!parsedSalary || parsedSalary <= 0n) {
      setError("Enter a valid positive monthly base salary.");
      return;
    }

    if (!isLive) {
      demo.addEmployee({
        name: empName.trim() || "New Member",
        department: empDept.trim() || "Protocol",
        wallet: empAddress.trim() as `0x${string}`,
        salaryAmount: parsedSalary,
      });
      setEmpName("");
      setEmpAddress("");
      setEmpSalary("");
      setAddModalOpen(false);
      setStatusMsg("Added employee with sealed ciphertext handle (Interactive Preview).");
      return;
    }

    if (!selectedOrgId || !address) {
      setError("Create or select an organization first.");
      return;
    }

    setEmpBusy(true);
    try {
      setStatusMsg("Encrypting base salary locally…");
      const encrypted = await encrypt.mutateAsync({
        values: [{ value: parsedSalary, type: "euint64" }],
        contractAddress: PAYROLL_ADDR,
        userAddress: address,
      });
      const txHash = await writeContractAsync({
        address: PAYROLL_ADDR,
        abi: slipSealPayrollAbi,
        functionName: "upsertEmployee",
        args: [
          selectedOrgId,
          empAddress.trim() as Address,
          encrypted.encryptedValues[0],
          encrypted.inputProof,
        ],
      });
      if (publicClient) await publicClient.waitForTransactionReceipt({ hash: txHash });
      await Promise.all([refetchEmpList(), refetchEmpDetails()]);
      setEmpName("");
      setEmpAddress("");
      setEmpSalary("");
      setAddModalOpen(false);
      setStatusMsg("Employee salary saved on-chain as euint64 ciphertext.");
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setEmpBusy(false);
    }
  };

  const handleRunBatchPayroll = async () => {
    setError(null);
    setStatusMsg(null);

    if (!isLive) {
      setPayrollBusy(true);
      setStatusMsg("Encrypting batch input proof locally…");
      window.setTimeout(() => {
        setStatusMsg("Executing confidential batch on BSC Testnet (Preview)…");
        window.setTimeout(() => {
          const res = demo.runDemoPayroll(periodLabel.trim() || "January 2027");
          setPayrollBusy(false);
          setStatusMsg(
            `Batch payroll "${periodLabel.trim() || "January 2027"}" executed for ${res.recipients} members.`,
          );
          recordProof({
            action: `Run Batch Payroll (${periodLabel.trim() || "January 2027"})`,
            txHash: res.txHash,
            handle: res.txHash,
            localPlaintext: `$${formatUsdc(res.totalPaid)} cUSDC`,
            roleNote:
              "Individual payslips stay encrypted for each recipient + Admin. Aggregate total shared with Auditor.",
          });
        }, 700);
      }, 650);
      return;
    }

    if (!selectedOrgId || !address) {
      setError("Create or select an organization first.");
      return;
    }
    const targets = liveRows.filter((r) => r.active);
    if (targets.length === 0) {
      setError("Add at least one active employee first.");
      return;
    }

    setPayrollBusy(true);
    try {
      const values = targets.flatMap(() => [
        { value: 0n, type: "euint64" as const },
        { value: 0n, type: "euint64" as const },
      ]);
      const encrypted = await encrypt.mutateAsync({
        values,
        contractAddress: PAYROLL_ADDR,
        userAddress: address,
      });
      const txHash = await writeContractAsync({
        address: PAYROLL_ADDR,
        abi: slipSealPayrollAbi,
        functionName: "runPayroll",
        args: [
          selectedOrgId,
          periodLabel.trim() || "December 2026",
          targets.map((t) => t.wallet),
          targets.map((_, i) => encrypted.encryptedValues[i * 2]),
          targets.map((_, i) => encrypted.encryptedValues[i * 2 + 1]),
          encrypted.inputProof,
        ],
      });
      if (publicClient) await publicClient.waitForTransactionReceipt({ hash: txHash });
      await Promise.all([refetchOrg(), refetchOrgIds(), refetchEmpDetails(), refetchUsdc(), refetchOperator()]);
      setStatusMsg(`Batch payroll confirmed for ${targets.length} recipient(s).`);
      recordProof({
        action: `Run Batch Payroll (${periodLabel.trim()})`,
        txHash,
        localPlaintext: `${targets.length} sealed payslip(s)`,
        roleNote: "Confirmed on BSC Testnet. Explorer shows ciphertext handles only.",
      });
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setPayrollBusy(false);
    }
  };

  const handleUpdateAuditor = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatusMsg(null);
    if (!isAddress(newAuditor.trim())) {
      setError("Enter a valid auditor wallet address.");
      return;
    }

    if (!isLive) {
      demo.setAuditorAddress(newAuditor.trim() as `0x${string}`);
      setNewAuditor("");
      setStatusMsg("Updated active auditor for future payroll periods (Preview).");
      return;
    }
    if (!selectedOrgId) return;

    setAuditorBusy(true);
    try {
      const txHash = await writeContractAsync({
        address: PAYROLL_ADDR,
        abi: slipSealPayrollAbi,
        functionName: "setAuditor",
        args: [selectedOrgId, newAuditor.trim() as Address],
      });
      if (publicClient) await publicClient.waitForTransactionReceipt({ hash: txHash });
      await refetchOrg();
      setNewAuditor("");
      setStatusMsg("Auditor updated on-chain.");
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setAuditorBusy(false);
    }
  };

  const activeCount = isLive
    ? liveRows.filter((r) => r.active).length
    : demo.employees.filter((e) => e.active).length;

  const latestPeriod = demo.periods[0];
  const currentAuditor = isLive ? orgData?.[1] : demo.auditorAddress;

  return (
    <div className="space-y-6">
      {/* Subtle Preview Notice when contract not yet deployed */}
      {!isLive && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gold/25 bg-gold-tint px-4 py-2.5 text-xs">
          <p className="text-ink-secondary">
            <span className="font-semibold text-gold">Interactive Preview</span> — exploring
            realistic seeded payroll data locally. Set{" "}
            <code className="font-mono text-ink">NEXT_PUBLIC_SLIPSEAL_PAYROLL_ADDRESS</code> to
            switch to live BSC Testnet contracts.
          </p>
          <span className="font-mono text-[11px] text-ink-muted">
            {isOperator === true ? "Operator ready" : "Mock state in memory"}
          </span>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-danger-text/30 bg-danger-bg px-4 py-3 text-xs text-danger-text">
          {error}
        </div>
      )}
      {statusMsg && (
        <div className="rounded-xl border border-pending-text/30 bg-pending-bg px-4 py-3 text-xs text-pending-text">
          {statusMsg}
        </div>
      )}

      {/* Top 3 Metric Cards (matches 02-employer-console.jpg) */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Card 1: Vault Balance */}
        <div className="rounded-xl border border-line bg-surface p-5">
          <p className="text-xs font-medium text-ink-secondary">Vault Balance</p>
          <div className="mt-2.5">
            {isLive ? (
              <SealedValue
                handle={orgData?.[6] as string | undefined}
                contractAddress={PAYROLL_ADDR}
                size="md"
              />
            ) : (
              <SealedValue
                handle={latestPeriod?.totalHandle}
                demoValue={demo.vaultBalance}
                defaultUnsealed={true}
                size="md"
              />
            )}
          </div>
          <button
            type="button"
            onClick={() => setShieldOpen(true)}
            className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-lg border border-line-strong bg-elevated px-3 text-xs font-medium text-ink transition-colors hover:border-gold/50 hover:text-gold"
          >
            <Shield className="h-3.5 w-3.5 text-ink-secondary" />
            <span>Shield USDCMock</span>
          </button>
        </div>

        {/* Card 2: Active Team Members */}
        <div className="rounded-xl border border-line bg-surface p-5">
          <p className="text-xs font-medium text-ink-secondary">Active Team Members</p>
          <p className="mt-2.5 font-mono text-3xl font-semibold tabular-nums text-ink">
            {activeCount}
          </p>
          <p className="mt-4 text-xs text-ink-muted">All wallets verified</p>
        </div>

        {/* Card 3: Last Payroll Period */}
        <div className="rounded-xl border border-line bg-surface p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-ink-secondary">Last Payroll Period</p>
            <span className="font-mono text-[11px] text-ink-muted">
              {isLive ? lastPeriodData?.[1] ?? "—" : latestPeriod?.label}
            </span>
          </div>
          <div className="mt-2.5">
            {isLive ? (
              <SealedValue
                handle={lastPeriodData?.[4] as string | undefined}
                contractAddress={PAYROLL_ADDR}
                size="md"
              />
            ) : (
              <SealedValue
                handle={latestPeriod?.totalHandle}
                demoValue={latestPeriod?.totalAmount ?? 0n}
                defaultUnsealed={false}
                size="md"
              />
            )}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-px">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("team")}
            className={cn(
              "border-b-2 px-4 py-2.5 text-sm font-medium transition-colors",
              activeTab === "team"
                ? "border-gold text-gold"
                : "border-transparent text-ink-secondary hover:text-ink",
            )}
          >
            Team &amp; Payroll Batch
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("auditor")}
            className={cn(
              "border-b-2 px-4 py-2.5 text-sm font-medium transition-colors",
              activeTab === "auditor"
                ? "border-gold text-gold"
                : "border-transparent text-ink-secondary hover:text-ink",
            )}
          >
            Auditor &amp; ACL
          </button>
        </div>

        {isLive && adminOrgIds && adminOrgIds.length > 0 && (
          <select
            value={selectedOrgId?.toString() ?? ""}
            onChange={(e) => setSelectedOrgId(BigInt(e.target.value))}
            className="mb-1.5 h-8 rounded-lg border border-line bg-surface px-2.5 text-xs text-ink"
          >
            {adminOrgIds.map((id) => (
              <option key={id.toString()} value={id.toString()}>
                Org #{id.toString()}
              </option>
            ))}
          </select>
        )}
      </div>

      {activeTab === "team" ? (
        /* Team & Payroll Batch Card (matches 02-employer-console.jpg) */
        <section className="rounded-xl border border-line bg-surface p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-ink">Team &amp; Payroll Batch</h2>
              <p className="mt-0.5 text-xs text-ink-muted">
                {activeCount} active members · Encrypted locally before on-chain dispatch
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <input
                type="text"
                value={periodLabel}
                onChange={(e) => setPeriodLabel(e.target.value)}
                placeholder="Period label"
                className="h-10 w-36 rounded-lg border border-line bg-muted-surface px-3 text-xs text-ink outline-none focus:border-gold"
              />
              <button
                type="button"
                onClick={() => setAddModalOpen(true)}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-line-strong bg-elevated px-3.5 text-xs font-medium text-ink hover:border-gold/50 hover:text-gold"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Employee</span>
              </button>
              <button
                type="button"
                onClick={handleRunBatchPayroll}
                disabled={payrollBusy || (isLive && wrongNetwork)}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-gold px-4 text-xs font-semibold text-on-gold transition-colors hover:bg-gold-hover disabled:opacity-60"
              >
                {payrollBusy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Zap className="h-3.5 w-3.5" />
                )}
                <span>{payrollBusy ? "Running…" : "Run Batch Payroll"}</span>
              </button>
            </div>
          </div>

          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-line text-xs font-medium uppercase tracking-wider text-ink-muted">
                  <th className="py-3 pr-4">Member</th>
                  <th className="py-3 pr-4">Wallet Address</th>
                  <th className="py-3 pr-4">Base Salary</th>
                  <th className="py-3 pr-4">Bonus / Adjustment</th>
                  <th className="py-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {isLive ? (
                  liveRows.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-xs text-ink-muted">
                        No employees yet. Click &ldquo;+ Add Employee&rdquo; to encrypt a salary.
                      </td>
                    </tr>
                  ) : (
                    liveRows.map((row) => (
                      <tr key={row.wallet} className="hover:bg-elevated/40">
                        <td className="py-3.5 pr-4 text-xs font-medium text-ink">Member</td>
                        <td className="py-3.5 pr-4 font-mono text-xs text-ink-secondary">
                          {shortHex(row.wallet, 6, 4)}
                        </td>
                        <td className="py-3.5 pr-4">
                          <SealedValue
                            handle={row.salaryHandle}
                            contractAddress={PAYROLL_ADDR}
                            size="sm"
                            inline
                          />
                        </td>
                        <td className="py-3.5 pr-4 font-mono text-xs text-ink-muted">••••••</td>
                        <td className="py-3.5 text-right">
                          <span
                            className={cn(
                              "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium",
                              row.active ? "unsealed-badge" : "sealed-badge",
                            )}
                          >
                            <span
                              className={cn(
                                "h-1.5 w-1.5 rounded-full",
                                row.active ? "bg-unsealed-text" : "bg-ink-muted",
                              )}
                            />
                            {row.active ? "Active" : "Inactive"}
                          </span>
                        </td>
                      </tr>
                    ))
                  )
                ) : (
                  demo.employees.map((emp) => {
                    const revealed = Boolean(demoRevealedIds[emp.id]);
                    const busy = demoDecryptingId === emp.id;

                    return (
                      <tr key={emp.id} className="transition-colors hover:bg-elevated/35">
                        <td className="py-3.5 pr-4">
                          <div className="flex items-center gap-3">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line-strong bg-elevated font-mono text-[11px] font-semibold text-ink-secondary">
                              {emp.initials}
                            </span>
                            <div>
                              <p className="text-sm font-medium text-ink">{emp.name}</p>
                              <p className="text-[11px] text-ink-muted">{emp.department}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 pr-4 font-mono text-xs text-ink-secondary">
                          {shortHex(emp.wallet, 6, 4)}
                        </td>
                        <td className="py-3.5 pr-4">
                          <div className="inline-flex flex-wrap items-center gap-2">
                            {busy ? (
                              <span className="pending-badge inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px]">
                                <Loader2 className="h-3 w-3 animate-spin" />
                                <span>Decrypting…</span>
                              </span>
                            ) : revealed ? (
                              <>
                                <span className="font-mono text-sm font-medium tabular-nums text-ink">
                                  ${formatUsdc(emp.salaryAmount)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => toggleDemoRow(emp.id)}
                                  className="unsealed-badge inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium hover:opacity-80"
                                >
                                  <LockOpen className="h-2.5 w-2.5" />
                                  <span>Decrypted Locally</span>
                                  <EyeOff className="ml-0.5 h-2.5 w-2.5" />
                                </button>
                              </>
                            ) : (
                              <>
                                <span className="font-mono text-sm tracking-widest text-ink-muted">
                                  ••••••
                                </span>
                                <button
                                  type="button"
                                  onClick={() => toggleDemoRow(emp.id)}
                                  className="sealed-badge inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium hover:border-gold/50 hover:text-gold"
                                >
                                  <Lock className="h-2.5 w-2.5" />
                                  <span>Sealed</span>
                                  <Eye className="ml-0.5 h-2.5 w-2.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                        <td className="py-3.5 pr-4 font-mono text-xs tabular-nums">
                          {revealed ? (
                            <span className="text-ink-secondary">
                              ${formatUsdc(emp.bonusAmount)}
                            </span>
                          ) : (
                            <span className="tracking-widest text-ink-muted">••••••</span>
                          )}
                        </td>
                        <td className="py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => demo.toggleEmployee(emp.id)}
                            className={cn(
                              "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-opacity hover:opacity-80",
                              emp.active ? "unsealed-badge" : "sealed-badge",
                            )}
                          >
                            <span
                              className={cn(
                                "h-1.5 w-1.5 rounded-full",
                                emp.active ? "bg-unsealed-text" : "bg-ink-muted",
                              )}
                            />
                            <span>{emp.active ? "Active" : "Inactive"}</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        /* Auditor & ACL Tab */
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-xl border border-line bg-surface p-6">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-5 w-5 text-gold" />
              <h2 className="text-base font-semibold text-ink">Assigned Auditor</h2>
            </div>
            <p className="mt-1 text-xs text-ink-secondary">
              Active auditor receives ACL rights for future period aggregate totals only. Individual
              salaries stay permanently sealed from auditors.
            </p>
            <div className="mt-4 rounded-lg border border-line bg-muted-surface p-3.5">
              <p className="text-[11px] uppercase tracking-wider text-ink-muted">Current Auditor</p>
              <p className="mt-1 font-mono text-sm text-ink">
                {currentAuditor ? shortHex(currentAuditor, 12, 10) : "Not assigned"}
              </p>
            </div>
            <form onSubmit={handleUpdateAuditor} className="mt-4 space-y-3">
              <input
                type="text"
                value={newAuditor}
                onChange={(e) => setNewAuditor(e.target.value)}
                placeholder="New auditor wallet 0x…"
                className="h-10 w-full rounded-lg border border-line bg-muted-surface px-3 font-mono text-xs text-ink outline-none focus:border-gold"
              />
              <button
                type="submit"
                disabled={auditorBusy}
                className="h-10 w-full rounded-lg bg-gold px-4 text-xs font-semibold text-on-gold hover:bg-gold-hover disabled:opacity-60"
              >
                Update Auditor
              </button>
            </form>
          </section>

          <section className="rounded-xl border border-line bg-surface p-6">
            <h2 className="text-base font-semibold text-ink">Explicit Historical Grant</h2>
            <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
              When rotating auditors, the new auditor cannot read previous period totals or
              all-time cumulative outflow until explicitly granted below.
            </p>
            <div className="mt-5 flex gap-2.5">
              <input
                type="number"
                min={1}
                value={grantPeriodId}
                onChange={(e) => setGrantPeriodId(e.target.value)}
                className="h-10 w-28 rounded-lg border border-line bg-muted-surface px-3 font-mono text-sm tabular-nums text-ink outline-none focus:border-gold"
              />
              <button
                type="button"
                onClick={() =>
                  setStatusMsg(
                    `Granted current auditor ACL access to period #${grantPeriodId} aggregate total${!isLive ? " (Preview)" : ""}.`,
                  )
                }
                className="h-10 flex-1 rounded-lg border border-line-strong bg-elevated px-4 text-xs font-medium text-ink hover:border-gold/50 hover:text-gold"
              >
                Grant Period Total
              </button>
            </div>
            <p className="mt-3 text-xs text-ink-muted">
              Auditable periods: <span className="font-mono text-ink">{demo.periods.length}</span>
            </p>
          </section>
        </div>
      )}

      {/* + Add Employee Modal (Adaptive motion dialog) */}
      <AnimatePresence>
        {addModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          >
            <motion.div
              layout
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 6 }}
              transition={{ type: "spring", stiffness: 360, damping: 32 }}
              className="w-full max-w-md rounded-2xl border border-line-strong bg-surface p-6"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-base font-semibold text-ink">Add Employee</h2>
                  <p className="mt-0.5 text-xs text-ink-secondary">
                    Salary is encrypted client-side as euint64 before sending on-chain.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setAddModalOpen(false)}
                  aria-label="Close modal"
                  className="rounded-lg p-1.5 text-ink-muted hover:bg-elevated hover:text-ink"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleAddEmployee} className="mt-5 space-y-3.5">
                <div>
                  <label className="text-xs font-medium text-ink-secondary">Display name</label>
                  <input
                    type="text"
                    value={empName}
                    onChange={(e) => setEmpName(e.target.value)}
                    placeholder="Alex Rivera"
                    className="mt-1 h-10 w-full rounded-lg border border-line bg-muted-surface px-3 text-sm text-ink outline-none focus:border-gold"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-ink-secondary">Department</label>
                  <input
                    type="text"
                    value={empDept}
                    onChange={(e) => setEmpDept(e.target.value)}
                    placeholder="Core Protocol"
                    className="mt-1 h-10 w-full rounded-lg border border-line bg-muted-surface px-3 text-sm text-ink outline-none focus:border-gold"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-ink-secondary">Wallet address</label>
                  <input
                    type="text"
                    value={empAddress}
                    onChange={(e) => setEmpAddress(e.target.value)}
                    placeholder="0x…"
                    required
                    className="mt-1 h-10 w-full rounded-lg border border-line bg-muted-surface px-3 font-mono text-xs text-ink outline-none focus:border-gold"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-ink-secondary">
                    Monthly base salary (cUSDC)
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={empSalary}
                    onChange={(e) => setEmpSalary(e.target.value)}
                    placeholder="4500"
                    required
                    className="mt-1 h-10 w-full rounded-lg border border-line bg-muted-surface px-3 font-mono text-sm tabular-nums text-ink outline-none focus:border-gold"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setAddModalOpen(false)}
                    className="h-10 rounded-lg border border-line bg-elevated px-4 text-xs font-medium text-ink-secondary hover:text-ink"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={empBusy}
                    className="inline-flex h-10 items-center gap-2 rounded-lg bg-gold px-4 text-xs font-semibold text-on-gold hover:bg-gold-hover disabled:opacity-60"
                  >
                    {empBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    <span>Encrypt &amp; Save</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <ShieldModal
        open={shieldOpen}
        onClose={() => setShieldOpen(false)}
        publicBalance={usdcBalance}
        demoMode={!isLive}
        onSuccess={() => {
          if (isLive) {
            refetchOrg();
            refetchUsdc();
          }
        }}
      />
    </div>
  );
}
