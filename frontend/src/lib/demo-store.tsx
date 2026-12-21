"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";

export interface DemoEmployee {
  id: string;
  name: string;
  initials: string;
  department: string;
  wallet: `0x${string}`;
  salaryHandle: `0x${string}`;
  salaryAmount: bigint; // 6 decimals
  bonusAmount: bigint;
  deductionAmount: bigint;
  active: boolean;
  defaultUnsealed?: boolean;
}

export interface DemoPayslip {
  id: string;
  periodLabel: string;
  date: string;
  organization: string;
  grossAmount: bigint;
  bonusAmount: bigint;
  deductionAmount: bigint;
  netAmount: bigint;
  handle: `0x${string}`;
  txHash: `0x${string}`;
}

export interface DemoAuditPeriod {
  id: number;
  label: string;
  date: string;
  recipientCount: number;
  totalAmount: bigint;
  totalHandle: `0x${string}`;
  txHash: `0x${string}`;
}

const INITIAL_EMPLOYEES: DemoEmployee[] = [
  {
    id: "emp-1",
    name: "Elena Vance",
    initials: "EV",
    department: "Core Protocol",
    wallet: "0x8a4D92eF31c4B70A52dC19e882b1E04C6f5A3f19",
    salaryHandle: "0x9f3a81e2c04b7d6512ae40f9c88b31d704a912b5e63f08c41d2e9a7b34c21b01",
    salaryAmount: 4_500_000_000n,
    bonusAmount: 250_000_000n,
    deductionAmount: 0n,
    active: true,
    defaultUnsealed: true,
  },
  {
    id: "emp-2",
    name: "Marcus Chen",
    initials: "MC",
    department: "Smart Contracts",
    wallet: "0x3c9A14fB77d2E91C08aF42d139c5B67E2a8D7b02",
    salaryHandle: "0x3c9d42a7b1f0e84623c95b1d07a4e68f21b3c5d790e24a6c8f1b3d5e7a9c7b02",
    salaryAmount: 5_400_000_000n,
    bonusAmount: 300_000_000n,
    deductionAmount: 100_000_000n,
    active: true,
  },
  {
    id: "emp-3",
    name: "Sofia Alvarez",
    initials: "SA",
    department: "Product Design",
    wallet: "0x9f1B63cD48a0F25E71bC84a902d7E31F5c6A4d88",
    salaryHandle: "0x9f1e28c4b7a3d60519f2e84c7b1a3d506e9f2a4c8b1d3e5f7a9c0b2d4e6f4d88",
    salaryAmount: 6_200_000_000n,
    bonusAmount: 0n,
    deductionAmount: 0n,
    active: true,
    defaultUnsealed: true,
  },
  {
    id: "emp-4",
    name: "David Kim",
    initials: "DK",
    department: "Security Research",
    wallet: "0x2e7C59aE14b8D30F62cA91b504e3D78C1f2B6a51",
    salaryHandle: "0x2e7a91b4c8d0f35627e1a9b4c8d2f0356a7b9c1d3e5f7a9b0c2d4e6f8a1b6a51",
    salaryAmount: 4_800_000_000n,
    bonusAmount: 400_000_000n,
    deductionAmount: 150_000_000n,
    active: true,
  },
  {
    id: "emp-5",
    name: "Hannah Brooks",
    initials: "HB",
    department: "Operations",
    wallet: "0x5b0E82dA93c7F14B50dE26a817c9F42D8b3E1c94",
    salaryHandle: "0x5b0c73d8e2f1a46950b3c7d8e2f1a4695b0c7d8e2f1a4695b0c7d8e2f1a41c94",
    salaryAmount: 5_100_000_000n,
    bonusAmount: 500_000_000n,
    deductionAmount: 0n,
    active: true,
    defaultUnsealed: true,
  },
];

const INITIAL_PAYSLIPS: DemoPayslip[] = [
  {
    id: "ps-1",
    periodLabel: "December 2026",
    date: "Dec 15, 2026",
    organization: "SlipSeal Labs",
    grossAmount: 4_500_000_000n,
    bonusAmount: 250_000_000n,
    deductionAmount: 250_000_000n,
    netAmount: 4_500_000_000n,
    handle: "0x4a9d81c2e7f03b6512a94c8e0f1d3b5a7c9e2f4b6d8a0c2e4f6a8b0c2d4ef28c",
    txHash: "0x4a9d81c2e7f03b6512a94c8e0f1d3b5a7c9e2f4b6d8a0c2e4f6a8b0c2d4ef28c",
  },
  {
    id: "ps-2",
    periodLabel: "November 2026",
    date: "Nov 15, 2026",
    organization: "SlipSeal Labs",
    grossAmount: 4_500_000_000n,
    bonusAmount: 0n,
    deductionAmount: 0n,
    netAmount: 4_500_000_000n,
    handle: "0x7c219a4f8b03e6d152a74c9b8f0d3e6a1c5b7d9f2e4a6c8b0d2f4e6a8c0b3a11",
    txHash: "0x7c219a4f8b03e6d152a74c9b8f0d3e6a1c5b7d9f2e4a6c8b0d2f4e6a8c0b3a11",
  },
  {
    id: "ps-3",
    periodLabel: "October 2026",
    date: "Oct 15, 2026",
    organization: "SlipSeal Labs",
    grossAmount: 4_200_000_000n,
    bonusAmount: 300_000_000n,
    deductionAmount: 0n,
    netAmount: 4_500_000_000n,
    handle: "0x2b84e1c9d7a3f50618e2b4c9d7a3f50618e2b4c9d7a3f50618e2b4c9d7a39e44",
    txHash: "0x2b84e1c9d7a3f50618e2b4c9d7a3f50618e2b4c9d7a3f50618e2b4c9d7a39e44",
  },
  {
    id: "ps-4",
    periodLabel: "September 2026",
    date: "Sep 15, 2026",
    organization: "SlipSeal Labs",
    grossAmount: 4_200_000_000n,
    bonusAmount: 0n,
    deductionAmount: 100_000_000n,
    netAmount: 4_100_000_000n,
    handle: "0x8e53b2d1c9a4f70826b3e5d1c9a4f70826b3e5d1c9a4f70826b3e5d1c9a4c712",
    txHash: "0x8e53b2d1c9a4f70826b3e5d1c9a4f70826b3e5d1c9a4f70826b3e5d1c9a4c712",
  },
];

const INITIAL_PERIODS: DemoAuditPeriod[] = [
  {
    id: 4,
    label: "December 2026",
    date: "Dec 15, 2026",
    recipientCount: 5,
    totalAmount: 27_200_000_000n,
    totalHandle: "0x6d12fa94c8e0b37519d2a4f6c8e0b37519d2a4f6c8e0b37519d2a4f6c8e0a81c",
    txHash: "0x6d12fa94c8e0b37519d2a4f6c8e0b37519d2a4f6c8e0b37519d2a4f6c8e0a81c",
  },
  {
    id: 3,
    label: "November 2026",
    date: "Nov 15, 2026",
    recipientCount: 5,
    totalAmount: 26_000_000_000n,
    totalHandle: "0x1a78ce32b5d9f40628c1a7e3b5d9f40628c1a7e3b5d9f40628c1a7e3b5d9e203",
    txHash: "0x1a78ce32b5d9f40628c1a7e3b5d9f40628c1a7e3b5d9f40628c1a7e3b5d9e203",
  },
  {
    id: 2,
    label: "October 2026",
    date: "Oct 15, 2026",
    recipientCount: 4,
    totalAmount: 21_400_000_000n,
    totalHandle: "0x5f40ab19d2c7e83564f0a1b9d2c7e83564f0a1b9d2c7e83564f0a1b9d2c7b905",
    txHash: "0x5f40ab19d2c7e83564f0a1b9d2c7e83564f0a1b9d2c7e83564f0a1b9d2c7b905",
  },
];

interface DemoStoreValue {
  vaultBalance: bigint;
  vaultBalanceHandle: `0x${string}`;
  employeeBalance: bigint;
  publicUsdcBalance: bigint;
  auditorAddress: `0x${string}`;
  employees: DemoEmployee[];
  payslips: DemoPayslip[];
  periods: DemoAuditPeriod[];
  unshieldedHistoryCount: number;
  addEmployee: (input: { name: string; department: string; wallet: `0x${string}`; salaryAmount: bigint }) => void;
  toggleEmployee: (id: string) => void;
  setBonusAdjustment: (id: string, bonus: bigint) => void;
  shieldTokens: (amount: bigint) => void;
  unshieldTokens: (amount: bigint) => void;
  runDemoPayroll: (periodLabel: string) => { totalPaid: bigint; recipients: number; txHash: `0x${string}`; periodHandle: `0x${string}` };
  setAuditorAddress: (addr: `0x${string}`) => void;
}

const DemoStoreContext = createContext<DemoStoreValue | null>(null);

const INITIAL_VAULT_HANDLE: `0x${string}` =
  "0x3a81c4f9e20b6d5714c9a2e8b0f3d6c5a7e19b4d2f6a8c0e3d5b7a9c1e4f2d8a";

function fakeHash(seed: string): `0x${string}` {
  let out = "";
  for (let round = 0; round < 8; round++) {
    let h = (2166136261 + round * 2654435761) >>> 0;
    const keyed = `${seed}:${round}`;
    for (let i = 0; i < keyed.length; i++) {
      h ^= keyed.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    out += h.toString(16).padStart(8, "0");
  }
  return `0x${out}` as `0x${string}`;
}

const MONTH_ABBR: Record<string, string> = {
  january: "Jan",
  february: "Feb",
  march: "Mar",
  april: "Apr",
  may: "May",
  june: "Jun",
  july: "Jul",
  august: "Aug",
  september: "Sep",
  october: "Oct",
  november: "Nov",
  december: "Dec",
};

function formatDemoPeriodDate(periodLabel: string): string {
  const match = periodLabel.trim().match(/^([a-zA-Z]+)\s+(\d{4})$/);
  if (match) {
    const abbr = MONTH_ABBR[match[1].toLowerCase()];
    if (abbr) {
      return `Scheduled · ${abbr} ${match[2]}`;
    }
  }
  return "Preview Batch";
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "S") + (parts[1]?.[0] ?? parts[0]?.[1] ?? "S")).toUpperCase();
}

export function DemoStoreProvider({ children }: { children: React.ReactNode }) {
  const [vaultBalance, setVaultBalance] = useState<bigint>(48_250_000_000n);
  const [vaultBalanceHandle, setVaultBalanceHandle] = useState<`0x${string}`>(INITIAL_VAULT_HANDLE);
  const [employeeBalance, setEmployeeBalance] = useState<bigint>(4_500_000_000n);
  const [publicUsdcBalance, setPublicUsdcBalance] = useState<bigint>(12_000_000_000n);
  const [auditorAddress, setAuditorAddress] = useState<`0x${string}`>(
    "0xB4c912dE7F8a03C54e129bA0D6f48e2C31a75E90",
  );
  const [employees, setEmployees] = useState<DemoEmployee[]>(INITIAL_EMPLOYEES);
  const [payslips, setPayslips] = useState<DemoPayslip[]>(INITIAL_PAYSLIPS);
  const [periods, setPeriods] = useState<DemoAuditPeriod[]>(INITIAL_PERIODS);
  const [unshieldedHistoryCount, setUnshieldedHistoryCount] = useState(0);

  const addEmployee = useCallback(
    (input: { name: string; department: string; wallet: `0x${string}`; salaryAmount: bigint }) => {
      const id = `emp-${Date.now()}`;
      setEmployees((prev) => [
        ...prev,
        {
          id,
          name: input.name,
          initials: getInitials(input.name),
          department: input.department || "Engineering",
          wallet: input.wallet,
          salaryHandle: fakeHash(`${input.wallet}-${Date.now()}`),
          salaryAmount: input.salaryAmount,
          bonusAmount: 0n,
          deductionAmount: 0n,
          active: true,
        },
      ]);
    },
    [],
  );

  const toggleEmployee = useCallback((id: string) => {
    setEmployees((prev) => prev.map((e) => (e.id === id ? { ...e, active: !e.active } : e)));
  }, []);

  const setBonusAdjustment = useCallback((id: string, bonus: bigint) => {
    setEmployees((prev) => prev.map((e) => (e.id === id ? { ...e, bonusAmount: bonus } : e)));
  }, []);

  const shieldTokens = useCallback((amount: bigint) => {
    setPublicUsdcBalance((prev) => (prev >= amount ? prev - amount : 0n));
    setVaultBalance((prev) => prev + amount);
    setVaultBalanceHandle(fakeHash(`vault-shield-${Date.now()}-${amount.toString()}`));
  }, []);

  const unshieldTokens = useCallback((amount: bigint) => {
    setEmployeeBalance((prev) => {
      const actual = amount > prev ? prev : amount;
      setPublicUsdcBalance((pub) => pub + actual);
      return prev - actual;
    });
    setUnshieldedHistoryCount((c) => c + 1);
  }, []);

  const runDemoPayroll = useCallback(
    (periodLabel: string) => {
      const active = employees.filter((e) => e.active);
      let total = 0n;
      let remaining = vaultBalance;
      for (const e of active) {
        const net = e.salaryAmount + e.bonusAmount - e.deductionAmount;
        const paid = net <= remaining ? (net > 0n ? net : 0n) : 0n;
        total += paid;
        remaining -= paid;
      }
      const nonce = Date.now();
      const txHash = fakeHash(`payroll-tx-${periodLabel}-${nonce}`);
      const periodHandle = fakeHash(`payroll-period-total-${periodLabel}-${nonce}`);
      const nextVaultHandle = fakeHash(`vault-after-payroll-${periodLabel}-${nonce}-${remaining.toString()}`);
      const displayDate = formatDemoPeriodDate(periodLabel);

      setVaultBalance(remaining);
      setVaultBalanceHandle(nextVaultHandle);
      setPeriods((prev) => [
        {
          id: (prev[0]?.id ?? 0) + 1,
          label: periodLabel,
          date: displayDate,
          recipientCount: active.length,
          totalAmount: total,
          totalHandle: periodHandle,
          txHash,
        },
        ...prev,
      ]);
      const firstEmp = active[0];
      if (firstEmp) {
        const net = firstEmp.salaryAmount + firstEmp.bonusAmount - firstEmp.deductionAmount;
        setPayslips((prev) => [
          {
            id: `ps-${nonce}`,
            periodLabel,
            date: displayDate,
            organization: "SlipSeal Labs",
            grossAmount: firstEmp.salaryAmount + firstEmp.bonusAmount,
            bonusAmount: firstEmp.bonusAmount,
            deductionAmount: firstEmp.deductionAmount,
            netAmount: net > 0n ? net : 0n,
            handle: fakeHash(`payslip-${firstEmp.id}-${periodLabel}-${nonce}`),
            txHash,
          },
          ...prev,
        ]);
      }
      return { totalPaid: total, recipients: active.length, txHash, periodHandle };
    },
    [employees, vaultBalance],
  );

  const value = useMemo(
    () => ({
      vaultBalance,
      vaultBalanceHandle,
      employeeBalance,
      publicUsdcBalance,
      auditorAddress,
      employees,
      payslips,
      periods,
      unshieldedHistoryCount,
      addEmployee,
      toggleEmployee,
      setBonusAdjustment,
      shieldTokens,
      unshieldTokens,
      runDemoPayroll,
      setAuditorAddress,
    }),
    [
      addEmployee,
      auditorAddress,
      employeeBalance,
      employees,
      payslips,
      periods,
      publicUsdcBalance,
      runDemoPayroll,
      setBonusAdjustment,
      shieldTokens,
      toggleEmployee,
      unshieldTokens,
      unshieldedHistoryCount,
      vaultBalance,
      vaultBalanceHandle,
    ],
  );

  return <DemoStoreContext.Provider value={value}>{children}</DemoStoreContext.Provider>;
}

export function useDemoStore() {
  const ctx = useContext(DemoStoreContext);
  if (!ctx) throw new Error("useDemoStore must be used inside DemoStoreProvider");
  return ctx;
}
