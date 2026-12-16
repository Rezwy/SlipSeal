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

  // Read admin's org IDs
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
      const txHash = await writeContractAsync({
        address: PAYROLL_ADDR,
        abi: slipSealPayrollAbi,
        functionName: "registerOrganization",
        args: [orgName.trim(), auditorAddr],
      });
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
        setStatusMsg("Approving SlipSealPayroll as cUSDCMock operator…");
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

      setStatusMsg("Encrypting amount in browser…");
      const encrypted = await encrypt.mutateAsync({
        values: [{ value: parsed, type: "euint64" }],
        contractAddress: PAYROLL_ADDR,
        userAddress: address,
      });

      const txHash = await writeContractAsync({
        address: PAYROLL_ADDR,
        abi: slipSealPayrollAbi,
        functionName: vaultMode === "deposit" ? "depositConfidential" : "withdrawConfidential",
        args: [selectedOrgId, encrypted.encryptedValues[0], encrypted.inputProof],
      });
      if (publicClient) await publicClient.waitForTransactionReceipt({ hash: txHash });

      setVaultAmount("");
      await refreshAll();
      setStatusMsg(vaultMode === "deposit" ? "Vault deposit confirmed." : "Vault withdrawal confirmed.");
      recordProof({
        action: vaultMode === "deposit" ? "Vault deposit" : "Vault withdrawal",
        txHash,
        handle: encrypted.encryptedValues[0],
        localPlaintext: `${formatUsdc(parsed)} cUSDCMock`,
        roleNote: "Amount stayed encrypted end-to-end. Only Employer Admin can unseal vault balance.",
      });
    } catch (err) {
      setError(friendlyError(err));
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
        localPlaintext: target === "0x0000000000000000000000000000000000000000" ? "Auditor removed" : shortHex(target),
        roleNote: "Previous auditor no longer receives ACL access on future period totals.",
      });
    } catch (err) {
      setError(friendlyError(err));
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
      const txHash = await writeContractAsync({
        address: PAYROLL_ADDR,
        abi: slipSealPayrollAbi,
        functionName: "grantAuditorPeriodAccess",
        args: [selectedOrgId, BigInt(pid)],
      });
      if (publicClient) await publicClient.waitForTransactionReceipt({ hash: txHash });
      setStatusMsg(`Granted active auditor access to period #${pid} total.`);
    } catch (err) {
      setError(friendlyError(err));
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
      setStatusMsg("Encrypting base salary…");
      const encrypted = await encrypt.mutateAsync({
        values: [{ value: parsedSalary, type: "euint64" }],
        contractAddress: PAYROLL_ADDR,
        userAddress: address,
      });

      const txHash = await writeContractAsync({
        address: PAYROLL_ADDR,
        abi: slipSealPayrollAbi,
        functionName: "upsertEmployee",
        args: [selectedOrgId, empAddress.trim() as Address, encrypted.encryptedValues[0], encrypted.inputProof],
      });
      if (publicClient) await publicClient.waitForTransactionReceipt({ hash: txHash });

      const savedAddr = empAddress.trim();
      setEmpAddress("");
      setEmpSalary("");
      await refreshAll();
      setStatusMsg("Employee salary saved on-chain as ciphertext.");
      recordProof({
        action: "Save employee salary",
        txHash,
        handle: encrypted.encryptedValues[0],
        localPlaintext: `${formatUsdc(parsedSalary)} cUSDCMock for ${shortHex(savedAddr)}`,
        roleNote: "ACL granted only to Employer Admin and this employee.",
      });
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setEmpBusy(false);
    }
  };

  const handleToggleActive = async (emp: Address, nextActive: boolean) => {
    setError(null);
    setStatusMsg(null);
    if (!selectedOrgId) return;
    try {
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

    const targets = rows.filter((r) => r.active && selectedRecipients[r.wallet]);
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
      setStatusMsg(`Encrypting ${values.length} adjustment values in one proof…`);
      const encrypted = await encrypt.mutateAsync({
        values,
        contractAddress: PAYROLL_ADDR,
        userAddress: address,
      });

      const bonuses = targets.map((_, idx) => encrypted.encryptedValues[idx * 2]);
      const deductions = targets.map((_, idx) => encrypted.encryptedValues[idx * 2 + 1]);
      const recipients = targets.map((t) => t.wallet);

      const txHash = await writeContractAsync({
        address: PAYROLL_ADDR,
        abi: slipSealPayrollAbi,
        functionName: "runPayroll",
        args: [selectedOrgId, periodLabel.trim(), recipients, bonuses, deductions, encrypted.inputProof],
      });
      if (publicClient) await publicClient.waitForTransactionReceipt({ hash: txHash });

      setBonusInputs({});
      setDeductionInputs({});
      await refreshAll();
      setStatusMsg(`Payroll "${periodLabel.trim()}" executed for ${targets.length} recipient(s).`);
      recordProof({
        action: `Run payroll (${periodLabel.trim()})`,
        txHash,
        localPlaintext: `${targets.length} sealed payslip(s) issued`,
        roleNote: "Individual payslips visible only to each recipient + Admin. Period total visible to Auditor.",
      });
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setPayrollBusy(false);
    }
  };

  if (!IS_PAYROLL_DEPLOYED) {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-semibold text-ink">Employer console</h2>
          <p className="mt-1 text-sm text-ink-muted">
            Manage treasury vaults, encrypted employee salaries, batch payroll, and auditor access.
          </p>
        </div>
        <DeploymentNotice />
      </div>
    );
  }

  if (!isConnected) {
    return (
      <div className="rounded-2xl border border-line bg-surface p-8 text-center">
        <Building2 className="mx-auto h-8 w-8 text-seal" />
        <h2 className="mt-3 text-lg font-semibold text-ink">Connect your Employer wallet</h2>
        <p className="mx-auto mt-1 max-w-md text-sm text-ink-muted">
          Connect a BSC Testnet wallet to create an organization, fund your encrypted vault, and run
          confidential payroll.
        </p>
      </div>
    );
  }

  const orgAuditorAddr = orgData?.[1];
  const orgDisplayName = orgData?.[2];
  const periodCount = orgData?.[3] ?? 0n;
  const vaultBalanceHandle = orgData?.[6] as string | undefined;
  const allTimeHandle = orgData?.[7] as string | undefined;

  return (
    <div className="space-y-6">
      {/* Org Header & Selector */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-ink">
            {orgDisplayName ? orgDisplayName : "Employer console"}
          </h2>
          <p className="mt-0.5 text-sm text-ink-muted">
            {selectedOrgId
              ? `Organization #${selectedOrgId.toString()} · ${periodCount.toString()} payroll period(s) executed`
              : "Create an organization to start managing confidential payroll."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {adminOrgIds && adminOrgIds.length > 0 && (
            <select
              value={selectedOrgId?.toString() ?? ""}
              onChange={(e) => setSelectedOrgId(BigInt(e.target.value))}
              aria-label="Select organization"
              className="rounded-lg border border-line bg-surface px-3 py-2 text-xs font-medium text-ink"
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
            className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-2 text-xs font-medium text-ink hover:bg-surface-subtle disabled:opacity-50"
          >
            <Shield className="h-3.5 w-3.5 text-seal" />
            <span>Shield USDCMock</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-danger/20 bg-danger-soft px-4 py-3 text-xs text-danger">
          {error}
        </div>
      )}
      {statusMsg && (
        <div className="rounded-xl border border-seal/25 bg-seal-soft px-4 py-3 text-xs text-seal">
          {statusMsg}
        </div>
      )}

      {/* Create Organization Card */}
      <section className="rounded-2xl border border-line bg-surface p-5">
        <h3 className="text-sm font-semibold text-ink">
          {adminOrgIds && adminOrgIds.length > 0 ? "Register another organization" : "Create your organization"}
        </h3>
        <form onSubmit={handleCreateOrg} className="mt-3 grid gap-3 sm:grid-cols-3">
          <input
            type="text"
            value={orgName}
            onChange={(e) => setOrgName(e.target.value)}
            placeholder="Organization name (e.g. Acme DAO)"
            maxLength={64}
            className="rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink outline-none focus:border-seal"
          />
          <input
            type="text"
            value={orgAuditor}
            onChange={(e) => setOrgAuditor(e.target.value)}
            placeholder="Auditor address (optional)"
            className="rounded-lg border border-line bg-canvas px-3 py-2 font-mono text-xs text-ink outline-none focus:border-seal"
          />
          <button
            type="submit"
            disabled={creatingOrg || wrongNetwork}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-seal px-4 py-2 text-sm font-medium text-white hover:bg-seal-hover disabled:opacity-60"
          >
            {creatingOrg ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            <span>{creatingOrg ? "Registering…" : "Create organization"}</span>
          </button>
        </form>
      </section>

      {selectedOrgId && (
        <>
          {/* Treasury & Auditor Row */}
          <div className="grid gap-6 lg:grid-cols-3">
            <section className="rounded-2xl border border-line bg-surface p-5 lg:col-span-2">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-xs font-medium text-ink-muted">
                    <Vault className="h-4 w-4 text-seal" />
                    <span>Confidential vault balance (Admin only)</span>
                  </div>
                  <div className="mt-2.5">
                    <SealedValue
                      handle={vaultBalanceHandle}
                      contractAddress={PAYROLL_ADDR}
                      size="lg"
                      buttonLabel="Unseal vault"
                    />
                  </div>
                </div>
                <div>
                  <p className="text-xs font-medium text-ink-muted">All-time paid (Admin only)</p>
                  <div className="mt-2">
                    <SealedValue
                      handle={allTimeHandle}
                      contractAddress={PAYROLL_ADDR}
                      size="sm"
                      uninitializedLabel="None yet"
                    />
                  </div>
                </div>
              </div>

              <form onSubmit={handleVaultSubmit} className="mt-5 border-t border-line pt-4">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex rounded-lg border border-line bg-canvas p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setVaultMode("deposit")}
                      className={`rounded-md px-3 py-1.5 font-medium ${
                        vaultMode === "deposit" ? "bg-surface text-ink shadow-xs" : "text-ink-muted"
                      }`}
                    >
                      Deposit
                    </button>
                    <button
                      type="button"
                      onClick={() => setVaultMode("withdraw")}
                      className={`rounded-md px-3 py-1.5 font-medium ${
                        vaultMode === "withdraw" ? "bg-surface text-ink shadow-xs" : "text-ink-muted"
                      }`}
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
                    className="min-w-44 flex-1 rounded-lg border border-line bg-canvas px-3 py-2 text-sm tabular-nums text-ink outline-none focus:border-seal"
                  />
                  <button
                    type="submit"
                    disabled={vaultBusy || wrongNetwork}
                    className="inline-flex items-center gap-2 rounded-lg bg-seal px-4 py-2 text-xs font-medium text-white hover:bg-seal-hover disabled:opacity-60"
                  >
                    {vaultBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    <span>
                      {vaultMode === "deposit"
                        ? isOperator
                          ? "Deposit to vault"
                          : "Approve & deposit"
                        : "Withdraw from vault"}
                    </span>
                  </button>
                </div>
                <p className="mt-2 text-xs text-ink-muted">
                  Operator approval: {isOperator ? "Active for SlipSealPayroll" : "Will prompt once before first deposit"}.
                </p>
              </form>
            </section>

            {/* Auditor Controls */}
            <section className="rounded-2xl border border-line bg-surface p-5">
              <div className="flex items-center gap-2 text-xs font-medium text-ink-muted">
                <ShieldCheck className="h-4 w-4 text-seal" />
                <span>Auditor access</span>
              </div>
              <p className="mt-2 font-mono text-xs text-ink">
                {orgAuditorAddr && orgAuditorAddr !== "0x0000000000000000000000000000000000000000"
                  ? shortHex(orgAuditorAddr, 10, 8)
                  : "Not assigned"}
              </p>
              <form onSubmit={handleSetAuditor} className="mt-3 space-y-2">
                <input
                  type="text"
                  value={newAuditor}
                  onChange={(e) => setNewAuditor(e.target.value)}
                  placeholder="New auditor 0x… (blank clears)"
                  className="w-full rounded-lg border border-line bg-canvas px-3 py-2 font-mono text-xs text-ink outline-none focus:border-seal"
                />
                <button
                  type="submit"
                  disabled={auditorBusy || wrongNetwork}
                  className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-xs font-medium text-ink hover:bg-surface-subtle disabled:opacity-60"
                >
                  Update auditor
                </button>
              </form>

              <div className="mt-4 border-t border-line pt-3">
                <p className="text-xs text-ink-muted">Share an earlier period total with current auditor:</p>
                <div className="mt-2 flex gap-2">
                  <input
                    type="number"
                    min={1}
                    value={grantPeriodId}
                    onChange={(e) => setGrantPeriodId(e.target.value)}
                    className="w-20 rounded-lg border border-line bg-canvas px-2.5 py-1.5 text-xs tabular-nums text-ink"
                  />
                  <button
                    type="button"
                    onClick={handleGrantHistoricalPeriod}
                    disabled={auditorBusy || wrongNetwork}
                    className="flex-1 rounded-lg bg-surface-subtle px-3 py-1.5 text-xs font-medium text-ink hover:bg-line/50 disabled:opacity-60"
                  >
                    Grant period total
                  </button>
                </div>
              </div>
            </section>
          </div>

          {/* Employee Registry */}
          <section className="rounded-2xl border border-line bg-surface p-5">
            <h3 className="text-base font-semibold text-ink">Team &amp; encrypted base salaries</h3>
            <p className="mt-0.5 text-xs text-ink-muted">
              Each salary is encrypted client-side. Only Admin and that specific employee hold ACL access.
            </p>

            <form onSubmit={handleUpsertEmployee} className="mt-4 grid gap-3 sm:grid-cols-4">
              <input
                type="text"
                value={empAddress}
                onChange={(e) => setEmpAddress(e.target.value)}
                placeholder="Employee wallet 0x…"
                className="rounded-lg border border-line bg-canvas px-3 py-2 font-mono text-xs text-ink outline-none focus:border-seal sm:col-span-2"
              />
              <input
                type="text"
                inputMode="decimal"
                value={empSalary}
                onChange={(e) => setEmpSalary(e.target.value)}
                placeholder="Base salary (cUSDCMock)"
                className="rounded-lg border border-line bg-canvas px-3 py-2 text-sm tabular-nums text-ink outline-none focus:border-seal"
              />
              <button
                type="submit"
                disabled={empBusy || wrongNetwork}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-seal px-4 py-2 text-xs font-medium text-white hover:bg-seal-hover disabled:opacity-60"
              >
                {empBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Save employee</span>
              </button>
            </form>

            <div className="mt-5 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-line text-xs text-ink-muted">
                    <th className="py-2.5 pr-4 font-medium">Wallet</th>
                    <th className="py-2.5 pr-4 font-medium">Status</th>
                    <th className="py-2.5 pr-4 font-medium">Base salary</th>
                    <th className="py-2.5 pr-4 font-medium">Last paid</th>
                    <th className="py-2.5 text-right font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {rows.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-xs text-ink-muted">
                        No employees added yet. Add a wallet above to encrypt their base salary.
                      </td>
                    </tr>
                  ) : (
                    rows.map((r) => (
                      <tr key={r.wallet}>
                        <td className="py-3 pr-4 font-mono text-xs text-ink">
                          {shortHex(r.wallet, 8, 6)}
                        </td>
                        <td className="py-3 pr-4">
                          <span
                            className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${
                              r.active
                                ? "bg-seal-soft text-seal"
                                : "bg-surface-subtle text-ink-muted"
                            }`}
                          >
                            {r.active ? "Active" : "Inactive"}
                          </span>
                        </td>
                        <td className="py-3 pr-4">
                          <SealedValue
                            handle={r.salaryHandle}
                            contractAddress={PAYROLL_ADDR}
                            size="sm"
                          />
                        </td>
                        <td className="py-3 pr-4 text-xs tabular-nums text-ink-muted">
                          {r.lastPaidPeriod > 0n ? `Period #${r.lastPaidPeriod.toString()}` : "Never"}
                        </td>
                        <td className="py-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleToggleActive(r.wallet, !r.active)}
                            className="inline-flex items-center gap-1 rounded-md border border-line px-2.5 py-1 text-xs text-ink-muted hover:border-line-strong hover:text-ink"
                          >
                            {r.active ? (
                              <>
                                <UserX className="h-3 w-3" />
                                <span>Deactivate</span>
                              </>
                            ) : (
                              <>
                                <UserCheck className="h-3 w-3 text-seal" />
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
          <section className="rounded-2xl border border-line bg-surface p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h3 className="text-base font-semibold text-ink">Run encrypted batch payroll</h3>
                <p className="mt-0.5 text-xs text-ink-muted">
                  Bonuses and deductions are packed into a single encrypted proof. Insufficient vault
                  balance pays 0 instead of reverting to prevent leakage.
                </p>
              </div>
              <input
                type="text"
                value={periodLabel}
                onChange={(e) => setPeriodLabel(e.target.value)}
                placeholder="Period label"
                maxLength={64}
                className="rounded-lg border border-line bg-canvas px-3 py-2 text-xs font-medium text-ink outline-none focus:border-seal"
              />
            </div>

            <form onSubmit={handleRunPayroll} className="mt-4 space-y-4">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-line text-ink-muted">
                      <th className="py-2 pr-3 font-medium">Include</th>
                      <th className="py-2 pr-3 font-medium">Employee</th>
                      <th className="py-2 pr-3 font-medium">Bonus (cUSDCMock)</th>
                      <th className="py-2 font-medium">Deduction (cUSDCMock)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {rows.filter((r) => r.active).length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-6 text-center text-ink-muted">
                          Add at least one active employee to run payroll.
                        </td>
                      </tr>
                    ) : (
                      rows
                        .filter((r) => r.active)
                        .map((r) => {
                          const checked = Boolean(selectedRecipients[r.wallet]);
                          return (
                            <tr key={r.wallet}>
                              <td className="py-2.5 pr-3">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={(e) =>
                                    setSelectedRecipients((prev) => ({
                                      ...prev,
                                      [r.wallet]: e.target.checked,
                                    }))
                                  }
                                  className="h-4 w-4 rounded border-line accent-seal"
                                />
                              </td>
                              <td className="py-2.5 pr-3 font-mono text-ink">
                                {shortHex(r.wallet, 8, 6)}
                              </td>
                              <td className="py-2.5 pr-3">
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
                                  className="w-32 rounded-md border border-line bg-canvas px-2.5 py-1.5 tabular-nums text-ink outline-none focus:border-seal disabled:opacity-40"
                                />
                              </td>
                              <td className="py-2.5">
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
                                  className="w-32 rounded-md border border-line bg-canvas px-2.5 py-1.5 tabular-nums text-ink outline-none focus:border-seal disabled:opacity-40"
                                />
                              </td>
                            </tr>
                          );
                        })
                    )}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                <p className="text-xs text-ink-muted">
                  Selected:{" "}
                  <span className="font-semibold tabular-nums text-ink">
                    {rows.filter((r) => r.active && selectedRecipients[r.wallet]).length}
                  </span>{" "}
                  active recipient(s) (max 20 per batch)
                </p>
                <button
                  type="submit"
                  disabled={payrollBusy || wrongNetwork}
                  className="inline-flex items-center gap-2 rounded-lg bg-seal px-4 py-2 text-xs font-medium text-white hover:bg-seal-hover disabled:opacity-60"
                >
                  {payrollBusy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Play className="h-3.5 w-3.5" />
                  )}
                  <span>{payrollBusy ? "Executing payroll…" : "Run payroll"}</span>
                </button>
              </div>
            </form>
          </section>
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
