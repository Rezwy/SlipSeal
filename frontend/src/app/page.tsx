"use client";

import Link from "next/link";
import { useState } from "react";
import { motion } from "motion/react";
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
  ArrowRight,
  Building2,
  Droplets,
  ExternalLink,
  FileCheck2,
  KeyRound,
  Layers,
  Lock,
  Loader2,
  Shield,
  ShieldCheck,
  Zap,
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
import { formatUsdc, friendlyError, isInitializedHandle } from "@/lib/format";
import { ShimmerButton } from "@/components/magicui/shimmer-button";
import { ExplorerComparisonCard } from "@/components/ExplorerComparisonBanner";
import { SealedValue } from "@/components/SealedValue";
import { ShieldModal } from "@/components/ShieldModal";
import { SlipSealLogo } from "@/components/SlipSealLogo";
import { UnshieldModal } from "@/components/UnshieldModal";
import { TestnetSetupBanner } from "@/components/TestnetSetupBanner";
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
        args: [address, 10_000_000_000n],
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
    <div className="space-y-12">
      {/* Centered Hero */}
      <section className="pt-4 text-center sm:pt-8">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
          className="mx-auto max-w-3xl"
        >
          <span className="unsealed-badge inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium">
            <Lock className="h-3 w-3" />
            <span>Powered by Zama FHEVM on BNB Smart Chain</span>
          </span>

          <h1 className="mt-5 text-4xl font-semibold tracking-tight text-ink sm:text-5xl lg:text-[54px] lg:leading-[1.08]">
            Confidential Web3 Payroll.
            <br />
            Sealed on <span className="text-emerald-accent">BNB Chain</span>.
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-sm leading-relaxed text-ink-secondary sm:text-base">
            End-to-end encrypted salary disbursements with zero-leakage on-chain verification.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link href="/employer">
              <ShimmerButton>
                <span>Open Employer Console</span>
                <ArrowRight className="h-4 w-4" />
              </ShimmerButton>
            </Link>
            <Link
              href="/employee"
              className="inline-flex h-11 items-center gap-2 rounded-lg border border-line bg-surface px-5 text-sm font-medium text-ink transition-colors hover:bg-muted-surface"
            >
              <FileCheck2 className="h-4 w-4 text-ink-secondary" />
              <span>View My Payslip</span>
            </Link>
          </div>
        </motion.div>

        {/* Interactive Explorer Comparison Card */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.44, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
          className="mx-auto mt-12 max-w-4xl text-left"
        >
          <ExplorerComparisonCard
            title="What BscScan sees vs what you see"
            handle="0x9f3a71e0b8d4c265a19f3e7b0c4d8a21f6e09b3c5d7a1e2f4b8c0d6e9a1bc21b"
            txHash="0x8a1c72f40b93e5d1a6c2f08e4b91d73c5e0a8f12b4c6d9e0f1a2b3c4d5e690ef"
            txUrl={bscScanAddressUrl(ADDRESSES.cusdcMock)}
            txLabel="Inspect cUSDCMock on BscScan"
            authorizedValue="$4,500.00 cUSDC"
            interactiveAmount={4500}
            defaultUnsealed={true}
            showPerspectiveSwitch={true}
            recipientLabel="Elena Rostova · Lead Engineer"
            departmentLabel="Core Protocol"
            statusLabel="Fully Disbursed · Confirmed"
          />
        </motion.div>

        {/* Compact Capability Pills */}
        <div className="mx-auto mt-6 flex max-w-3xl flex-wrap items-center justify-center gap-2.5 text-xs text-ink-secondary">
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 shadow-2xs">
            <Shield className="h-3.5 w-3.5 text-emerald-accent" />
            <span>Zama FHEVM Encrypted</span>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 shadow-2xs">
            <Lock className="h-3.5 w-3.5 text-ink-muted" />
            <span>On-Chain ACL Proofs</span>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 shadow-2xs">
            <Layers className="h-3.5 w-3.5 text-ink-muted" />
            <span>BNB Chain Ecosystem</span>
          </span>
        </div>
      </section>

      {/* Unified Architectural 3-Step Strip */}
      <section className="mx-auto max-w-4xl">
        <div className="card-crisp overflow-hidden rounded-2xl">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-elevated px-5 py-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
              Confidential Payroll Flow
            </span>
            <span className="font-mono text-[11px] text-ink-muted">
              Zero plaintext stored on BSC Testnet
            </span>
          </div>

          <ol className="grid divide-y divide-line md:grid-cols-3 md:divide-x md:divide-y-0">
            <li className="p-5 sm:p-6">
              <div className="flex items-center justify-between">
                <span className="unsealed-badge inline-flex h-7 w-7 items-center justify-center rounded-lg font-mono text-xs font-semibold">
                  01
                </span>
                <Shield className="h-4 w-4 text-emerald-accent" />
              </div>
              <h2 className="mt-4 text-sm font-semibold text-ink">Shield Treasury</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">
                Wrap public USDCMock into ERC-7984 cUSDCMock (1:1) and fund your isolated
                organization vault in one transaction.
              </p>
              <span className="mt-4 inline-block rounded-md border border-line bg-elevated px-2 py-0.5 font-mono text-[11px] text-ink-muted">
                ERC-7984 · 1:1 Wrap
              </span>
            </li>

            <li className="p-5 sm:p-6">
              <div className="flex items-center justify-between">
                <span className="unsealed-badge inline-flex h-7 w-7 items-center justify-center rounded-lg font-mono text-xs font-semibold">
                  02
                </span>
                <Zap className="h-4 w-4 text-emerald-accent" />
              </div>
              <h2 className="mt-4 text-sm font-semibold text-ink">Run Sealed Payroll</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">
                Encrypt bonuses and deductions client-side and run homomorphic batch transfers with
                zero revert-branch leakage.
              </p>
              <span className="mt-4 inline-block rounded-md border border-line bg-elevated px-2 py-0.5 font-mono text-[11px] text-ink-muted">
                euint64 · Single Input Proof
              </span>
            </li>

            <li className="p-5 sm:p-6">
              <div className="flex items-center justify-between">
                <span className="unsealed-badge inline-flex h-7 w-7 items-center justify-center rounded-lg font-mono text-xs font-semibold">
                  03
                </span>
                <KeyRound className="h-4 w-4 text-emerald-accent" />
              </div>
              <h2 className="mt-4 text-sm font-semibold text-ink">Unseal &amp; Selective Audit</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">
                Employees unseal personal payslips via EIP-712, while auditors verify only period
                aggregate totals.
              </p>
              <span className="mt-4 inline-block rounded-md border border-line bg-elevated px-2 py-0.5 font-mono text-[11px] text-ink-muted">
                EIP-712 · FHEVM ACL
              </span>
            </li>
          </ol>
        </div>
      </section>

      {/* Live Testnet Setup & Quick Faucet Helper */}
      <section className="mx-auto max-w-4xl space-y-4">
        <TestnetSetupBanner
          isConnected={isConnected}
          onRightNetwork={isConnected && !wrongNetwork}
          hasUsdc={(usdcBalance ?? 0n) > 0n}
          hasCusdc={isInitializedHandle(cusdcHandle as string | undefined)}
          minting={minting}
          onSwitchNetwork={() => switchChainAsync({ chainId: BSC_TESTNET_CHAIN_ID })}
          onMint={handleMintUsdc}
          onOpenShield={() => setShieldOpen(true)}
        />

        <div className="card-crisp overflow-hidden rounded-2xl">
          <div className="dot-matrix border-b border-line px-6 py-4">
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-line bg-surface/95 px-4 py-3 backdrop-blur-xs">
              <div>
                <h3 className="text-sm font-semibold text-ink">
                  Testnet wallet &amp; token controls
                </h3>
                <p className="mt-0.5 text-xs text-ink-secondary">
                  {IS_PAYROLL_DEPLOYED
                    ? "Connected to live SlipSealPayroll on BSC Testnet (Chain ID 97)."
                    : "Mint test USDCMock or explore the interactive Employer, Employee, and Auditor workspaces."}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleMintUsdc}
                  disabled={!isConnected || minting}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-xs font-medium text-ink hover:bg-muted-surface disabled:opacity-50"
                >
                  {minting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Droplets className="h-3.5 w-3.5 text-emerald-accent" />
                  )}
                  <span>{minting ? "Minting…" : "Mint 10,000 USDCMock"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShieldOpen(true)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-cta px-3.5 text-xs font-semibold text-cta-text hover:bg-cta-hover"
                >
                  <Shield className="h-3.5 w-3.5" />
                  <span>Shield</span>
                </button>
                <button
                  type="button"
                  onClick={() => setUnshieldOpen(true)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-xs font-medium text-ink hover:bg-muted-surface"
                >
                  <ArrowDownToLine className="h-3.5 w-3.5 text-ink-secondary" />
                  <span>Unshield</span>
                </button>
              </div>
            </div>
          </div>

          <div className="p-6">
            {mintError && (
              <p className="danger-badge mb-4 rounded-lg px-3 py-2 text-xs">{mintError}</p>
            )}

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-line bg-elevated p-4">
                <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-ink-muted">
                  <span>Gas (tBNB)</span>
                  <a
                    href={TBNB_FAUCET_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-emerald-accent hover:underline"
                  >
                    <span>Faucet</span>
                    <ExternalLink className="h-2.5 w-2.5" />
                  </a>
                </div>
                <p className="mt-2 font-mono text-lg font-semibold tabular-nums text-ink">
                  {!isConnected
                    ? "—"
                    : bnbBalance
                      ? `${(Number(bnbBalance.value) / 1e18).toFixed(4)}`
                      : "0.0000"}{" "}
                  <span className="text-xs font-normal text-ink-muted">tBNB</span>
                </p>
              </div>

              <div className="rounded-xl border border-line bg-elevated p-4">
                <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-ink-muted">
                  <span>Public USDCMock</span>
                  <a
                    href={bscScanAddressUrl(ADDRESSES.usdcMock)}
                    target="_blank"
                    rel="noreferrer"
                    className="text-ink-muted hover:text-ink"
                  >
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
                <p className="mt-2 font-mono text-lg font-semibold tabular-nums text-ink">
                  {!isConnected ? "—" : formatUsdc(usdcBalance)}{" "}
                  <span className="text-xs font-normal text-ink-muted">USDC</span>
                </p>
              </div>

              <div className="rounded-xl border border-line bg-elevated p-4">
                <p className="text-[11px] uppercase tracking-wider text-ink-muted">
                  Confidential cUSDC
                </p>
                <div className="mt-2">
                  {!isConnected ? (
                    <p className="font-mono text-lg font-semibold text-ink-muted">—</p>
                  ) : (
                    <SealedValue
                      handle={cusdcHandle as string | undefined}
                      contractAddress={ADDRESSES.cusdcMock}
                      size="sm"
                      uninitializedLabel="Empty"
                    />
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Role Workspaces */}
      <section className="mx-auto max-w-4xl">
        <div className="grid gap-4 md:grid-cols-3">
          <Link
            href="/employer"
            className="card-crisp group flex flex-col justify-between rounded-xl p-5 transition-all hover:border-line-strong"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-elevated text-ink">
                  <Building2 className="h-4 w-4" />
                </span>
                <span className="rounded-full border border-line bg-elevated px-2.5 py-0.5 font-mono text-[10px] text-ink-muted">
                  /employer
                </span>
              </div>
              <h3 className="mt-4 text-sm font-semibold text-ink group-hover:text-emerald-accent">
                Employer Console
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                Manage vault balance, encrypted base salaries, batch payroll, and auditor ACLs.
              </p>
            </div>
            <span className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-ink-secondary transition-colors group-hover:text-ink">
              <span>Open console</span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </span>
          </Link>

          <Link
            href="/employee"
            className="card-crisp group flex flex-col justify-between rounded-xl p-5 transition-all hover:border-line-strong"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="unsealed-badge flex h-9 w-9 items-center justify-center rounded-lg">
                  <FileCheck2 className="h-4 w-4" />
                </span>
                <span className="rounded-full border border-line bg-elevated px-2.5 py-0.5 font-mono text-[10px] text-ink-muted">
                  /employee
                </span>
              </div>
              <h3 className="mt-4 text-sm font-semibold text-ink group-hover:text-emerald-accent">
                Employee Vault
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                Unseal your personal payslips locally and unshield cUSDC back to public USDCMock 1:1.
              </p>
            </div>
            <span className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-ink-secondary transition-colors group-hover:text-ink">
              <span>View payslips</span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </span>
          </Link>

          <Link
            href="/auditor"
            className="card-crisp group flex flex-col justify-between rounded-xl p-5 transition-all hover:border-line-strong"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="pending-badge flex h-9 w-9 items-center justify-center rounded-lg">
                  <ShieldCheck className="h-4 w-4" />
                </span>
                <span className="rounded-full border border-line bg-elevated px-2.5 py-0.5 font-mono text-[10px] text-ink-muted">
                  /auditor
                </span>
              </div>
              <h3 className="mt-4 text-sm font-semibold text-ink group-hover:text-emerald-accent">
                Auditor View
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                Verify aggregate period outflow while individual salaries remain sealed by ACL.
              </p>
            </div>
            <span className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-ink-secondary transition-colors group-hover:text-ink">
              <span>Inspect audits</span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </span>
          </Link>
        </div>
      </section>

      <footer className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-4 border-t border-line pt-6 pb-4 text-xs text-ink-muted">
        <div className="flex items-center gap-3">
          <SlipSealLogo markSize={22} />
          <span className="text-line-strong">·</span>
          <span>BNB Privacy Hackathon · Zama Confidential Onchain Finance</span>
        </div>
        <div className="flex flex-wrap items-center gap-4 font-mono text-[11px]">
          <a
            href={bscScanAddressUrl(ADDRESSES.usdcMock)}
            target="_blank"
            rel="noreferrer"
            className="hover:text-ink"
          >
            USDCMock
          </a>
          <a
            href={bscScanAddressUrl(ADDRESSES.cusdcMock)}
            target="_blank"
            rel="noreferrer"
            className="hover:text-ink"
          >
            cUSDCMock
          </a>
          <a
            href={bscScanAddressUrl(ADDRESSES.registry)}
            target="_blank"
            rel="noreferrer"
            className="hover:text-ink"
          >
            Registry
          </a>
        </div>
      </footer>

      <ShieldModal
        open={shieldOpen}
        onClose={() => setShieldOpen(false)}
        publicBalance={usdcBalance}
        demoMode={!IS_PAYROLL_DEPLOYED || !isConnected}
        onSuccess={() => {
          refetchUsdc();
          refetchCusdc();
        }}
      />
      <UnshieldModal
        open={unshieldOpen}
        onClose={() => setUnshieldOpen(false)}
        demoMode={!IS_PAYROLL_DEPLOYED || !isConnected}
        onSuccess={() => {
          refetchUsdc();
          refetchCusdc();
        }}
      />
    </div>
  );
}
