"use client";

import Link from "next/link";
import { useRef, useState } from "react";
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
  CheckCircle2,
  Droplets,
  ExternalLink,
  Layers,
  Lock,
  LockOpen,
  Loader2,
  Shield,
  Wallet,
} from "lucide-react";
import {
  CipherSplitIcon,
  DiamondKeyholeIcon,
  PeriodSealIcon,
  SealedLedgerIcon,
  TeamLedgerIcon,
} from "@/components/SlipSealIcons";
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
import { InteractiveHoverButton } from "@/components/magicui/interactive-hover-button";
import { BorderBeam } from "@/components/magicui/border-beam";
import { CardAtmosphere } from "@/components/magicui/card-atmosphere";
import { DecryptedText } from "@/components/magicui/decrypted-text";
import { AnimatedBeamFlow } from "@/components/magicui/animated-beam-flow";
import { ExplorerComparisonCard } from "@/components/ExplorerComparisonBanner";
import { SealedValue } from "@/components/SealedValue";
import { ShieldModal } from "@/components/ShieldModal";
import { SlipSealLogo } from "@/components/SlipSealLogo";
import { UnshieldModal } from "@/components/UnshieldModal";
import { TestnetSetupBanner } from "@/components/TestnetSetupBanner";
import { Button } from "@/components/ui/button";
import { useSessionPrivacy } from "@/lib/session-decrypt";
import { useWalletPrompt } from "@/components/WalletPrompt";

export default function OverviewPage() {
  const { address, isConnected, chainId } = useAccount();
  const { connectOrPrompt, isConnecting } = useWalletPrompt();
  const publicClient = usePublicClient();
  const { switchChainAsync } = useSwitchChain();
  const { writeContractAsync } = useWriteContract();
  const { recordProof, getDecrypted } = useSessionPrivacy();

  const mintBtnRef = useRef<HTMLButtonElement>(null);
  const [shieldOpen, setShieldOpen] = useState(false);
  const [unshieldOpen, setUnshieldOpen] = useState(false);
  const [minting, setMinting] = useState(false);
  const [mintError, setMintError] = useState<string | null>(null);

  const wrongNetwork = isConnected && chainId !== BSC_TESTNET_CHAIN_ID;

  const handleConnectWallet = () => {
    setMintError(null);
    connectOrPrompt();
  };

  const handleFocusMint = () => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const container = document.getElementById("testnet-controls");
    container?.scrollIntoView({
      behavior: prefersReduced ? "auto" : "smooth",
      block: "center",
    });
    window.setTimeout(
      () => mintBtnRef.current?.focus({ preventScroll: true }),
      prefersReduced ? 0 : 280,
    );
  };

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
    <div className="space-y-14">
      {/* Centered Hero — tightened vertical rhythm so Interactive Preview sits cleanly above the fold */}
      <section className="pt-1 text-center sm:pt-3">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
          className="mx-auto max-w-3xl"
        >
          <span className="relative inline-flex cursor-default items-center gap-2.5 rounded-md border border-neutral-200 bg-white px-3 py-1.5 font-mono text-[11.5px] font-medium text-neutral-600 sm:text-xs">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -top-px -left-px h-1.5 w-1.5 rounded-tl-[5px] border-t-[1.5px] border-l-[1.5px] border-emerald-600"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -top-px -right-px h-1.5 w-1.5 rounded-tr-[5px] border-t-[1.5px] border-r-[1.5px] border-emerald-600"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-px -left-px h-1.5 w-1.5 rounded-bl-[5px] border-b-[1.5px] border-l-[1.5px] border-emerald-600"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-px -right-px h-1.5 w-1.5 rounded-br-[5px] border-r-[1.5px] border-b-[1.5px] border-emerald-600"
            />
            <span className="flex items-center border-r border-neutral-200 pr-2.5 text-emerald-accent">
              <DiamondKeyholeIcon className="h-3.5 w-3.5" accentColor="#059669" />
            </span>
            <span>
              Powered by <strong className="font-semibold text-neutral-950">Zama FHEVM</strong> on{" "}
              <strong className="font-semibold text-emerald-700">BNB Smart Chain</strong>
            </span>
          </span>

          <h1 className="mt-4 text-4xl font-bold tracking-tight text-ink sm:text-5xl lg:text-[54px] lg:leading-[1.06]">
            <DecryptedText text="Confidential" durationMs={600} />{" "}Web3 Payroll.
            <br />
            Sealed on <span className="text-emerald-accent">BNB Chain</span>.
          </h1>
          <p className="mx-auto mt-3.5 max-w-xl text-base leading-relaxed text-ink-secondary sm:text-[17px]">
            End-to-end encrypted salary disbursements with zero-leakage on-chain verification.
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3.5">
            <Link
              href="/employer"
              className="rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-accent"
            >
              <ShimmerButton
                className="group"
                shimmerColor="#10B981"
                style={{
                  background: "linear-gradient(135deg, #09090B 0%, #0F172A 56%, #065F46 100%)",
                  boxShadow: "inset 0 1px 0 rgba(255, 255, 255, 0.24)",
                }}
              >
                <span>Open Employer Console</span>
                <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transition-none" />
              </ShimmerButton>
            </Link>
            <Link
              href="/employee"
              className="rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-accent"
            >
              <InteractiveHoverButton accent="emerald">View My Payslip</InteractiveHoverButton>
            </Link>
          </div>
        </motion.div>

        {/* Interactive Explorer Comparison Card */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.42, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
          className="mx-auto mt-8 max-w-4xl text-left"
        >
          <ExplorerComparisonCard
            title="What BscScan sees vs what you see"
            handle="0x7f9c71e0b8d4c265a19f3e7b0c4d8a21f6e09b3c5d7a1e2f4b8c0d6e9a1b41e2"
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

        {/* Compact Static Capability Chips */}
        <div className="mx-auto mt-6 flex max-w-3xl flex-wrap items-center justify-center gap-2.5 text-xs font-medium text-neutral-600">
          <span className="inline-flex cursor-default items-center gap-1.5 rounded-full border border-neutral-200/70 bg-neutral-100/75 px-3 py-1.5">
            <Shield className="h-3.5 w-3.5 text-emerald-accent" />
            <span>Zama FHEVM Encrypted</span>
          </span>
          <span className="inline-flex cursor-default items-center gap-1.5 rounded-full border border-neutral-200/70 bg-neutral-100/75 px-3 py-1.5">
            <Lock className="h-3.5 w-3.5 text-neutral-500" />
            <span>On-Chain ACL Proofs</span>
          </span>
          <span className="inline-flex cursor-default items-center gap-1.5 rounded-full border border-neutral-200/70 bg-neutral-100/75 px-3 py-1.5">
            <Layers className="h-3.5 w-3.5 text-neutral-500" />
            <span>BNB Chain Ecosystem</span>
          </span>
        </div>
      </section>

      {/* Architecture Flow ("How Zero-Leakage Payroll Works") */}
      <section id="how-it-works" className="mx-auto max-w-4xl scroll-mt-24 space-y-5">
        <div id="architecture" className="scroll-mt-24 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="font-mono text-xs font-bold uppercase tracking-wider text-emerald-accent">
              Architecture Flow
            </p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-ink sm:text-3xl">
              How Zero-Leakage Payroll Works
            </h2>
          </div>
          <span className="cursor-default rounded-full border border-neutral-200/70 bg-neutral-100/70 px-3 py-1 font-mono text-[11px] font-medium text-neutral-600">
            End-to-End Encrypted Pipeline
          </span>
        </div>

        <AnimatedBeamFlow />
      </section>

      {/* Core Capabilities Asymmetrical Bento Grid */}
      <section id="security" className="mx-auto max-w-4xl scroll-mt-24 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="font-mono text-xs font-bold uppercase tracking-wider text-emerald-accent">
              Cryptographic Guarantees
            </p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-ink sm:text-3xl">
              Core Capabilities
            </h2>
          </div>
          <span className="cursor-default rounded-full border border-neutral-200/70 bg-neutral-100/70 px-3 py-1 font-mono text-[11px] font-medium text-neutral-600">
            ERC-7984 + FHE.allow ACL
          </span>
        </div>

        <div className="grid gap-4 md:grid-cols-12">
          {/* Bento 1 (7 cols) */}
          <div className="card-crisp group relative overflow-hidden rounded-2xl p-6 transition-colors hover:border-emerald-accent md:col-span-7">
            <CardAtmosphere tone="emerald" />
            <div className="relative z-10 flex h-full flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="unsealed-badge inline-flex h-10 w-10 items-center justify-center rounded-lg">
                    <CipherSplitIcon className="h-5 w-5" accentColor="#A7F3D0" />
                  </span>
                  <span className="cursor-default rounded-full border border-neutral-200/70 bg-neutral-100/70 px-2.5 py-1 font-mono text-[11px] font-medium text-neutral-600">
                    Zero Amount Leakage
                  </span>
                </div>
                <h3 className="mt-4 text-lg font-bold text-ink">
                  Confidential ERC-7984 / Encrypted Transfers
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
                  Public USDCMock wraps 1:1 into cUSDCMock. Every payroll transfer moves homomorphic{" "}
                  <code className="font-mono text-xs font-semibold text-ink">euint64</code>{" "}
                  ciphertexts, so explorers never expose treasury balances or salaries.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line-strong bg-surface/90 px-3.5 py-2.5 font-mono text-xs">
                <span className="text-ink-muted">Explorer Transfer Event:</span>
                <span className="font-semibold text-emerald-accent">0x7f9c…41e2 (Opaque)</span>
              </div>
            </div>
          </div>

          {/* Bento 2 (5 cols) */}
          <div className="card-crisp group relative overflow-hidden rounded-2xl p-6 transition-colors hover:border-[#0284C7] md:col-span-5">
            <CardAtmosphere tone="sky" />
            <div className="relative z-10 flex h-full flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="pending-badge inline-flex h-10 w-10 items-center justify-center rounded-lg">
                    <DiamondKeyholeIcon className="h-5 w-5" accentColor="#BAE6FD" />
                  </span>
                  <span className="cursor-default rounded-full border border-neutral-200/70 bg-neutral-100/70 px-2.5 py-1 font-mono text-[11px] font-medium text-neutral-600">
                    Compliance ACL
                  </span>
                </div>
                <h3 className="mt-4 text-lg font-bold text-ink">
                  Selective Disclosure for Auditors
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
                  Auditors verify aggregate period outflow and compliance rules while individual
                  compensation remains cryptographically inaccessible.
                </p>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-line-strong bg-surface/90 px-3.5 py-2.5 font-mono text-xs">
                <span className="font-semibold text-[#0284C7]">Aggregate: Allowed</span>
                <span className="font-semibold text-[#E11D48]">Rows: Sealed</span>
              </div>
            </div>
          </div>

          {/* Bento 3 (5 cols) */}
          <div className="card-crisp group relative overflow-hidden rounded-2xl p-6 transition-colors hover:border-ink md:col-span-5">
            <CardAtmosphere tone="monochrome" />
            <div className="relative z-10 flex h-full flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-cta bg-cta text-white">
                    <PeriodSealIcon className="h-5 w-5" accentColor="#10B981" />
                  </span>
                  <span className="cursor-default rounded-full border border-neutral-200/70 bg-neutral-100/70 px-2.5 py-1 font-mono text-[11px] font-medium text-neutral-600">
                    Single Input Proof
                  </span>
                </div>
                <h3 className="mt-4 text-lg font-bold text-ink">Batch Payroll Execution</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
                  Gas-optimized multi-recipient disbursements with encrypted bonuses/deductions and
                  branchless insufficient-balance protection.
                </p>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-line-strong bg-surface/90 px-3.5 py-2.5 font-mono text-xs">
                <span className="text-ink-muted">Revert Leakage</span>
                <span className="font-semibold text-emerald-accent">0% · Branchless</span>
              </div>
            </div>
          </div>

          {/* Bento 4 (7 cols) */}
          <div className="card-crisp group relative overflow-hidden rounded-2xl p-6 transition-colors hover:border-emerald-accent md:col-span-7">
            <CardAtmosphere tone="emerald" />
            <div className="relative z-10 flex h-full flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="unsealed-badge inline-flex h-10 w-10 items-center justify-center rounded-lg">
                    <SealedLedgerIcon className="h-5 w-5" accentColor="#A7F3D0" />
                  </span>
                  <span className="cursor-default rounded-full border border-neutral-200/70 bg-neutral-100/70 px-2.5 py-1 font-mono text-[11px] font-medium text-neutral-600">
                    EIP-712 Signature
                  </span>
                </div>
                <h3 className="mt-4 text-lg font-bold text-ink">
                  Cryptographic Payslip Verification
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
                  Employees unseal personal payslips locally in browser memory via EIP-712 and prove
                  income off-chain without exposing the employer&apos;s full treasury history.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line-strong bg-surface/90 px-3.5 py-2.5 font-mono text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-accent">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>userDecrypt() In-Memory Only</span>
                </span>
                <span className="text-ink-muted">1:1 Unwrap Anytime</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Role Workspaces */}
      <section className="mx-auto max-w-4xl space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="font-mono text-xs font-bold uppercase tracking-wider text-emerald-accent">
              Interactive Portals
            </p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-ink sm:text-3xl">
              Explore Role Workspaces
            </h2>
          </div>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          {/* Employer Console Card */}
          <motion.div
            whileHover={{ y: -4 }}
            transition={{ type: "spring", stiffness: 420, damping: 28 }}
          >
            <Link
              href="/employer"
              className="card-crisp group relative flex h-full cursor-pointer flex-col justify-between overflow-hidden rounded-2xl p-6 transition-all duration-150 hover:border-neutral-400 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-accent"
            >
              <CardAtmosphere tone="monochrome" />
              <div className="pointer-events-none opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                <BorderBeam
                  size={120}
                  duration={5.5}
                  colorFrom="#09090B"
                  colorTo="#10B981"
                  borderWidth={1.75}
                />
              </div>

              <div className="relative z-10">
                <div className="flex items-center justify-between">
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-cta bg-cta text-white shadow-xs transition-transform duration-200 group-hover:scale-105 motion-reduce:transition-none">
                    <TeamLedgerIcon className="h-5 w-5" accentColor="#10B981" />
                  </span>
                  <span className="rounded-full border border-neutral-200/70 bg-neutral-100/80 px-2.5 py-1 font-mono text-[11px] font-medium text-neutral-600">
                    /employer
                  </span>
                </div>

                <h3 className="mt-4 text-lg font-bold text-ink transition-colors group-hover:text-emerald-accent">
                  Employer Console
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
                  Manage vault balance, encrypted base salaries, batch payroll, and auditor ACLs.
                </p>

                {/* Architectural Batch Preview */}
                <div className="pointer-events-none mt-4 rounded-xl border border-neutral-200/80 bg-surface/80 p-2.5 backdrop-blur-xs">
                  <div className="rounded-lg border border-neutral-200/70 bg-surface p-3">
                    <div className="flex items-center justify-between font-mono text-xs font-semibold">
                      <span className="text-ink">Batch #4 · 5/5</span>
                      <span className="text-emerald-accent">euint64</span>
                    </div>
                    <div className="mt-2.5 h-2 w-full overflow-hidden rounded-sm bg-muted-surface">
                      <div className="h-full w-2/3 rounded-sm bg-cta transition-all duration-500 ease-out group-hover:w-full group-hover:bg-emerald-accent motion-reduce:transition-none" />
                    </div>
                    <div className="mt-2 flex items-center justify-between text-xs font-medium text-ink-muted">
                      <span>Single proof</span>
                      <span className="font-mono text-ink group-hover:text-emerald-accent">
                        Ready →
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="relative z-10 mt-5 flex items-center justify-between border-t border-line-strong/80 pt-4">
                <span className="text-sm font-bold text-ink transition-colors group-hover:text-emerald-accent">
                  Open console
                </span>
                <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-line-strong bg-surface text-ink transition-all duration-150 group-hover:translate-x-0.5 group-hover:border-neutral-900 group-hover:bg-cta group-hover:text-white motion-reduce:transition-none">
                  <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transition-none" />
                </span>
              </div>
            </Link>
          </motion.div>

          {/* Employee Vault Card */}
          <motion.div
            whileHover={{ y: -4 }}
            transition={{ type: "spring", stiffness: 420, damping: 28 }}
          >
            <Link
              href="/employee"
              className="card-crisp group relative flex h-full cursor-pointer flex-col justify-between overflow-hidden rounded-2xl p-6 transition-all duration-150 hover:border-neutral-400 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-accent"
            >
              <CardAtmosphere tone="emerald" />
              <div className="pointer-events-none opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                <BorderBeam
                  size={120}
                  duration={5.5}
                  colorFrom="#059669"
                  colorTo="#34D399"
                  borderWidth={1.75}
                />
              </div>

              <div className="relative z-10">
                <div className="flex items-center justify-between">
                  <span className="unsealed-badge flex h-10 w-10 items-center justify-center rounded-lg shadow-xs transition-transform duration-200 group-hover:scale-105 motion-reduce:transition-none">
                    <SealedLedgerIcon className="h-5 w-5" accentColor="#A7F3D0" />
                  </span>
                  <span className="rounded-full border border-neutral-200/70 bg-neutral-100/80 px-2.5 py-1 font-mono text-[11px] font-medium text-neutral-600">
                    /employee
                  </span>
                </div>

                <h3 className="mt-4 text-lg font-bold text-ink transition-colors group-hover:text-emerald-accent">
                  Employee Vault
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
                  Unseal your personal payslips locally and unshield cUSDC back to public USDCMock
                  1:1.
                </p>

                {/* Architectural Payslip Unseal Preview */}
                <div className="pointer-events-none mt-4 rounded-xl border border-neutral-200/80 bg-surface/80 p-2.5 backdrop-blur-xs">
                  <div className="rounded-lg border border-neutral-200/70 bg-surface p-3">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-semibold text-ink-muted">
                        Net Payslip
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-ink-secondary group-hover:text-emerald-accent">
                        <Lock className="h-3 w-3 group-hover:hidden" />
                        <LockOpen className="hidden h-3 w-3 group-hover:inline" />
                        <span className="group-hover:hidden">Sealed</span>
                        <span className="hidden group-hover:inline">Unsealed</span>
                      </span>
                    </div>
                    <div className="mt-2 font-mono text-sm font-bold tabular-nums">
                      <span className="tracking-widest text-ink-secondary group-hover:hidden">
                        •••••• cUSDC
                      </span>
                      <span className="hidden text-emerald-accent group-hover:inline">
                        $4,500.00 cUSDC
                      </span>
                    </div>
                    <div className="mt-1.5 text-xs font-medium text-ink-muted">
                      1:1 Unwrap → USDCMock
                    </div>
                  </div>
                </div>
              </div>

              <div className="relative z-10 mt-5 flex items-center justify-between border-t border-line-strong/80 pt-4">
                <span className="text-sm font-bold text-ink transition-colors group-hover:text-emerald-accent">
                  View payslips
                </span>
                <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-line-strong bg-surface text-ink transition-all duration-150 group-hover:translate-x-0.5 group-hover:border-neutral-900 group-hover:bg-emerald-accent group-hover:text-white motion-reduce:transition-none">
                  <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transition-none" />
                </span>
              </div>
            </Link>
          </motion.div>

          {/* Auditor View Card */}
          <motion.div
            whileHover={{ y: -4 }}
            transition={{ type: "spring", stiffness: 420, damping: 28 }}
          >
            <Link
              href="/auditor"
              className="card-crisp group relative flex h-full cursor-pointer flex-col justify-between overflow-hidden rounded-2xl p-6 transition-all duration-150 hover:border-neutral-400 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-accent"
            >
              <CardAtmosphere tone="sky" />
              <div className="pointer-events-none opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                <BorderBeam
                  size={120}
                  duration={5.5}
                  colorFrom="#0284C7"
                  colorTo="#38BDF8"
                  borderWidth={1.75}
                />
              </div>

              <div className="relative z-10">
                <div className="flex items-center justify-between">
                  <span className="pending-badge flex h-10 w-10 items-center justify-center rounded-lg shadow-xs transition-transform duration-200 group-hover:scale-105 motion-reduce:transition-none">
                    <DiamondKeyholeIcon className="h-5 w-5" accentColor="#BAE6FD" />
                  </span>
                  <span className="rounded-full border border-neutral-200/70 bg-neutral-100/80 px-2.5 py-1 font-mono text-[11px] font-medium text-neutral-600">
                    /auditor
                  </span>
                </div>

                <h3 className="mt-4 text-lg font-bold text-ink transition-colors group-hover:text-[#0284C7]">
                  Auditor View
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
                  Verify aggregate period outflow while individual salaries remain sealed by ACL.
                </p>

                {/* Architectural ACL Boundary Preview */}
                <div className="pointer-events-none mt-4 rounded-xl border border-neutral-200/80 bg-surface/80 p-2.5 backdrop-blur-xs">
                  <div className="space-y-2 rounded-lg border border-neutral-200/70 bg-surface p-3 font-mono text-xs font-semibold">
                    <div className="flex items-center justify-between">
                      <span className="text-ink">Period Total</span>
                      <span className="inline-flex items-center gap-1.5 text-[#0284C7]">
                        <span className="h-2 w-2 rounded-xs bg-[#0284C7] transition-transform duration-300 group-hover:scale-125 motion-reduce:transition-none" />
                        <span>Verified</span>
                      </span>
                    </div>
                    <div className="flex items-center justify-between border-t border-line pt-1.5">
                      <span className="text-ink-muted">Salary Rows</span>
                      <span className="inline-flex items-center gap-1 text-[#E11D48]">
                        <Lock className="h-3 w-3" />
                        <span>ACL Sealed</span>
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="relative z-10 mt-5 flex items-center justify-between border-t border-line-strong/80 pt-4">
                <span className="text-sm font-bold text-ink transition-colors group-hover:text-[#0284C7]">
                  Inspect audits
                </span>
                <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-line-strong bg-surface text-ink transition-all duration-150 group-hover:translate-x-0.5 group-hover:border-neutral-900 group-hover:bg-[#0284C7] group-hover:text-white motion-reduce:transition-none">
                  <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transition-none" />
                </span>
              </div>
            </Link>
          </motion.div>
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
          onConnect={handleConnectWallet}
          onSwitchNetwork={() => switchChainAsync({ chainId: BSC_TESTNET_CHAIN_ID })}
          onMint={handleMintUsdc}
          onFocusMint={handleFocusMint}
          onOpenShield={() => setShieldOpen(true)}
        />

        <div id="testnet-controls" className="card-crisp scroll-mt-24 overflow-hidden rounded-2xl">
          <div className="dot-matrix border-b border-line-strong px-6 py-4">
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-line-strong bg-surface/95 px-5 py-3.5 backdrop-blur-xs">
              <div>
                <h3 className="text-base font-bold text-ink">
                  Testnet wallet &amp; token controls
                </h3>
                <p className="mt-0.5 text-sm text-ink-secondary">
                  {IS_PAYROLL_DEPLOYED
                    ? isConnected
                      ? "Connected to live SlipSealPayroll on BSC Testnet (Chain ID 97)."
                      : "SlipSealPayroll is live on BSC Testnet (Chain ID 97). Connect a wallet to mint test USDCMock."
                    : "Mint test USDCMock or explore the interactive Employer, Employee, and Auditor workspaces."}
                </p>
                {wrongNetwork && (
                  <p className="mt-1 font-mono text-[11px] font-medium text-amber-700">
                    Wrong network detected — clicking Mint will prompt a switch to BSC Testnet (97).
                  </p>
                )}
              </div>
              <div className="flex flex-wrap gap-2.5">
                {!isConnected ? (
                  <Button
                    ref={mintBtnRef}
                    variant="outline"
                    size="default"
                    onClick={handleConnectWallet}
                    disabled={isConnecting}
                    title="Connect BSC Testnet wallet to mint"
                    className="border-neutral-300 hover:border-neutral-900 hover:bg-neutral-50"
                  >
                    {isConnecting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Wallet className="h-4 w-4 text-emerald-accent" />
                    )}
                    <span>{isConnecting ? "Connecting…" : "Connect Wallet to Mint"}</span>
                  </Button>
                ) : (
                  <Button
                    ref={mintBtnRef}
                    variant="outline"
                    size="default"
                    onClick={handleMintUsdc}
                    disabled={minting}
                    title={
                      wrongNetwork
                        ? "Click to switch to BSC Testnet (97) and mint USDCMock"
                        : "Mint 10,000 test USDCMock"
                    }
                    className="border-neutral-300 hover:border-neutral-900 hover:bg-neutral-50"
                  >
                    {minting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Droplets className="h-4 w-4 text-emerald-accent" />
                    )}
                    <span>{minting ? "Minting…" : "Mint 10,000 USDCMock"}</span>
                  </Button>
                )}
                <Button variant="default" size="default" onClick={() => setShieldOpen(true)}>
                  <Shield className="h-4 w-4" />
                  <span>Shield</span>
                </Button>
                <Button
                  variant="outline"
                  size="default"
                  onClick={() => setUnshieldOpen(true)}
                  className="border-neutral-300 hover:border-neutral-900 hover:bg-neutral-50"
                >
                  <ArrowDownToLine className="h-4 w-4 text-ink-secondary" />
                  <span>Unshield</span>
                </Button>
              </div>
            </div>
          </div>

          <div className="p-6">
            {mintError && (
              <p className="danger-badge mb-4 rounded-lg px-4 py-2.5 text-sm font-medium">
                {mintError}
              </p>
            )}

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-xl border border-line-strong bg-elevated p-4">
                <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-ink-muted">
                  <span>Gas (tBNB)</span>
                  <a
                    href={TBNB_FAUCET_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-emerald-accent hover:underline"
                  >
                    <span>Faucet</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
                <p className="mt-2 font-mono text-xl font-bold tabular-nums text-ink">
                  {!isConnected
                    ? "—"
                    : bnbBalance
                      ? `${(Number(bnbBalance.value) / 1e18).toFixed(4)}`
                      : "0.0000"}{" "}
                  <span className="text-sm font-medium text-ink-muted">tBNB</span>
                </p>
              </div>

              <div className="rounded-xl border border-line-strong bg-elevated p-4">
                <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-ink-muted">
                  <span>Public USDCMock</span>
                  <a
                    href={bscScanAddressUrl(ADDRESSES.usdcMock)}
                    target="_blank"
                    rel="noreferrer"
                    aria-label="View USDCMock contract on BscScan"
                    className="inline-flex items-center gap-1 font-semibold text-ink-muted transition-colors hover:text-emerald-accent hover:underline"
                  >
                    <span>BscScan</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
                <p className="mt-2 font-mono text-xl font-bold tabular-nums text-ink">
                  {!isConnected ? "—" : formatUsdc(usdcBalance)}{" "}
                  <span className="text-sm font-medium text-ink-muted">USDC</span>
                </p>
              </div>

              <div className="rounded-xl border border-line-strong bg-elevated p-4">
                <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                  Confidential cUSDC
                </p>
                <div className="mt-2">
                  {!isConnected ? (
                    <p className="font-mono text-xl font-bold text-ink-muted">—</p>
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

      {/* Final High-Contrast Light CTA Banner */}
      <section className="mx-auto max-w-4xl">
        <div className="hero-frame relative overflow-hidden rounded-2xl px-6 py-10 text-center sm:px-10">
          <CardAtmosphere tone="emerald" />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-2.5 top-2 select-none font-mono text-xs text-line-strong"
          >
            +
          </span>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-2.5 top-2 select-none font-mono text-xs text-line-strong"
          >
            +
          </span>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-2 left-2.5 select-none font-mono text-xs text-line-strong"
          >
            +
          </span>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-2 right-2.5 select-none font-mono text-xs text-line-strong"
          >
            +
          </span>

          <div className="relative z-10 mx-auto max-w-2xl">
            <p className="font-mono text-xs font-bold uppercase tracking-wider text-emerald-accent">
              Ready for Confidential On-Chain Payroll
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-ink sm:text-3xl">
              Run Encrypted Payroll Without Exposing Salaries
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-ink-secondary sm:text-base">
              Deploy or test directly on BSC Testnet with Zama FHEVM ciphertext handles, selective
              auditor ACLs, and 1:1 ERC-7984 unshielding.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3.5">
              <Link
                href="/employer"
                className="rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-accent"
              >
                <ShimmerButton
                  className="group"
                  shimmerColor="#10B981"
                  style={{
                    background: "linear-gradient(135deg, #09090B 0%, #0F172A 56%, #065F46 100%)",
                    boxShadow: "inset 0 1px 0 rgba(255, 255, 255, 0.24)",
                  }}
                >
                  <span>Open Employer Console</span>
                  <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transition-none" />
                </ShimmerButton>
              </Link>
              <Link
                href="/employee"
                className="rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-accent"
              >
                <InteractiveHoverButton accent="emerald">View My Payslip</InteractiveHoverButton>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Minimalist Footer */}
      <footer className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-4 border-t border-line-strong pt-6 pb-4 text-sm text-ink-muted">
        <div className="flex flex-wrap items-center gap-3">
          <SlipSealLogo markSize={24} />
          <span className="text-line-strong">·</span>
          <span>BNB Privacy Hackathon · Zama Confidential Onchain Finance</span>
        </div>
        <div className="flex flex-wrap items-center gap-4 font-mono text-xs font-semibold">
          <span className="inline-flex cursor-default items-center gap-2 rounded-full border border-emerald-200/70 bg-emerald-50/80 px-2.5 py-1 text-xs font-mono text-emerald-800">
            <span className="relative flex h-2 w-2 items-center justify-center">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-60 motion-reduce:hidden" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-600" />
            </span>
            <span>BSC Testnet · 97</span>
          </span>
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
        availableBalance={
          !IS_PAYROLL_DEPLOYED || !isConnected
            ? undefined
            : getDecrypted(cusdcHandle as string | undefined)
        }
        demoMode={!IS_PAYROLL_DEPLOYED || !isConnected}
        onSuccess={() => {
          refetchUsdc();
          refetchCusdc();
        }}
      />
    </div>
  );
}
