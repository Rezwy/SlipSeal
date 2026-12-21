"use client";

import { useMemo, useState, useEffect } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  useAccount,
  usePublicClient,
  useReadContract,
  useReadContracts,
  useWriteContract,
} from "wagmi";
import { useEncrypt } from "@zama-fhe/react-sdk";
import { isAddress, zeroAddress, type Address } from "viem";
import {
  ArrowLeftRight,
  Check,
  Copy,
  Loader2,
  Lock,
  LockOpen,
  Plus,
  Shield,
  X,
  Zap,
} from "lucide-react";
import {
  CipherSplitIcon,
  DiamondKeyholeIcon,
  PeriodSealIcon,
  TeamLedgerIcon,
} from "@/components/SlipSealIcons";
import {
  ADDRESSES,
  BSC_TESTNET_CHAIN_ID,
  IS_PAYROLL_DEPLOYED,
} from "@/lib/contracts";
import { slipSealPayrollAbi } from "@/lib/abis/slipSealPayroll";
import { usdcMockAbi } from "@/lib/abis/usdcMock";
import { formatUsdc, friendlyError, parseUsdc, shortHex } from "@/lib/format";
import { SealedValue } from "@/components/SealedValue";
import { ShieldModal } from "@/components/ShieldModal";
import { VaultTransferModal } from "@/components/VaultTransferModal";
import { ShimmerButton } from "@/components/magicui/shimmer-button";
import { PrivacySwitchPill } from "@/components/PrivacySwitchPill";
import { Button } from "@/components/ui/button";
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
  const [vaultModalOpen, setVaultModalOpen] = useState(false);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [createOrgOpen, setCreateOrgOpen] = useState(false);

  const [newOrgName, setNewOrgName] = useState("");
  const [newOrgAuditor, setNewOrgAuditor] = useState("");
  const [orgBusy, setOrgBusy] = useState(false);

  const [liveAdjustments, setLiveAdjustments] = useState<
    Record<string, { bonus: string; deduction: string }>
  >({});
  const [togglingWallet, setTogglingWallet] = useState<string | null>(null);
  const [copiedWallet, setCopiedWallet] = useState<string | null>(null);

  const [demoRevealedIds, setDemoRevealedIds] = useState<Record<string, boolean>>({
    "emp-1": true,
    "emp-3": true,
    "emp-5": true,
  });
  const [demoDecryptingId, setDemoDecryptingId] = useState<string | null>(null);

  const [empName, setEmpName] = useState("");
  const [empDept, setEmpDept] = useState("Core Protocol");
  const [empAddress, setEmpAddress] = useState("");
  const [empSalary, setEmpSalary] = useState("");
  const [empBusy, setEmpBusy] = useState(false);
  const [empError, setEmpError] = useState<string | null>(null);

  useEffect(() => {
    if (!addModalOpen && !createOrgOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (addModalOpen && !empBusy) setAddModalOpen(false);
        if (createOrgOpen && !orgBusy) setCreateOrgOpen(false);
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [addModalOpen, createOrgOpen, empBusy, orgBusy]);

  const [newAuditor, setNewAuditor] = useState("");
  const [grantPeriodId, setGrantPeriodId] = useState("1");
  const [auditorBusy, setAuditorBusy] = useState(false);

  const [periodLabel, setPeriodLabel] = useState("January 2027");
  const [payrollBusy, setPayrollBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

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

  const handleCreateOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatusMsg(null);
    if (!isLive || !address) return;
    if (wrongNetwork) {
      setError("Switch your wallet to BSC Testnet (Chain ID 97) first.");
      return;
    }
    const name = newOrgName.trim();
    const nameBytes = new TextEncoder().encode(name).length;
    if (nameBytes === 0 || nameBytes > 64) {
      setError("Organization name must be between 1 and 64 bytes.");
      return;
    }
    const auditorRaw = newOrgAuditor.trim();
    if (auditorRaw && !isAddress(auditorRaw)) {
      setError("Auditor must be a valid EVM address or left empty.");
      return;
    }

    setOrgBusy(true);
    try {
      setStatusMsg("Confirm organization registration in wallet…");
      const txHash = await writeContractAsync({
        address: PAYROLL_ADDR,
        abi: slipSealPayrollAbi,
        functionName: "registerOrganization",
        args: [name, (auditorRaw || zeroAddress) as Address],
      });
      if (publicClient) await publicClient.waitForTransactionReceipt({ hash: txHash });
      const refreshed = await refetchOrgIds();
      const ids = refreshed.data;
      if (ids && ids.length > 0) {
        setSelectedOrgId(ids[ids.length - 1]);
      }
      setNewOrgName("");
      setNewOrgAuditor("");
      setCreateOrgOpen(false);
      setStatusMsg(`Organization "${name}" registered on BSC Testnet.`);
      recordProof({
        action: `Register Organization (${name})`,
        txHash,
        localPlaintext: "Org metadata public; vault & salaries encrypted",
        roleNote: "On-chain organization created on SlipSealPayroll.",
      });
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setOrgBusy(false);
    }
  };

  const handleToggleEmployeeActive = async (wallet: Address, currentActive: boolean) => {
    if (!isLive || !selectedOrgId) return;
    setError(null);
    setStatusMsg(null);
    if (wrongNetwork) {
      setError("Switch your wallet to BSC Testnet (Chain ID 97) first.");
      return;
    }
    setTogglingWallet(wallet);
    try {
      const txHash = await writeContractAsync({
        address: PAYROLL_ADDR,
        abi: slipSealPayrollAbi,
        functionName: "setEmployeeActive",
        args: [selectedOrgId, wallet, !currentActive],
      });
      if (publicClient) await publicClient.waitForTransactionReceipt({ hash: txHash });
      await refetchEmpDetails();
      setStatusMsg(
        `Employee ${shortHex(wallet, 6, 4)} marked ${!currentActive ? "active" : "inactive"}.`,
      );
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setTogglingWallet(null);
    }
  };

  const handleGrantPeriodAccess = async () => {
    setError(null);
    setStatusMsg(null);
    if (!isLive) {
      setStatusMsg(
        `Granted current auditor ACL access to period #${grantPeriodId} aggregate total (Preview).`,
      );
      return;
    }
    if (wrongNetwork) {
      setError("Switch your wallet to BSC Testnet (Chain ID 97) first.");
      return;
    }
    if (!selectedOrgId) {
      setError("Create or select an organization first.");
      return;
    }
    if (!currentAuditor || currentAuditor === zeroAddress) {
      setError("Set an active auditor address before granting historical period access.");
      return;
    }
    let pid: bigint;
    try {
      pid = BigInt(grantPeriodId.trim());
    } catch {
      setError("Enter a valid numeric period ID.");
      return;
    }
    if (pid < 1n || pid > periodCount) {
      setError(`Period ID must be between 1 and ${periodCount.toString()}.`);
      return;
    }

    setAuditorBusy(true);
    try {
      const txHash = await writeContractAsync({
        address: PAYROLL_ADDR,
        abi: slipSealPayrollAbi,
        functionName: "grantAuditorPeriodAccess",
        args: [selectedOrgId, pid],
      });
      if (publicClient) await publicClient.waitForTransactionReceipt({ hash: txHash });
      setStatusMsg(`Granted active auditor ACL access to period #${pid.toString()} total.`);
      recordProof({
        action: `Grant Auditor Period #${pid.toString()} Total`,
        txHash,
        localPlaintext: "Aggregate handle only — individual salaries remain sealed",
        roleNote: "Historical aggregate ACL granted via FHE.allow on BSC Testnet.",
      });
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setAuditorBusy(false);
    }
  };

  const handleAddEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setEmpError(null);
    setStatusMsg(null);
    const parsedSalary = parseUsdc(empSalary);
    if (!isAddress(empAddress.trim())) {
      setEmpError("Enter a valid EVM wallet address.");
      return;
    }
    if (!parsedSalary || parsedSalary <= 0n) {
      setEmpError("Enter a valid positive monthly base salary (up to 6 decimals).");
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
      setEmpError(null);
      setAddModalOpen(false);
      setStatusMsg("Added employee with sealed ciphertext handle (Interactive Preview).");
      return;
    }

    if (!selectedOrgId || !address) {
      setEmpError("Create or select an organization first.");
      return;
    }
    if (wrongNetwork) {
      setEmpError("Switch your wallet to BSC Testnet (Chain ID 97) first.");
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
      setEmpError(null);
      setAddModalOpen(false);
      setStatusMsg("Employee salary saved on-chain as euint64 ciphertext.");
    } catch (err) {
      setEmpError(friendlyError(err));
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
            handle: res.periodHandle,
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
    if (wrongNetwork) {
      setError("Switch your wallet to BSC Testnet (Chain ID 97) first.");
      return;
    }
    const targets = liveRows.filter((r) => r.active);
    if (targets.length === 0) {
      setError("Add at least one active employee first.");
      return;
    }
    const label = periodLabel.trim() || "January 2027";
    if (new TextEncoder().encode(label).length > 64) {
      setError("Period label must be 64 bytes or fewer.");
      return;
    }

    const parsedBatch: { bonus: bigint; deduction: bigint }[] = [];
    for (const t of targets) {
      const adj = liveAdjustments[t.wallet];
      const bonusStr = adj?.bonus.trim() || "0";
      const dedStr = adj?.deduction.trim() || "0";
      const bonus = parseUsdc(bonusStr);
      const deduction = parseUsdc(dedStr);
      if (bonus === null || deduction === null) {
        setError(`Invalid bonus or deduction for ${shortHex(t.wallet, 6, 4)}.`);
        return;
      }
      parsedBatch.push({ bonus, deduction });
    }

    setPayrollBusy(true);
    try {
      setStatusMsg("Encrypting batch bonuses & deductions locally…");
      const values = parsedBatch.flatMap(({ bonus, deduction }) => [
        { value: bonus, type: "euint64" as const },
        { value: deduction, type: "euint64" as const },
      ]);
      const encrypted = await encrypt.mutateAsync({
        values,
        contractAddress: PAYROLL_ADDR,
        userAddress: address,
      });
      setStatusMsg("Confirm runPayroll batch transaction in wallet…");
      const txHash = await writeContractAsync({
        address: PAYROLL_ADDR,
        abi: slipSealPayrollAbi,
        functionName: "runPayroll",
        args: [
          selectedOrgId,
          label,
          targets.map((t) => t.wallet),
          targets.map((_, i) => encrypted.encryptedValues[i * 2]),
          targets.map((_, i) => encrypted.encryptedValues[i * 2 + 1]),
          encrypted.inputProof,
        ],
      });
      if (publicClient) await publicClient.waitForTransactionReceipt({ hash: txHash });
      await Promise.all([refetchOrg(), refetchOrgIds(), refetchEmpDetails(), refetchUsdc()]);
      setLiveAdjustments({});
      setStatusMsg(`Batch payroll confirmed for ${targets.length} recipient(s).`);
      recordProof({
        action: `Run Batch Payroll (${label})`,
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
    if (wrongNetwork) {
      setError("Switch your wallet to BSC Testnet (Chain ID 97) first.");
      return;
    }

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
  const totalCount = isLive ? liveRows.length : demo.employees.length;

  const latestPeriod = demo.periods[0];
  const currentAuditor = isLive ? orgData?.[1] : demo.auditorAddress;

  const handleCopyWallet = (wallet: string) => {
    void navigator.clipboard.writeText(wallet);
    setCopiedWallet(wallet);
    window.setTimeout(() => setCopiedWallet(null), 1400);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-mono text-xs font-semibold text-ink-muted">/employer</p>
          <h1 className="mt-0.5 text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            Treasury &amp; Batch Payroll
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

      {!isLive && (
        <div className="card-crisp flex flex-wrap items-center justify-between gap-3 rounded-xl px-5 py-3 text-sm">
          <p className="text-ink-secondary">
            <span className="font-bold text-amber-700">Preview Workspace</span> — adjust bonuses
            inline, toggle team members, or run batch payroll locally.{" "}
            {IS_PAYROLL_DEPLOYED ? (
              "Connect a wallet on BSC Testnet (97) to interact with live contracts."
            ) : (
              <>
                Set{" "}
                <code className="font-mono text-[13px] font-semibold text-ink">
                  NEXT_PUBLIC_SLIPSEAL_PAYROLL_ADDRESS
                </code>{" "}
                for live BSC Testnet contracts.
              </>
            )}
          </p>
          <span className="font-mono text-xs font-medium text-ink-muted">Session memory only</span>
        </div>
      )}

      {isLive && !selectedOrgId && (
        <section className="card-crisp rounded-xl p-6">
          <div className="flex items-start gap-3">
            <span className="unsealed-badge inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg">
              <TeamLedgerIcon className="h-5 w-5" accentColor="#A7F3D0" />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="text-lg font-bold text-ink">Register Your Organization</h2>
              <p className="mt-1 text-sm text-ink-secondary">
                No organizations found for this wallet on BSC Testnet yet. Register one on{" "}
                <code className="font-mono text-[13px] font-semibold text-ink">
                  SlipSealPayroll
                </code>{" "}
                to fund the encrypted vault and add employees.
              </p>
              <form onSubmit={handleCreateOrg} className="mt-4 grid gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  value={newOrgName}
                  onChange={(e) => setNewOrgName(e.target.value)}
                  placeholder="Organization name (e.g. SlipSeal Labs)"
                  required
                  className="h-10 rounded-lg border-[1.5px] border-line-strong bg-elevated px-3.5 text-sm text-ink outline-none focus:border-emerald-accent"
                />
                <input
                  type="text"
                  value={newOrgAuditor}
                  onChange={(e) => setNewOrgAuditor(e.target.value)}
                  placeholder="Auditor 0x… (optional)"
                  className="h-10 rounded-lg border-[1.5px] border-line-strong bg-elevated px-3.5 font-mono text-sm text-ink outline-none focus:border-emerald-accent"
                />
                <Button type="submit" disabled={orgBusy || wrongNetwork}>
                  {orgBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>Register Organization</span>
                </Button>
              </form>
            </div>
          </div>
        </section>
      )}

      {error && (
        <div className="danger-badge rounded-xl px-4 py-3 text-sm font-semibold">{error}</div>
      )}
      {statusMsg && (
        <div className="pending-badge rounded-xl px-4 py-3 text-sm font-semibold">
          {statusMsg}
        </div>
      )}

      {/* Top 3 Metric Cards */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="card-crisp flex flex-col justify-between rounded-xl p-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold text-ink-secondary">Vault Balance</p>
              <span className="unsealed-badge flex h-9 w-9 items-center justify-center rounded-lg">
                <CipherSplitIcon className="h-5 w-5" accentColor="#A7F3D0" />
              </span>
            </div>
            <div className="mt-3">
              {isLive ? (
                <SealedValue
                  handle={orgData?.[6] as string | undefined}
                  contractAddress={PAYROLL_ADDR}
                  size="md"
                />
              ) : (
                <SealedValue
                  handle={demo.vaultBalanceHandle}
                  demoValue={demo.vaultBalance}
                  defaultUnsealed={true}
                  size="md"
                />
              )}
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line-strong pt-3.5">
            <Button variant="outline" size="sm" onClick={() => setShieldOpen(true)}>
              <Shield className="h-4 w-4 text-emerald-accent" />
              <span>Shield USDCMock</span>
            </Button>
            {isLive && (
              <Button
                variant="default"
                size="sm"
                onClick={() => setVaultModalOpen(true)}
                disabled={!selectedOrgId || wrongNetwork}
              >
                <ArrowLeftRight className="h-4 w-4" />
                <span>Deposit / Withdraw</span>
              </Button>
            )}
          </div>
        </div>

        <div className="card-crisp flex flex-col justify-between rounded-xl p-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold text-ink-secondary">Active Team Members</p>
              <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-line-strong bg-elevated text-ink">
                <TeamLedgerIcon className="h-5 w-5" accentColor="#059669" />
              </span>
            </div>
            <div className="mt-3 flex items-baseline gap-2.5">
              <p className="font-mono text-3xl font-bold tabular-nums text-ink sm:text-4xl">
                {activeCount}
              </p>
              <span className="font-mono text-sm font-medium text-ink-muted">
                / {totalCount} registered
              </span>
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-line-strong pt-3.5 text-xs font-medium text-ink-muted">
            <span>All active wallets verified</span>
            <span className="rounded-md border border-line-strong bg-elevated px-2.5 py-1 font-mono text-xs font-semibold text-ink">
              Max 20/batch
            </span>
          </div>
        </div>

        <div className="card-crisp flex flex-col justify-between rounded-xl p-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold text-ink-secondary">Last Payroll Period</p>
              <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-line-strong bg-elevated text-ink">
                <PeriodSealIcon className="h-5 w-5" accentColor="#059669" />
              </span>
            </div>
            <div className="mt-3">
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
          <div className="mt-4 flex items-center justify-between border-t border-line-strong pt-3.5 text-xs font-medium text-ink-muted">
            <span className="font-mono font-semibold text-ink">
              {isLive ? lastPeriodData?.[1] ?? "No periods yet" : latestPeriod?.label}
            </span>
            <span>
              {isLive
                ? lastPeriodData?.[2] !== undefined
                  ? `${lastPeriodData[2].toString()} paid`
                  : "—"
                : `${latestPeriod?.recipientCount ?? 0} recipients`}
            </span>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-strong pb-px">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("team")}
            className={cn(
              "cursor-pointer border-b-2 px-4 py-2.5 text-sm font-bold transition-colors",
              activeTab === "team"
                ? "border-ink text-ink"
                : "border-transparent text-ink-muted hover:text-ink",
            )}
          >
            Team &amp; Payroll Batch
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("auditor")}
            className={cn(
              "cursor-pointer border-b-2 px-4 py-2.5 text-sm font-bold transition-colors",
              activeTab === "auditor"
                ? "border-ink text-ink"
                : "border-transparent text-ink-muted hover:text-ink",
            )}
          >
            Auditor &amp; ACL
          </button>
        </div>

        {isLive && adminOrgIds && adminOrgIds.length > 0 && (
          <div className="mb-1.5 flex items-center gap-2">
            <select
              value={selectedOrgId?.toString() ?? ""}
              onChange={(e) => setSelectedOrgId(BigInt(e.target.value))}
              className="h-9 rounded-lg border-[1.5px] border-line-strong bg-surface px-3 text-sm font-medium text-ink"
            >
              {adminOrgIds.map((id) => (
                <option key={id.toString()} value={id.toString()}>
                  Org #{id.toString()}
                </option>
              ))}
            </select>
            <Button variant="outline" size="sm" onClick={() => setCreateOrgOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              <span>New Org</span>
            </Button>
          </div>
        )}
      </div>

      {activeTab === "team" ? (
        <section className="card-crisp rounded-xl p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-ink">Team &amp; Payroll Batch</h2>
              <p className="mt-0.5 text-sm text-ink-secondary">
                {activeCount} active members · Encrypted locally before on-chain dispatch
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <input
                type="text"
                value={periodLabel}
                onChange={(e) => setPeriodLabel(e.target.value)}
                placeholder="Period label"
                className="h-11 w-40 rounded-lg border-[1.5px] border-line-strong bg-elevated px-3.5 text-sm font-medium text-ink outline-none focus:border-emerald-accent"
              />
              <Button
                variant="outline"
                size="lg"
                onClick={() => {
                  setEmpError(null);
                  setAddModalOpen(true);
                }}
              >
                <Plus className="h-4 w-4" />
                <span>Add Employee</span>
              </Button>
              <ShimmerButton
                type="button"
                shimmerColor="#10B981"
                background="#09090B"
                onClick={handleRunBatchPayroll}
                disabled={payrollBusy || (isLive && wrongNetwork)}
              >
                {payrollBusy ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Zap className="h-4 w-4 text-emerald-beam" />
                )}
                <span>{payrollBusy ? "Running…" : "Run Batch Payroll"}</span>
              </ShimmerButton>
            </div>
          </div>

          <div className="mt-5 overflow-x-auto rounded-lg border border-line-strong">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted-surface">
                <tr className="border-b border-line-strong text-xs font-bold uppercase tracking-wider text-ink-muted">
                  <th className="px-4 py-3.5">Member</th>
                  <th className="px-4 py-3.5">Wallet Address</th>
                  <th className="px-4 py-3.5">Base Salary</th>
                  <th className="px-4 py-3.5">Bonus / Adjustment</th>
                  <th className="px-4 py-3.5 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {isLive ? (
                  liveRows.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-10 text-center text-sm text-ink-muted">
                        No employees yet. Click &ldquo;+ Add Employee&rdquo; to encrypt a salary.
                      </td>
                    </tr>
                  ) : (
                    liveRows.map((row) => {
                      const adj = liveAdjustments[row.wallet] ?? { bonus: "", deduction: "" };
                      const rowToggling = togglingWallet === row.wallet;
                      return (
                        <tr key={row.wallet} className="hover:bg-elevated">
                          <td className="px-4 py-4 text-sm font-semibold text-ink">Member</td>
                          <td className="px-4 py-4 font-mono text-[13px] font-medium text-ink-secondary">
                            <button
                              type="button"
                              onClick={() => handleCopyWallet(row.wallet)}
                              className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-transparent px-2 py-1 hover:border-line-strong hover:bg-surface hover:text-ink"
                              title="Copy wallet address"
                            >
                              <span>{shortHex(row.wallet, 6, 4)}</span>
                              {copiedWallet === row.wallet ? (
                                <Check className="h-3.5 w-3.5 text-emerald-accent" />
                              ) : (
                                <Copy className="h-3.5 w-3.5 text-ink-muted" />
                              )}
                            </button>
                          </td>
                          <td className="px-4 py-4">
                            <SealedValue
                              handle={row.salaryHandle}
                              contractAddress={PAYROLL_ADDR}
                              size="sm"
                              inline
                            />
                          </td>
                          <td className="px-4 py-4">
                            <div className="flex items-center gap-2">
                              <input
                                type="text"
                                inputMode="decimal"
                                value={adj.bonus}
                                disabled={!row.active || payrollBusy}
                                onChange={(e) =>
                                  setLiveAdjustments((prev) => ({
                                    ...prev,
                                    [row.wallet]: { ...adj, bonus: e.target.value },
                                  }))
                                }
                                placeholder="+Bonus"
                                aria-label={`Bonus for ${shortHex(row.wallet, 6, 4)}`}
                                className="h-9 w-24 rounded-md border-[1.5px] border-line-strong bg-elevated px-2.5 font-mono text-sm tabular-nums text-ink outline-none focus:border-emerald-accent disabled:opacity-50"
                              />
                              <input
                                type="text"
                                inputMode="decimal"
                                value={adj.deduction}
                                disabled={!row.active || payrollBusy}
                                onChange={(e) =>
                                  setLiveAdjustments((prev) => ({
                                    ...prev,
                                    [row.wallet]: { ...adj, deduction: e.target.value },
                                  }))
                                }
                                placeholder="-Deduct"
                                aria-label={`Deduction for ${shortHex(row.wallet, 6, 4)}`}
                                className="h-9 w-24 rounded-md border-[1.5px] border-line-strong bg-elevated px-2.5 font-mono text-sm tabular-nums text-ink outline-none focus:border-emerald-accent disabled:opacity-50"
                              />
                            </div>
                          </td>
                          <td className="px-4 py-4 text-right">
                            <button
                              type="button"
                              disabled={rowToggling || wrongNetwork}
                              onClick={() => handleToggleEmployeeActive(row.wallet, row.active)}
                              className={cn(
                                "inline-flex cursor-pointer items-center gap-2 rounded-md px-3 py-1.5 text-[13px] font-semibold transition-opacity hover:opacity-90 disabled:opacity-60",
                                row.active ? "unsealed-badge" : "sealed-badge",
                              )}
                            >
                              {rowToggling ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <span
                                  className={cn(
                                    "h-2 w-2 rounded-xs",
                                    row.active ? "bg-white" : "bg-ink-secondary",
                                  )}
                                />
                              )}
                              <span>{row.active ? "Active" : "Inactive"}</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )
                ) : (
                  demo.employees.map((emp) => {
                    const revealed = Boolean(demoRevealedIds[emp.id]);
                    const busy = demoDecryptingId === emp.id;

                    return (
                      <tr key={emp.id} className="transition-colors hover:bg-elevated">
                        <td className="px-4 py-4">
                          <div className="flex items-center gap-3">
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line-strong bg-muted-surface font-mono text-xs font-bold text-ink">
                              {emp.initials}
                            </span>
                            <div>
                              <p className="text-sm font-semibold text-ink">{emp.name}</p>
                              <p className="text-xs font-medium text-ink-muted">{emp.department}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-4 font-mono text-[13px] font-medium text-ink-secondary">
                          <button
                            type="button"
                            onClick={() => handleCopyWallet(emp.wallet)}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-transparent px-2 py-1 hover:border-line-strong hover:bg-surface hover:text-ink"
                            title="Copy wallet address"
                          >
                            <span>{shortHex(emp.wallet, 6, 4)}</span>
                            {copiedWallet === emp.wallet ? (
                              <Check className="h-3.5 w-3.5 text-emerald-accent" />
                            ) : (
                              <Copy className="h-3.5 w-3.5 text-ink-muted" />
                            )}
                          </button>
                        </td>
                        <td className="px-4 py-4">
                          <div className="inline-flex flex-wrap items-center gap-2.5">
                            {busy ? (
                              <span className="pending-badge inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold">
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                <span>Decrypting…</span>
                              </span>
                            ) : revealed ? (
                              <>
                                <span className="font-mono text-base font-bold tabular-nums text-emerald-accent">
                                  ${formatUsdc(emp.salaryAmount)}
                                </span>
                                <span className="unsealed-badge inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold">
                                  <LockOpen className="h-3.5 w-3.5" />
                                  <span>Decrypted Locally</span>
                                </span>
                                <PrivacySwitchPill
                                  isUnsealed={true}
                                  onToggle={() => toggleDemoRow(emp.id)}
                                />
                              </>
                            ) : (
                              <>
                                <span className="font-mono text-base font-bold tracking-widest text-ink-secondary">
                                  ••••••
                                </span>
                                <span className="sealed-badge inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold">
                                  <Lock className="h-3.5 w-3.5" />
                                  <span>Sealed</span>
                                </span>
                                <PrivacySwitchPill
                                  isUnsealed={false}
                                  onToggle={() => toggleDemoRow(emp.id)}
                                />
                              </>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-4 font-mono text-sm tabular-nums">
                          {revealed ? (
                            <div className="inline-flex items-center gap-1.5">
                              <span className="font-semibold text-ink-muted">+$</span>
                              <input
                                type="number"
                                min={0}
                                step={50}
                                value={Number(emp.bonusAmount) / 1_000_000}
                                onChange={(e) => {
                                  const val = Number(e.target.value);
                                  const next =
                                    Number.isFinite(val) && val >= 0
                                      ? BigInt(Math.round(val * 1_000_000))
                                      : 0n;
                                  demo.setBonusAdjustment(emp.id, next);
                                }}
                                aria-label={`Bonus for ${emp.name}`}
                                className="h-9 w-24 rounded-md border-[1.5px] border-line-strong bg-elevated px-2.5 font-mono text-sm font-medium tabular-nums text-ink outline-none focus:border-emerald-accent"
                              />
                            </div>
                          ) : (
                            <span className="tracking-widest text-ink-muted">••••••</span>
                          )}
                        </td>
                        <td className="px-4 py-4 text-right">
                          <button
                            type="button"
                            onClick={() => demo.toggleEmployee(emp.id)}
                            className={cn(
                              "inline-flex cursor-pointer items-center gap-2 rounded-md px-3 py-1.5 text-[13px] font-semibold transition-opacity hover:opacity-90",
                              emp.active ? "unsealed-badge" : "sealed-badge",
                            )}
                          >
                            <span
                              className={cn(
                                "h-2 w-2 rounded-xs",
                                emp.active ? "bg-white" : "bg-ink-secondary",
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
          <section className="card-crisp rounded-xl p-6">
            <div className="flex items-center gap-2.5">
              <DiamondKeyholeIcon className="h-5 w-5 text-ink" accentColor="#059669" />
              <h2 className="text-lg font-bold text-ink">Assigned Auditor</h2>
            </div>
            <p className="mt-1 text-sm text-ink-secondary">
              Active auditor receives ACL rights for future period aggregate totals only. Individual
              salaries stay permanently sealed from auditors.
            </p>
            <div className="mt-4 rounded-lg border border-line-strong bg-elevated p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                Current Auditor
              </p>
              <p className="mt-1 font-mono text-sm font-semibold text-ink">
                {currentAuditor ? shortHex(currentAuditor, 12, 10) : "Not assigned"}
              </p>
            </div>
            <form onSubmit={handleUpdateAuditor} className="mt-4 space-y-3">
              <input
                type="text"
                value={newAuditor}
                onChange={(e) => setNewAuditor(e.target.value)}
                placeholder="New auditor wallet 0x…"
                className="h-10 w-full rounded-lg border-[1.5px] border-line-strong bg-elevated px-3.5 font-mono text-sm text-ink outline-none focus:border-emerald-accent"
              />
              <Button type="submit" disabled={auditorBusy} className="w-full">
                Update Auditor
              </Button>
            </form>
          </section>

          <section className="card-crisp rounded-xl p-6">
            <h2 className="text-lg font-bold text-ink">Explicit Historical Grant</h2>
            <p className="mt-1 text-sm leading-relaxed text-ink-secondary">
              When rotating auditors, the new auditor cannot read previous period totals or
              all-time cumulative outflow until explicitly granted below.
            </p>
            <div className="mt-5 flex gap-3">
              <input
                type="number"
                min={1}
                value={grantPeriodId}
                onChange={(e) => setGrantPeriodId(e.target.value)}
                className="h-10 w-28 rounded-lg border-[1.5px] border-line-strong bg-elevated px-3.5 font-mono text-sm font-semibold tabular-nums text-ink outline-none focus:border-emerald-accent"
              />
              <Button
                variant="outline"
                disabled={auditorBusy || (isLive && wrongNetwork)}
                onClick={handleGrantPeriodAccess}
                className="flex-1"
              >
                {auditorBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Grant Period Total</span>
              </Button>
            </div>
            <p className="mt-3 text-sm text-ink-muted">
              Auditable periods:{" "}
              <span className="font-mono font-semibold text-ink">
                {isLive ? periodCount.toString() : demo.periods.length}
              </span>
            </p>
          </section>
        </div>
      )}

      {/* + Add Employee Modal */}
      <AnimatePresence>
        {addModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => {
              if (!empBusy) setAddModalOpen(false);
            }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
          >
            <motion.div
              layout
              role="dialog"
              aria-modal="true"
              aria-labelledby="add-employee-title"
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 6 }}
              transition={{ type: "spring", stiffness: 360, damping: 32 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-6 shadow-xl"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 id="add-employee-title" className="text-lg font-bold text-neutral-950">
                    Add Employee
                  </h2>
                  <p className="mt-0.5 text-sm text-neutral-600">
                    Salary is encrypted client-side as euint64 before sending on-chain.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setAddModalOpen(false)}
                  aria-label="Close modal"
                  className="cursor-pointer rounded-lg p-1.5 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-950"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleAddEmployee} className="mt-5 space-y-3.5">
                <div>
                  <label
                    htmlFor="emp-display-name"
                    className="text-sm font-semibold text-neutral-700"
                  >
                    Display name
                  </label>
                  <input
                    id="emp-display-name"
                    type="text"
                    value={empName}
                    onChange={(e) => setEmpName(e.target.value)}
                    placeholder="Alex Rivera"
                    className="mt-1 h-10 w-full rounded-lg border-[1.5px] border-neutral-300 bg-neutral-50 px-3.5 text-sm text-neutral-950 outline-none placeholder:text-neutral-400 focus:border-emerald-accent focus:bg-white"
                  />
                </div>
                <div>
                  <label
                    htmlFor="emp-department"
                    className="text-sm font-semibold text-neutral-700"
                  >
                    Department
                  </label>
                  <input
                    id="emp-department"
                    type="text"
                    value={empDept}
                    onChange={(e) => setEmpDept(e.target.value)}
                    placeholder="Core Protocol"
                    className="mt-1 h-10 w-full rounded-lg border-[1.5px] border-neutral-300 bg-neutral-50 px-3.5 text-sm text-neutral-950 outline-none placeholder:text-neutral-400 focus:border-emerald-accent focus:bg-white"
                  />
                </div>
                <div>
                  <label
                    htmlFor="emp-wallet-address"
                    className="text-sm font-semibold text-neutral-700"
                  >
                    Wallet address
                  </label>
                  <input
                    id="emp-wallet-address"
                    type="text"
                    value={empAddress}
                    onChange={(e) => {
                      setEmpError(null);
                      setEmpAddress(e.target.value);
                    }}
                    placeholder="0x…"
                    required
                    className="mt-1 h-10 w-full rounded-lg border-[1.5px] border-neutral-300 bg-neutral-50 px-3.5 font-mono text-sm text-neutral-950 outline-none placeholder:text-neutral-400 focus:border-emerald-accent focus:bg-white"
                  />
                </div>
                <div>
                  <label
                    htmlFor="emp-base-salary"
                    className="text-sm font-semibold text-neutral-700"
                  >
                    Monthly base salary (cUSDC)
                  </label>
                  <input
                    id="emp-base-salary"
                    type="text"
                    inputMode="decimal"
                    value={empSalary}
                    onChange={(e) => {
                      setEmpError(null);
                      setEmpSalary(e.target.value);
                    }}
                    placeholder="4500"
                    required
                    className="mt-1 h-10 w-full rounded-lg border-[1.5px] border-neutral-300 bg-neutral-50 px-3.5 font-mono text-sm font-medium tabular-nums text-neutral-950 outline-none placeholder:text-neutral-400 focus:border-emerald-accent focus:bg-white"
                  />
                </div>

                {empError && (
                  <p role="alert" className="danger-badge rounded-lg px-3.5 py-2.5 text-sm font-medium">
                    {empError}
                  </p>
                )}

                <div className="flex items-center justify-end gap-2.5 pt-2">
                  <Button
                    variant="outline"
                    onClick={() => setAddModalOpen(false)}
                    disabled={empBusy}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={empBusy}>
                    {empBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                    <span>Encrypt &amp; Save</span>
                  </Button>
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

      {isLive && (
        <VaultTransferModal
          open={vaultModalOpen}
          onClose={() => setVaultModalOpen(false)}
          orgId={selectedOrgId}
          payrollAddress={PAYROLL_ADDR}
          onSuccess={() => {
            refetchOrg();
            refetchUsdc();
          }}
        />
      )}

      <AnimatePresence>
        {createOrgOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => {
              if (!orgBusy) setCreateOrgOpen(false);
            }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
          >
            <motion.div
              layout
              role="dialog"
              aria-modal="true"
              aria-labelledby="new-org-title"
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 6 }}
              transition={{ type: "spring", stiffness: 360, damping: 32 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-6 shadow-xl"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 id="new-org-title" className="text-lg font-bold text-neutral-950">
                    New Organization
                  </h2>
                  <p className="mt-0.5 text-sm text-neutral-600">
                    Creates an isolated encrypted vault on BSC Testnet.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setCreateOrgOpen(false)}
                  aria-label="Close modal"
                  className="rounded-lg p-1.5 text-ink-muted hover:bg-muted-surface hover:text-ink"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <form onSubmit={handleCreateOrg} className="mt-5 space-y-3.5">
                <div>
                  <label className="text-sm font-semibold text-ink-secondary">
                    Organization name
                  </label>
                  <input
                    type="text"
                    value={newOrgName}
                    onChange={(e) => setNewOrgName(e.target.value)}
                    placeholder="SlipSeal Labs"
                    required
                    className="mt-1 h-10 w-full rounded-lg border-[1.5px] border-line-strong bg-elevated px-3.5 text-sm text-ink outline-none focus:border-emerald-accent"
                  />
                </div>
                <div>
                  <label className="text-sm font-semibold text-ink-secondary">
                    Auditor address (optional)
                  </label>
                  <input
                    type="text"
                    value={newOrgAuditor}
                    onChange={(e) => setNewOrgAuditor(e.target.value)}
                    placeholder="0x…"
                    className="mt-1 h-10 w-full rounded-lg border-[1.5px] border-line-strong bg-elevated px-3.5 font-mono text-sm text-ink outline-none focus:border-emerald-accent"
                  />
                </div>
                <div className="flex items-center justify-end gap-2.5 pt-2">
                  <Button variant="outline" onClick={() => setCreateOrgOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={orgBusy || wrongNetwork}>
                    {orgBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                    <span>Register</span>
                  </Button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
