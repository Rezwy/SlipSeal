"use client";

import { useMemo, useState } from "react";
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
  Building2,
  Loader2,
  Play,
  Plus,
  Shield,
  ShieldCheck,
  UserCheck,
  UserX,
  Users,
  Vault,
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
import { DeploymentNotice } from "@/components/DeploymentNotice";
import { useSessionPrivacy } from "@/lib/session-decrypt";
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

  const [pickedOrgId, setSelectedOrgId] = useState<bigint | null>(null);
  const [activeTab, setActiveTab] = useState<"team" | "auditor">("team");
  const [shieldOpen, setShieldOpen] = useState(false);

  // Create org form
  const [orgName, setOrgName] = useState("");
  const [orgAuditor, setOrgAuditor] = useState("");
  const [creatingOrg, setCreatingOrg] = useState(false);

  // Vault deposit / withdraw
  const [vaultAmount, setVaultAmount] = useState("");
  const [vaultMode, setVaultMode] = useState<"deposit" | "withdraw">("deposit");
  const [vaultBusy, setVaultBusy] = useState(false);

  // Auditor update & historical grant
  const [newAuditor, setNewAuditor] = useState("");
  const [grantPeriodId, setGrantPeriodId] = useState("1");
  const [auditorBusy, setAuditorBusy] = useState(false);

  // Upsert employee form
  const [empAddress, setEmpAddress] = useState("");
  const [empSalary, setEmpSalary] = useState("");
  const [empBusy, setEmpBusy] = useState(false);

  // Run payroll batch form
  const [periodLabel, setPeriodLabel] = useState("December 2026");
  const [selectedRecipients, setSelectedRecipients] = useState<Record<string, boolean>>({});
  const [bonusInputs, setBonusInputs] = useState<Record<string, string>>({});
  const [deductionInputs, setDeductionInputs] = useState<Record<string, string>>({});
  const [payrollBusy, setPayrollBusy] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const wrongNetwork = isConnected && chainId !== BSC_TESTNET_CHAIN_ID;

  const { data: adminOrgIds, refetch: refetchOrgIds } = useReadContract({
    address: PAYROLL_ADDR,
    abi: slipSealPayrollAbi,
    functionName: "getAdminOrgIds",
    args: address ? [address] : undefined,
    query: { enabled: IS_PAYROLL_DEPLOYED && Boolean(address) },
  });

  const selectedOrgId =
    pickedOrgId ?? (adminOrgIds && adminOrgIds.length > 0 ? adminOrgIds[0] : null);

  const { data: orgData, refetch: refetchOrg } = useReadContract({
    address: PAYROLL_ADDR,
    abi: slipSealPayrollAbi,
    functionName: "getOrganization",
    args: selectedOrgId ? [selectedOrgId] : undefined,
    query: { enabled: IS_PAYROLL_DEPLOYED && Boolean(selectedOrgId) },
  });

  const periodCount = orgData?.[3] ?? 0n;

  const { data: lastPeriodData, refetch: refetchLastPeriod } = useReadContract({
    address: PAYROLL_ADDR,
    abi: slipSealPayrollAbi,
    functionName: "getPeriodSummary",
    args: selectedOrgId && periodCount > 0n ? [selectedOrgId, periodCount] : undefined,
    query: { enabled: IS_PAYROLL_DEPLOYED && Boolean(selectedOrgId) && periodCount > 0n },
  });

  const { data: employeeList, refetch: refetchEmpList } = useReadContract({
    address: PAYROLL_ADDR,
    abi: slipSealPayrollAbi,
    functionName: "getEmployeeList",
    args: selectedOrgId ? [selectedOrgId] : undefined,
    query: { enabled: IS_PAYROLL_DEPLOYED && Boolean(selectedOrgId) },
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
    query: { enabled: IS_PAYROLL_DEPLOYED && Boolean(selectedOrgId) && employeeCalls.length > 0 },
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
    args: address && IS_PAYROLL_DEPLOYED ? [address, PAYROLL_ADDR] : undefined,
    query: { enabled: IS_PAYROLL_DEPLOYED && Boolean(address) },
  });

  const refreshAll = async () => {
    await Promise.all([
      refetchOrgIds(),
      refetchOrg(),
      refetchLastPeriod(),
      refetchEmpList(),
      refetchEmpDetails(),
      refetchUsdc(),
      refetchOperator(),
    ]);
  };

  const rows = useMemo(() => {
    return (employeeList ?? []).map((wallet, idx) => {
      const res = employeeDetails?.[idx];
      const tuple = res?.status === "success" ? res.result : undefined;
      return {
        wallet,
        exists: tuple?.[0] ?? false,
        active: tuple?.[1] ?? false,
        salaryHandle: tuple?.[2] as `0x${string}` | undefined,
        lastPaidPeriod: tuple?.[3] ?? 0n,
        updatedAt: tuple?.[4] ?? 0n,
      };
    });
  }, [employeeDetails, employeeList]);

  const activeRows = useMemo(() => rows.filter((r) => r.active), [rows]);

  // Handlers
  const handleCreateOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatusMsg(null);
    if (!orgName.trim()) {
      setError("Enter an organization name.");
      return;
    }
    const auditorAddr = orgAuditor.trim()
      ? (orgAuditor.trim() as Address)
      : ("0x0000000000000000000000000000000000000000" as Address);
    if (orgAuditor.trim() && !isAddress(auditorAddr)) {
      setError("Auditor must be a valid EVM address or left blank.");
      return;
    }

    setCreatingOrg(true);
    try {
      setStatusMsg("Signing organization registration…");
      const txHash = await writeContractAsync({
        address: PAYROLL_ADDR,
        abi: slipSealPayrollAbi,
        functionName: "registerOrganization",
        args: [orgName.trim(), auditorAddr],
      });
      setStatusMsg("Confirming on BSC Testnet…");
      if (publicClient) await publicClient.waitForTransactionReceipt({ hash: txHash });
      setOrgName("");
      setOrgAuditor("");
      const updated = await refetchOrgIds();
      if (updated.data && updated.data.length > 0) {
        setSelectedOrgId(updated.data[updated.data.length - 1]);
      }
      setStatusMsg("Organization registered.");
      recordProof({
        action: "Register organization",
        txHash,
        localPlaintext: orgName.trim(),
        roleNote: "You are the Employer Admin for this organization.",
      });
    } catch (err) {
      setError(friendlyError(err));
      setStatusMsg(null);
    } finally {
      setCreatingOrg(false);
    }
  };

  const handleVaultSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatusMsg(null);
    if (!selectedOrgId || !address) return;
    const parsed = parseUsdc(vaultAmount);
    if (!parsed || parsed <= 0n) {
      setError("Enter a valid positive cUSDCMock amount.");
      return;
    }

    setVaultBusy(true);
    try {
      if (vaultMode === "deposit" && !isOperator) {
        setStatusMsg("Signing operator approval on cUSDCMock…");
        const until = Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 30;
        const opTx = await writeContractAsync({
          address: ADDRESSES.cusdcMock,
          abi: confidentialUsdcAbi,
          functionName: "setOperator",
          args: [PAYROLL_ADDR, until],
        });
        if (publicClient) await publicClient.waitForTransactionReceipt({ hash: opTx });
        await refetchOperator();
      }

      setStatusMsg("Encrypting amount locally…");
      const encrypted = await encrypt.mutateAsync({
        values: [{ value: parsed, type: "euint64" }],
        contractAddress: PAYROLL_ADDR,
        userAddress: address,
      });

      setStatusMsg("Confirming on BSC Testnet…");
      const txHash = await writeContractAsync({
        address: PAYROLL_ADDR,
        abi: slipSealPayrollAbi,
        functionName: vaultMode === "deposit" ? "depositConfidential" : "withdrawConfidential",
        args: [selectedOrgId, encrypted.encryptedValues[0], encrypted.inputProof],
      });
      if (publicClient) await publicClient.waitForTransactionReceipt({ hash: txHash });

      setVaultAmount("");
      await refreshAll();
      setStatusMsg(
        vaultMode === "deposit" ? "Vault deposit confirmed." : "Vault withdrawal confirmed.",
      );
      recordProof({
        action: vaultMode === "deposit" ? "Vault deposit" : "Vault withdrawal",
        txHash,
        handle: encrypted.encryptedValues[0],
        localPlaintext: `${formatUsdc(parsed)} cUSDC`,
        roleNote: "Amount stayed encrypted end-to-end. Only Employer Admin can unseal vault balance.",
      });
    } catch (err) {
      setError(friendlyError(err));
      setStatusMsg(null);
    } finally {
      setVaultBusy(false);
    }
  };

  const handleSetAuditor = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatusMsg(null);
    if (!selectedOrgId) return;
    const target = newAuditor.trim()
      ? (newAuditor.trim() as Address)
      : ("0x0000000000000000000000000000000000000000" as Address);
    if (newAuditor.trim() && !isAddress(target)) {
      setError("Enter a valid auditor address (or leave empty to remove).");
      return;
    }

    setAuditorBusy(true);
    try {
      setStatusMsg("Confirming auditor update on BSC Testnet…");
      const txHash = await writeContractAsync({
        address: PAYROLL_ADDR,
        abi: slipSealPayrollAbi,
        functionName: "setAuditor",
        args: [selectedOrgId, target],
      });
      if (publicClient) await publicClient.waitForTransactionReceipt({ hash: txHash });
      setNewAuditor("");
      await refetchOrg();
      setStatusMsg("Auditor updated for future payroll periods.");
      recordProof({
        action: "Update auditor",
        txHash,
        localPlaintext:
          target === "0x0000000000000000000000000000000000000000"
            ? "Auditor removed"
            : shortHex(target),
        roleNote: "Previous auditor no longer receives ACL access on future period totals.",
      });
    } catch (err) {
      setError(friendlyError(err));
      setStatusMsg(null);
    } finally {
      setAuditorBusy(false);
    }
  };

  const handleGrantHistoricalPeriod = async () => {
    setError(null);
    setStatusMsg(null);
    if (!selectedOrgId) return;
    const pid = Number(grantPeriodId);
    if (!Number.isInteger(pid) || pid <= 0) {
      setError("Enter a valid positive period ID.");
      return;
    }
    setAuditorBusy(true);
    try {
      setStatusMsg(`Granting ACL access for period #${pid}…`);
      const txHash = await writeContractAsync({
        address: PAYROLL_ADDR,
        abi: slipSealPayrollAbi,
        functionName: "grantAuditorPeriodAccess",
        args: [selectedOrgId, BigInt(pid)],
      });
      if (publicClient) await publicClient.waitForTransactionReceipt({ hash: txHash });
      setStatusMsg(`Granted active auditor access to period #${pid} aggregate total.`);
    } catch (err) {
      setError(friendlyError(err));
      setStatusMsg(null);
    } finally {
      setAuditorBusy(false);
    }
  };

  const handleUpsertEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatusMsg(null);
    if (!selectedOrgId || !address) return;
    if (!isAddress(empAddress.trim())) {
      setError("Enter a valid employee wallet address.");
      return;
    }
    const parsedSalary = parseUsdc(empSalary);
    if (!parsedSalary || parsedSalary <= 0n) {
      setError("Enter a valid positive monthly base salary.");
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

      setStatusMsg("Confirming on BSC Testnet…");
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

      const savedAddr = empAddress.trim();
      setEmpAddress("");
      setEmpSalary("");
      await refreshAll();
      setStatusMsg("Employee salary saved as euint64 ciphertext.");
      recordProof({
        action: "Save employee salary",
        txHash,
        handle: encrypted.encryptedValues[0],
        localPlaintext: `${formatUsdc(parsedSalary)} cUSDC for ${shortHex(savedAddr)}`,
        roleNote: "ACL granted only to Employer Admin and this employee.",
      });
    } catch (err) {
      setError(friendlyError(err));
      setStatusMsg(null);
    } finally {
      setEmpBusy(false);
    }
  };

  const handleToggleActive = async (emp: Address, nextActive: boolean) => {
    setError(null);
    setStatusMsg(null);
    if (!selectedOrgId) return;
    try {
      setStatusMsg("Updating employee status on BSC Testnet…");
      const txHash = await writeContractAsync({
        address: PAYROLL_ADDR,
        abi: slipSealPayrollAbi,
        functionName: "setEmployeeActive",
        args: [selectedOrgId, emp, nextActive],
      });
      if (publicClient) await publicClient.waitForTransactionReceipt({ hash: txHash });
      await refetchEmpDetails();
      setStatusMsg(`${shortHex(emp)} marked ${nextActive ? "active" : "inactive"}.`);
    } catch (err) {
      setError(friendlyError(err));
      setStatusMsg(null);
    }
  };

  const handleRunPayroll = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatusMsg(null);
    if (!selectedOrgId || !address) return;
    if (!periodLabel.trim()) {
      setError("Enter a period label (e.g., December 2026).");
      return;
    }

    const targets = activeRows.filter((r) => selectedRecipients[r.wallet]);
    if (targets.length === 0) {
      setError("Select at least one active employee for this payroll run.");
      return;
    }

    const values: { value: bigint; type: "euint64" }[] = [];
    for (const r of targets) {
      const bonus = bonusInputs[r.wallet]?.trim() ? parseUsdc(bonusInputs[r.wallet]) : 0n;
      const ded = deductionInputs[r.wallet]?.trim() ? parseUsdc(deductionInputs[r.wallet]) : 0n;
      if (bonus === null || ded === null) {
        setError(`Invalid bonus or deduction amount for ${shortHex(r.wallet)}.`);
        return;
      }
      values.push({ value: bonus, type: "euint64" });
      values.push({ value: ded, type: "euint64" });
    }

    setPayrollBusy(true);
    try {
      setStatusMsg(`Encrypting ${values.length} adjustments in one input proof…`);
      const encrypted = await encrypt.mutateAsync({
        values,
        contractAddress: PAYROLL_ADDR,
        userAddress: address,
      });

      const bonuses = targets.map((_, idx) => encrypted.encryptedValues[idx * 2]);
      const deductions = targets.map((_, idx) => encrypted.encryptedValues[idx * 2 + 1]);
      const recipients = targets.map((t) => t.wallet);

      setStatusMsg("Confirming batch payroll on BSC Testnet…");
      const txHash = await writeContractAsync({
        address: PAYROLL_ADDR,
        abi: slipSealPayrollAbi,
        functionName: "runPayroll",
        args: [
          selectedOrgId,
          periodLabel.trim(),
          recipients,
          bonuses,
          deductions,
          encrypted.inputProof,
        ],
      });
      if (publicClient) await publicClient.waitForTransactionReceipt({ hash: txHash });

      setBonusInputs({});
      setDeductionInputs({});
      await refreshAll();
      setStatusMsg(`Payroll "${periodLabel.trim()}" confirmed for ${targets.length} recipient(s).`);
      recordProof({
        action: `Run payroll (${periodLabel.trim()})`,
        txHash,
        localPlaintext: `${targets.length} sealed payslip(s) issued`,
        roleNote:
          "Individual payslips visible only to each recipient + Admin. Period total visible to Auditor.",
      });
    } catch (err) {
      setError(friendlyError(err));
      setStatusMsg(null);
    } finally {
      setPayrollBusy(false);
    }
  };

  if (!IS_PAYROLL_DEPLOYED) {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-ink">Employer Console</h2>
          <p className="mt-1 text-sm text-ink-secondary">
            Manage treasury vaults, encrypted employee salaries, batch payroll, and auditor access.
          </p>
        </div>
        <DeploymentNotice />
      </div>
    );
  }

  if (!isConnected) {
    return (
      <div className="rounded-xl border border-line bg-surface p-10 text-center">
        <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-xl border border-gold/25 bg-gold-tint text-gold">
          <Building2 className="h-5 w-5" />
        </span>
        <h2 className="mt-4 text-lg font-semibold text-ink">Connect your Employer wallet</h2>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-ink-secondary">
          Connect a BSC Testnet wallet to create an organization, fund your encrypted vault, and run
          confidential batch payroll.
        </p>
      </div>
    );
  }

  const orgAuditorAddr = orgData?.[1];
  const orgDisplayName = orgData?.[2];
  const vaultBalanceHandle = orgData?.[6] as string | undefined;
  const lastPeriodLabel = lastPeriodData?.[1];
  const lastPeriodTotalHandle = lastPeriodData?.[4] as string | undefined;

  return (
    <div className="space-y-6">
      {/* Header & Org Selector */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-ink">
            {orgDisplayName ? orgDisplayName : "Employer Console"}
          </h2>
          <p className="mt-0.5 text-sm text-ink-secondary">
            {selectedOrgId
              ? `Organization #${selectedOrgId.toString()} · ${periodCount.toString()} period(s) executed`
              : "Register an organization below to start managing confidential payroll."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {adminOrgIds && adminOrgIds.length > 0 && (
            <select
              value={selectedOrgId?.toString() ?? ""}
              onChange={(e) => setSelectedOrgId(BigInt(e.target.value))}
              aria-label="Select organization"
              className="h-10 rounded-lg border border-line bg-surface px-3 text-xs font-medium text-ink"
            >
              {adminOrgIds.map((id) => (
                <option key={id.toString()} value={id.toString()}>
                  Org #{id.toString()}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => setShieldOpen(true)}
            disabled={wrongNetwork}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-line-strong bg-elevated px-3.5 text-xs font-medium text-ink hover:border-gold/50 hover:text-gold disabled:opacity-50"
          >
            <Shield className="h-3.5 w-3.5 text-gold" />
            <span>Shield USDCMock</span>
          </button>
        </div>
      </div>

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

      {/* Top 3 Metric Cards (Request Finance inspired) */}
      {selectedOrgId && (
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="rounded-xl border border-line bg-surface p-5">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 uppercase tracking-wider text-ink-muted">
                <Vault className="h-3.5 w-3.5 text-gold" />
                <span>Vault Balance</span>
              </span>
              <span className="font-mono text-[11px] text-ink-muted">cUSDCMock</span>
            </div>
            <div className="mt-3">
              <SealedValue
                handle={vaultBalanceHandle}
                contractAddress={PAYROLL_ADDR}
                size="md"
                buttonLabel="Unseal"
              />
            </div>
          </div>

          <div className="rounded-xl border border-line bg-surface p-5">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 uppercase tracking-wider text-ink-muted">
                <Users className="h-3.5 w-3.5 text-gold" />
                <span>Active Team Members</span>
              </span>
              <span className="sealed-badge rounded-full px-2 py-0.5 text-[10px]">Public</span>
            </div>
            <p className="mt-3 font-mono text-3xl font-semibold tabular-nums text-ink">
              {activeRows.length}
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              {rows.length} total registered address(es)
            </p>
          </div>

          <div className="rounded-xl border border-line bg-surface p-5">
            <div className="flex items-center justify-between text-xs">
              <span className="uppercase tracking-wider text-ink-muted">Last Payroll Period</span>
              {lastPeriodLabel && (
                <span className="font-mono text-[11px] text-gold">{lastPeriodLabel}</span>
              )}
            </div>
            <div className="mt-3">
              {periodCount > 0n ? (
                <SealedValue
                  handle={lastPeriodTotalHandle}
                  contractAddress={PAYROLL_ADDR}
                  size="md"
                  buttonLabel="Unseal"
                />
              ) : (
                <span className="sealed-badge inline-flex rounded-full px-2.5 py-1 text-xs">
                  No payroll executed yet
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Create Organization Card */}
      <section className="rounded-xl border border-line bg-surface p-5">
        <h3 className="text-sm font-medium text-ink">
          {adminOrgIds && adminOrgIds.length > 0
            ? "Register another organization"
            : "Create your organization"}
        </h3>
        <form onSubmit={handleCreateOrg} className="mt-3 grid gap-3 sm:grid-cols-3">
          <input
            type="text"
            value={orgName}
            onChange={(e) => setOrgName(e.target.value)}
            placeholder="Organization name (e.g. Acme DAO)"
            maxLength={64}
            className="h-10 rounded-lg border border-line bg-muted-surface px-3 text-sm text-ink outline-none placeholder:text-ink-muted focus:border-gold"
          />
          <input
            type="text"
            value={orgAuditor}
            onChange={(e) => setOrgAuditor(e.target.value)}
            placeholder="Auditor address 0x… (optional)"
            className="h-10 rounded-lg border border-line bg-muted-surface px-3 font-mono text-xs text-ink outline-none placeholder:text-ink-muted focus:border-gold"
          />
          <button
            type="submit"
            disabled={creatingOrg || wrongNetwork}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-gold px-4 text-sm font-semibold text-on-gold hover:bg-gold-hover disabled:opacity-60"
          >
            {creatingOrg ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Plus className="h-4 w-4" />
            )}
            <span>{creatingOrg ? "Registering…" : "Create Organization"}</span>
          </button>
        </form>
      </section>

      {selectedOrgId && (
        <>
          {/* 2 Tabs */}
          <div className="flex gap-2 border-b border-line pb-px">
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
              Auditor &amp; Access Control
            </button>
          </div>

          {activeTab === "team" ? (
            <div className="space-y-6">
              {/* Vault Funding Bar */}
              <section className="rounded-xl border border-line bg-surface p-5">
                <form
                  onSubmit={handleVaultSubmit}
                  className="flex flex-wrap items-center gap-3"
                >
                  <div className="inline-flex h-10 rounded-lg border border-line bg-muted-surface p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setVaultMode("deposit")}
                      className={cn(
                        "rounded-md px-3 font-medium transition-colors",
                        vaultMode === "deposit" ? "bg-elevated text-ink" : "text-ink-muted",
                      )}
                    >
                      Deposit
                    </button>
                    <button
                      type="button"
                      onClick={() => setVaultMode("withdraw")}
                      className={cn(
                        "rounded-md px-3 font-medium transition-colors",
                        vaultMode === "withdraw" ? "bg-elevated text-ink" : "text-ink-muted",
                      )}
                    >
                      Withdraw
                    </button>
                  </div>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={vaultAmount}
                    onChange={(e) => setVaultAmount(e.target.value)}
                    placeholder="Amount in cUSDCMock"
                    className="h-10 min-w-44 flex-1 rounded-lg border border-line bg-muted-surface px-3 font-mono text-sm tabular-nums text-ink outline-none placeholder:text-ink-muted focus:border-gold"
                  />
                  <button
                    type="submit"
                    disabled={vaultBusy || wrongNetwork}
                    className="inline-flex h-10 items-center gap-2 rounded-lg bg-gold px-4 text-xs font-semibold text-on-gold hover:bg-gold-hover disabled:opacity-60"
                  >
                    {vaultBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    <span>
                      {vaultMode === "deposit"
                        ? isOperator
                          ? "Deposit to Vault"
                          : "Approve & Deposit"
                        : "Withdraw from Vault"}
                    </span>
                  </button>
                </form>
                <p className="mt-2 text-xs text-ink-muted">
                  Operator permission:{" "}
                  <span className={isOperator ? "text-unsealed-text" : "text-ink-secondary"}>
                    {isOperator
                      ? "Active for SlipSealPayroll"
                      : "Will request one-time operator approval before deposit"}
                  </span>
                </p>
              </section>

              {/* Team & Base Salaries */}
              <section className="rounded-xl border border-line bg-surface p-5">
                <h3 className="text-base font-medium text-ink">
                  Team &amp; encrypted base salaries
                </h3>
                <p className="mt-0.5 text-xs text-ink-secondary">
                  Base salaries are encrypted client-side. Only Admin and that employee hold ACL access.
                </p>

                <form onSubmit={handleUpsertEmployee} className="mt-4 grid gap-3 sm:grid-cols-4">
                  <input
                    type="text"
                    value={empAddress}
                    onChange={(e) => setEmpAddress(e.target.value)}
                    placeholder="Employee wallet 0x…"
                    className="h-10 rounded-lg border border-line bg-muted-surface px-3 font-mono text-xs text-ink outline-none placeholder:text-ink-muted focus:border-gold sm:col-span-2"
                  />
                  <input
                    type="text"
                    inputMode="decimal"
                    value={empSalary}
                    onChange={(e) => setEmpSalary(e.target.value)}
                    placeholder="Base salary (cUSDC)"
                    className="h-10 rounded-lg border border-line bg-muted-surface px-3 font-mono text-sm tabular-nums text-ink outline-none placeholder:text-ink-muted focus:border-gold"
                  />
                  <button
                    type="submit"
                    disabled={empBusy || wrongNetwork}
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-line-strong bg-elevated px-4 text-xs font-medium text-ink hover:border-gold/50 hover:text-gold disabled:opacity-60"
                  >
                    {empBusy ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Plus className="h-3.5 w-3.5 text-gold" />
                    )}
                    <span>Add Employee</span>
                  </button>
                </form>

                <div className="mt-5 overflow-x-auto rounded-lg border border-line">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-muted-surface">
                      <tr className="border-b border-line text-xs uppercase tracking-wider text-ink-muted">
                        <th className="px-4 py-3 font-medium">Wallet Address</th>
                        <th className="px-4 py-3 font-medium">Base Salary</th>
                        <th className="px-4 py-3 font-medium">Last Paid</th>
                        <th className="px-4 py-3 font-medium">Status</th>
                        <th className="px-4 py-3 text-right font-medium">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {rows.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-4 py-10 text-center text-xs text-ink-muted">
                            No employees added yet. Add a wallet above to encrypt their base salary.
                          </td>
                        </tr>
                      ) : (
                        rows.map((r) => (
                          <tr key={r.wallet} className="hover:bg-elevated/40">
                            <td className="px-4 py-3 font-mono text-xs text-ink">
                              {shortHex(r.wallet, 8, 6)}
                            </td>
                            <td className="px-4 py-3">
                              <SealedValue
                                handle={r.salaryHandle}
                                contractAddress={PAYROLL_ADDR}
                                size="sm"
                              />
                            </td>
                            <td className="px-4 py-3 font-mono text-xs tabular-nums text-ink-secondary">
                              {r.lastPaidPeriod > 0n ? `#${r.lastPaidPeriod.toString()}` : "—"}
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={cn(
                                  "inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-medium",
                                  r.active ? "unsealed-badge" : "sealed-badge",
                                )}
                              >
                                {r.active ? "Active" : "Inactive"}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right">
                              <button
                                type="button"
                                onClick={() => handleToggleActive(r.wallet, !r.active)}
                                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-elevated px-2.5 text-xs text-ink-secondary hover:border-line-strong hover:text-ink"
                              >
                                {r.active ? (
                                  <>
                                    <UserX className="h-3.5 w-3.5" />
                                    <span>Deactivate</span>
                                  </>
                                ) : (
                                  <>
                                    <UserCheck className="h-3.5 w-3.5 text-unsealed-text" />
                                    <span>Activate</span>
                                  </>
                                )}
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* Run Batch Payroll */}
              <section className="rounded-xl border border-line bg-surface p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h3 className="text-base font-medium text-ink">Run Batch Payroll</h3>
                    <p className="mt-0.5 text-xs text-ink-secondary">
                      All bonus and deduction adjustments share one Zama input proof. Insufficient
                      vault balance pays 0 instead of reverting.
                    </p>
                  </div>
                  <input
                    type="text"
                    value={periodLabel}
                    onChange={(e) => setPeriodLabel(e.target.value)}
                    placeholder="Period label"
                    maxLength={64}
                    className="h-10 rounded-lg border border-line bg-muted-surface px-3 text-xs font-medium text-ink outline-none focus:border-gold"
                  />
                </div>

                <form onSubmit={handleRunPayroll} className="mt-4 space-y-4">
                  <div className="overflow-x-auto rounded-lg border border-line">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-muted-surface">
                        <tr className="border-b border-line uppercase tracking-wider text-ink-muted">
                          <th className="px-4 py-3 font-medium">Include</th>
                          <th className="px-4 py-3 font-medium">Employee</th>
                          <th className="px-4 py-3 font-medium">Bonus (cUSDC)</th>
                          <th className="px-4 py-3 font-medium">Deduction (cUSDC)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {activeRows.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="px-4 py-8 text-center text-ink-muted">
                              Add at least one active employee to run batch payroll.
                            </td>
                          </tr>
                        ) : (
                          activeRows.map((r) => {
                            const checked = Boolean(selectedRecipients[r.wallet]);
                            return (
                              <tr key={r.wallet} className="hover:bg-elevated/40">
                                <td className="px-4 py-3">
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={(e) =>
                                      setSelectedRecipients((prev) => ({
                                        ...prev,
                                        [r.wallet]: e.target.checked,
                                      }))
                                    }
                                    className="h-4 w-4 rounded border-line accent-gold"
                                  />
                                </td>
                                <td className="px-4 py-3 font-mono text-ink">
                                  {shortHex(r.wallet, 8, 6)}
                                </td>
                                <td className="px-4 py-3">
                                  <input
                                    type="text"
                                    inputMode="decimal"
                                    disabled={!checked}
                                    value={bonusInputs[r.wallet] ?? ""}
                                    onChange={(e) =>
                                      setBonusInputs((prev) => ({
                                        ...prev,
                                        [r.wallet]: e.target.value,
                                      }))
                                    }
                                    placeholder="0"
                                    className="h-9 w-32 rounded-lg border border-line bg-muted-surface px-2.5 font-mono tabular-nums text-ink outline-none focus:border-gold disabled:opacity-40"
                                  />
                                </td>
                                <td className="px-4 py-3">
                                  <input
                                    type="text"
                                    inputMode="decimal"
                                    disabled={!checked}
                                    value={deductionInputs[r.wallet] ?? ""}
                                    onChange={(e) =>
                                      setDeductionInputs((prev) => ({
                                        ...prev,
                                        [r.wallet]: e.target.value,
                                      }))
                                    }
                                    placeholder="0"
                                    className="h-9 w-32 rounded-lg border border-line bg-muted-surface px-2.5 font-mono tabular-nums text-ink outline-none focus:border-gold disabled:opacity-40"
                                  />
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs text-ink-secondary">
                      Selected:{" "}
                      <span className="font-mono font-semibold tabular-nums text-ink">
                        {activeRows.filter((r) => selectedRecipients[r.wallet]).length}
                      </span>{" "}
                      recipient(s) (max 20 per batch)
                    </p>
                    <button
                      type="submit"
                      disabled={payrollBusy || wrongNetwork}
                      className="inline-flex h-10 items-center gap-2 rounded-lg bg-gold px-5 text-xs font-semibold text-on-gold hover:bg-gold-hover disabled:opacity-60"
                    >
                      {payrollBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Play className="h-3.5 w-3.5" />
                      )}
                      <span>{payrollBusy ? "Executing Payroll…" : "Run Batch Payroll"}</span>
                    </button>
                  </div>
                </form>
              </section>
            </div>
          ) : (
            /* Tab 2: Auditor & Access Control */
            <div className="grid gap-6 lg:grid-cols-2">
              <section className="rounded-xl border border-line bg-surface p-6">
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="h-5 w-5 text-gold" />
                  <h3 className="text-base font-medium text-ink">Assigned Auditor</h3>
                </div>
                <p className="mt-1 text-xs text-ink-secondary">
                  Active auditors automatically receive ACL permission on future period aggregate
                  totals—never on individual employee salaries.
                </p>

                <div className="mt-4 rounded-lg border border-line bg-muted-surface p-3.5">
                  <p className="text-[11px] uppercase tracking-wider text-ink-muted">
                    Current Auditor Wallet
                  </p>
                  <p className="mt-1 font-mono text-sm text-ink">
                    {orgAuditorAddr &&
                    orgAuditorAddr !== "0x0000000000000000000000000000000000000000"
                      ? shortHex(orgAuditorAddr, 12, 10)
                      : "Not assigned"}
                  </p>
                </div>

                <form onSubmit={handleSetAuditor} className="mt-4 space-y-3">
                  <input
                    type="text"
                    value={newAuditor}
                    onChange={(e) => setNewAuditor(e.target.value)}
                    placeholder="New auditor 0x… (leave blank to revoke future access)"
                    className="h-10 w-full rounded-lg border border-line bg-muted-surface px-3 font-mono text-xs text-ink outline-none placeholder:text-ink-muted focus:border-gold"
                  />
                  <button
                    type="submit"
                    disabled={auditorBusy || wrongNetwork}
                    className="h-10 w-full rounded-lg bg-gold px-4 text-xs font-semibold text-on-gold hover:bg-gold-hover disabled:opacity-60"
                  >
                    Update Auditor
                  </button>
                </form>
              </section>

              <section className="rounded-xl border border-line bg-surface p-6">
                <h3 className="text-base font-medium text-ink">
                  Explicit Historical Period Grant
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                  When you rotate auditors, the new auditor cannot read previous periods or the
                  cumulative all-time total. Explicitly grant access to a past period aggregate here
                  when needed.
                </p>
                <div className="mt-5 flex gap-3">
                  <input
                    type="number"
                    min={1}
                    value={grantPeriodId}
                    onChange={(e) => setGrantPeriodId(e.target.value)}
                    placeholder="Period ID"
                    className="h-10 w-32 rounded-lg border border-line bg-muted-surface px-3 font-mono text-sm tabular-nums text-ink outline-none focus:border-gold"
                  />
                  <button
                    type="button"
                    onClick={handleGrantHistoricalPeriod}
                    disabled={auditorBusy || wrongNetwork}
                    className="h-10 flex-1 rounded-lg border border-line-strong bg-elevated px-4 text-xs font-medium text-ink hover:border-gold/50 hover:text-gold disabled:opacity-60"
                  >
                    Grant Period Aggregate
                  </button>
                </div>
                <p className="mt-3 text-xs text-ink-muted">
                  Executed periods in this org:{" "}
                  <span className="font-mono text-ink">{periodCount.toString()}</span>
                </p>
              </section>
            </div>
          )}
        </>
      )}

      <ShieldModal
        open={shieldOpen}
        onClose={() => setShieldOpen(false)}
        publicBalance={usdcBalance}
        onSuccess={refreshAll}
      />
    </div>
  );
}
