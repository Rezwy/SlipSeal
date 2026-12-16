"use client";

import Link from "next/link";
import { useState } from "react";
import {
  useAccount,
  useBalance,
  usePublicClient,
  useReadContract,
  useSwitchChain,
  useWriteContract,
} from "wagmi";
import {
  ArrowDownToLine,
  Building2,
  Droplets,
  ExternalLink,
  FileCheck2,
  Loader2,
  Lock,
  Shield,
  ShieldCheck,
} from "lucide-react";
import {
  ADDRESSES,
  BSC_TESTNET_CHAIN_ID,
  IS_PAYROLL_DEPLOYED,
  TBNB_FAUCET_URL,
  bscScanAddressUrl,
} from "@/lib/contracts";
import { usdcMockAbi } from "@/lib/abis/usdcMock";
import { confidentialUsdcAbi } from "@/lib/abis/confidentialUsdc";
import { formatUsdc, friendlyError } from "@/lib/format";
import { SealedValue } from "@/components/SealedValue";
import { ShieldModal } from "@/components/ShieldModal";
import { UnshieldModal } from "@/components/UnshieldModal";
import { DeploymentNotice } from "@/components/DeploymentNotice";
import { useSessionPrivacy } from "@/lib/session-decrypt";

export default function OverviewPage() {
  const { address, isConnected, chainId } = useAccount();
  const publicClient = usePublicClient();
  const { switchChainAsync } = useSwitchChain();
  const { writeContractAsync } = useWriteContract();
  const { recordProof } = useSessionPrivacy();

  const [shieldOpen, setShieldOpen] = useState(false);
  const [unshieldOpen, setUnshieldOpen] = useState(false);
  const [minting, setMinting] = useState(false);
  const [mintError, setMintError] = useState<string | null>(null);

  const wrongNetwork = isConnected && chainId !== BSC_TESTNET_CHAIN_ID;

  const { data: bnbBalance } = useBalance({
    address,
    chainId: BSC_TESTNET_CHAIN_ID,
    query: { enabled: Boolean(address) },
  });

  const { data: usdcBalance, refetch: refetchUsdc } = useReadContract({
    address: ADDRESSES.usdcMock,
    abi: usdcMockAbi,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    chainId: BSC_TESTNET_CHAIN_ID,
    query: { enabled: Boolean(address) },
  });

  const { data: cusdcHandle, refetch: refetchCusdc } = useReadContract({
    address: ADDRESSES.cusdcMock,
    abi: confidentialUsdcAbi,
    functionName: "confidentialBalanceOf",
    args: address ? [address] : undefined,
    chainId: BSC_TESTNET_CHAIN_ID,
    query: { enabled: Boolean(address) },
  });

  const handleMintUsdc = async () => {
    setMintError(null);
    if (!address) {
      setMintError("Connect your wallet first.");
      return;
    }
    try {
      if (wrongNetwork) {
        await switchChainAsync({ chainId: BSC_TESTNET_CHAIN_ID });
      }
      setMinting(true);
      const txHash = await writeContractAsync({
        address: ADDRESSES.usdcMock,
        abi: usdcMockAbi,
        functionName: "mint",
        args: [address, 10_000_000_000n], // 10,000 USDCMock (6 decimals)
      });
      if (publicClient) {
        await publicClient.waitForTransactionReceipt({ hash: txHash });
      }
      await refetchUsdc();
      recordProof({
        action: "Mint test USDCMock",
        txHash,
        localPlaintext: "10,000.00 USDCMock",
        roleNote: "Public ERC-20 testnet funds ready to shield into cUSDCMock.",
      });
    } catch (err) {
      setMintError(friendlyError(err));
    } finally {
      setMinting(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Hero section */}
      <section className="rounded-2xl border border-line bg-surface p-6 sm:p-8">
        <div className="max-w-2xl">
          <h2 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            Run on-chain payroll without revealing salaries or treasury balances
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-ink-muted sm:text-base">
            SlipSeal encrypts every base salary, bonus, deduction, and vault balance on BNB Smart Chain
            using Zama FHEVM. Employees unseal only their own payslips, and auditors verify only
            aggregate period totals.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/employer"
              className="inline-flex items-center gap-2 rounded-lg bg-seal px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-seal-hover"
            >
              <Building2 className="h-4 w-4" />
              <span>Open Employer console</span>
            </Link>
            <Link
              href="/employee"
              className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-4 py-2.5 text-sm font-medium text-ink transition-colors hover:border-line-strong hover:bg-surface-subtle"
            >
              <FileCheck2 className="h-4 w-4 text-seal" />
              <span>View Employee portal</span>
            </Link>
          </div>
        </div>

        {/* Genuine 3-step sequence */}
        <ol className="mt-8 grid gap-4 border-t border-line pt-6 md:grid-cols-3">
          <li className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-seal">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-seal-soft tabular-nums">
                1
              </span>
              <span>Shield treasury</span>
            </div>
            <p className="text-xs leading-relaxed text-ink-muted">
              Wrap public USDCMock into ERC-7984 cUSDCMock (1:1) and fund your organization vault.
            </p>
          </li>
          <li className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-seal">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-seal-soft tabular-nums">
                2
              </span>
              <span>Run sealed payroll</span>
            </div>
            <p className="text-xs leading-relaxed text-ink-muted">
              Bonuses and deductions are encrypted in the browser and computed homomorphically on-chain.
            </p>
          </li>
          <li className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-seal">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-seal-soft tabular-nums">
                3
              </span>
              <span>Unseal and verify</span>
            </div>
            <p className="text-xs leading-relaxed text-ink-muted">
              Sign an EIP-712 permit to unseal authorized values locally, or unshield back to USDCMock.
            </p>
          </li>
        </ol>
      </section>

      {!IS_PAYROLL_DEPLOYED && <DeploymentNotice />}

      {/* Quick Testnet Setup / Faucet Helper */}
      <section className="rounded-2xl border border-line bg-surface p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-ink">Testnet wallet &amp; token setup</h3>
            <p className="mt-1 text-sm text-ink-muted">
              Check your BSC Testnet readiness, mint test USDCMock, and wrap into cUSDCMock.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleMintUsdc}
              disabled={!isConnected || minting}
              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-2 text-xs font-medium text-ink hover:border-line-strong hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-50"
            >
              {minting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Droplets className="h-3.5 w-3.5 text-seal" />
              )}
              <span>{minting ? "Minting…" : "Mint 10,000 USDCMock"}</span>
            </button>
            <button
              type="button"
              onClick={() => setShieldOpen(true)}
              disabled={!isConnected || wrongNetwork}
              className="inline-flex items-center gap-1.5 rounded-lg bg-seal px-3 py-2 text-xs font-medium text-white hover:bg-seal-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Shield className="h-3.5 w-3.5" />
              <span>Shield USDCMock</span>
            </button>
            <button
              type="button"
              onClick={() => setUnshieldOpen(true)}
              disabled={!isConnected || wrongNetwork}
              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-2 text-xs font-medium text-ink hover:border-line-strong hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-50"
            >
              <ArrowDownToLine className="h-3.5 w-3.5 text-ink-muted" />
              <span>Unshield</span>
            </button>
          </div>
        </div>

        {mintError && (
          <p className="mt-3 rounded-lg border border-danger/20 bg-danger-soft px-3 py-2 text-xs text-danger">
            {mintError}
          </p>
        )}

        <div className="mt-5 grid gap-4 md:grid-cols-3">
          <div className="rounded-xl border border-line bg-canvas p-4">
            <div className="flex items-center justify-between text-xs text-ink-muted">
              <span>Gas balance (tBNB)</span>
              <a
                href={TBNB_FAUCET_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-seal hover:underline"
              >
                <span>Faucet</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
            <p className="mt-2 text-lg font-semibold tabular-nums text-ink">
              {!isConnected
                ? "—"
                : bnbBalance
                  ? `${(Number(bnbBalance.value) / 1e18).toFixed(4)} tBNB`
                  : "0.0000 tBNB"}
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              {wrongNetwork
                ? "Switch wallet network to BSC Testnet (97)."
                : "Needed for contract transactions."}
            </p>
          </div>

          <div className="rounded-xl border border-line bg-canvas p-4">
            <div className="flex items-center justify-between text-xs text-ink-muted">
              <span>Public USDCMock</span>
              <a
                href={bscScanAddressUrl(ADDRESSES.usdcMock)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-ink-muted hover:text-ink"
              >
                <span>Contract</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
            <p className="mt-2 text-lg font-semibold tabular-nums text-ink">
              {!isConnected ? "—" : `${formatUsdc(usdcBalance)} USDCMock`}
            </p>
            <p className="mt-1 text-xs text-ink-muted">Visible in plaintext on BscScan.</p>
          </div>

          <div className="rounded-xl border border-line bg-canvas p-4">
            <div className="flex items-center justify-between text-xs text-ink-muted">
              <span>Confidential cUSDCMock</span>
              <span className="inline-flex items-center gap-1 text-brass">
                <Lock className="h-3 w-3" />
                <span>Encrypted</span>
              </span>
            </div>
            <div className="mt-2">
              {!isConnected ? (
                <p className="text-lg font-semibold text-ink-muted">—</p>
              ) : (
                <SealedValue
                  handle={cusdcHandle as string | undefined}
                  contractAddress={ADDRESSES.cusdcMock}
                  size="sm"
                  uninitializedLabel="0.00"
                />
              )}
            </div>
            <p className="mt-1 text-xs text-ink-muted">Stored as euint64 ciphertext on-chain.</p>
          </div>
        </div>
      </section>

      {/* Role switcher */}
      <section>
        <h3 className="text-sm font-semibold text-ink">Choose a role workspace</h3>
        <div className="mt-3 grid gap-4 md:grid-cols-3">
          <Link
            href="/employer"
            className="group rounded-2xl border border-line bg-surface p-5 transition-colors hover:border-seal/40"
          >
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-seal-soft text-seal">
              <Building2 className="h-4 w-4" />
            </span>
            <h4 className="mt-4 text-base font-semibold text-ink group-hover:text-seal">
              Employer Admin
            </h4>
            <p className="mt-1 text-sm text-ink-muted">
              Create an organization, fund the confidential vault, manage employee salaries, run
              batch payroll, and appoint an auditor.
            </p>
            <p className="mt-4 text-xs font-medium text-ink-muted">
              ACL: Vault, salaries, payslips, and period totals
            </p>
          </Link>

          <Link
            href="/employee"
            className="group rounded-2xl border border-line bg-surface p-5 transition-colors hover:border-seal/40"
          >
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-seal-soft text-seal">
              <FileCheck2 className="h-4 w-4" />
            </span>
            <h4 className="mt-4 text-base font-semibold text-ink group-hover:text-seal">
              Employee
            </h4>
            <p className="mt-1 text-sm text-ink-muted">
              Inspect sealed payslips for every period, decrypt gross/bonus/deduction/net locally,
              and unshield cUSDCMock to public USDCMock.
            </p>
            <p className="mt-4 text-xs font-medium text-ink-muted">
              ACL: Own base salary and own payslips only
            </p>
          </Link>

          <Link
            href="/auditor"
            className="group rounded-2xl border border-line bg-surface p-5 transition-colors hover:border-seal/40"
          >
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-seal-soft text-seal">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <h4 className="mt-4 text-base font-semibold text-ink group-hover:text-seal">
              Auditor
            </h4>
            <p className="mt-1 text-sm text-ink-muted">
              Verify aggregate payroll expenditure for authorized periods without ever accessing
              individual employee salaries or the vault balance.
            </p>
            <p className="mt-4 text-xs font-medium text-ink-muted">
              ACL: Authorized period aggregate totals only
            </p>
          </Link>
        </div>
      </section>

      <ShieldModal
        open={shieldOpen}
        onClose={() => setShieldOpen(false)}
        publicBalance={usdcBalance}
        onSuccess={() => {
          refetchUsdc();
          refetchCusdc();
        }}
      />
      <UnshieldModal
        open={unshieldOpen}
        onClose={() => setUnshieldOpen(false)}
        onSuccess={() => {
          refetchUsdc();
          refetchCusdc();
        }}
      />
    </div>
  );
}
