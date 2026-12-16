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
import { formatUsdc, friendlyError, isInitializedHandle } from "@/lib/format";
import { SealedValue } from "@/components/SealedValue";
import { ShieldModal } from "@/components/ShieldModal";
import { UnshieldModal } from "@/components/UnshieldModal";
import { DeploymentNotice } from "@/components/DeploymentNotice";
import { ExplorerComparisonCard } from "@/components/ExplorerComparisonBanner";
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
    <div className="space-y-6">
      {/* Dismissible Quick Testnet Setup Banner */}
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

      {/* Hero Section */}
      <section className="rounded-xl border border-line bg-surface p-6 sm:p-8">
        <div className="max-w-2xl">
          <span className="sealed-badge inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-xs text-gold">
            <Lock className="h-3 w-3" />
            <span>Powered by Zama FHEVM on BNB Chain</span>
          </span>
          <h2 className="mt-4 text-2xl font-semibold tracking-tight text-ink sm:text-4xl">
            Confidential Web3 Payroll. Sealed on BNB Chain.
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-ink-secondary sm:text-base">
            Store treasury funds and pay your team on-chain without exposing salaries or vault
            balances on BscScan. Employees unseal only their own payslips; auditors verify only
            aggregate period totals.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/employer"
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-gold px-5 text-sm font-semibold text-on-gold transition-colors hover:bg-gold-hover"
            >
              <Building2 className="h-4 w-4" />
              <span>Open Employer Console</span>
            </Link>
            <Link
              href="/employee"
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-line-strong bg-elevated px-5 text-sm font-medium text-ink transition-colors hover:border-gold/50 hover:text-gold"
            >
              <FileCheck2 className="h-4 w-4" />
              <span>View My Payslip</span>
            </Link>
          </div>
        </div>

        {/* 3-Step Flow Strip */}
        <ol className="mt-8 grid gap-4 border-t border-line pt-6 md:grid-cols-3">
          <li className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-ink">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-gold-tint font-mono text-[11px] text-gold">
                1
              </span>
              <span>Shield Treasury</span>
            </div>
            <p className="text-xs leading-relaxed text-ink-secondary">
              Wrap public USDCMock into ERC-7984 cUSDCMock (1:1) and deposit into your org vault.
            </p>
          </li>
          <li className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-ink">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-gold-tint font-mono text-[11px] text-gold">
                2
              </span>
              <span>Run Sealed Payroll</span>
            </div>
            <p className="text-xs leading-relaxed text-ink-secondary">
              Bonuses and deductions are encrypted in-browser and computed homomorphically on-chain.
            </p>
          </li>
          <li className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-ink">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-gold-tint font-mono text-[11px] text-gold">
                3
              </span>
              <span>Unseal &amp; Selective Audit</span>
            </div>
            <p className="text-xs leading-relaxed text-ink-secondary">
              Sign EIP-712 to decrypt authorized handles locally, or unshield back to USDCMock 1:1.
            </p>
          </li>
        </ol>
      </section>

      {/* Interactive Privacy Comparison Preview */}
      <ExplorerComparisonCard
        title="What BscScan sees vs. what you see"
        previewBadge="Illustrative example"
        handle="0x7a129c4e08f3d210b94a6f2e8c13d5a7901f2b88c4e03f17d9a6b0234ce804ff"
        txUrl={bscScanAddressUrl(ADDRESSES.cusdcMock)}
        txLabel="Inspect cUSDCMock"
        authorizedValue="3,200.00 cUSDC"
        roleNote="Only the recipient and Employer Admin hold ACL permission to decrypt this payslip handle."
      />

      {!IS_PAYROLL_DEPLOYED && <DeploymentNotice />}

      {/* Live Testnet Wallet & Token Setup */}
      <section className="rounded-xl border border-line bg-surface p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h3 className="text-base font-medium text-ink">Testnet wallet &amp; token controls</h3>
            <p className="mt-1 text-sm text-ink-secondary">
              Live BSC Testnet balances, quick mint faucet, and 1:1 shield / unshield wrapper actions.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleMintUsdc}
              disabled={!isConnected || minting}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-line-strong bg-elevated px-3.5 text-xs font-medium text-ink hover:border-gold/50 hover:text-gold disabled:cursor-not-allowed disabled:opacity-50"
            >
              {minting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Droplets className="h-3.5 w-3.5 text-gold" />
              )}
              <span>{minting ? "Minting…" : "Mint 10,000 USDCMock"}</span>
            </button>
            <button
              type="button"
              onClick={() => setShieldOpen(true)}
              disabled={!isConnected || wrongNetwork}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-gold px-4 text-xs font-semibold text-on-gold hover:bg-gold-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Shield className="h-3.5 w-3.5" />
              <span>Shield USDCMock</span>
            </button>
            <button
              type="button"
              onClick={() => setUnshieldOpen(true)}
              disabled={!isConnected || wrongNetwork}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-line-strong bg-elevated px-3.5 text-xs font-medium text-ink hover:border-gold/50 hover:text-gold disabled:cursor-not-allowed disabled:opacity-50"
            >
              <ArrowDownToLine className="h-3.5 w-3.5" />
              <span>Unshield</span>
            </button>
          </div>
        </div>

        {mintError && (
          <p className="mt-3 rounded-lg border border-danger-text/30 bg-danger-bg px-3 py-2 text-xs text-danger-text">
            {mintError}
          </p>
        )}

        <div className="mt-5 grid gap-4 md:grid-cols-3">
          <div className="rounded-xl border border-line bg-muted-surface p-4">
            <div className="flex items-center justify-between text-xs">
              <span className="uppercase tracking-wider text-ink-muted">Gas (tBNB)</span>
              <a
                href={TBNB_FAUCET_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-gold hover:underline"
              >
                <span>Faucet</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
            <p className="mt-2 font-mono text-xl font-semibold tabular-nums text-ink">
              {!isConnected
                ? "—"
                : bnbBalance
                  ? `${(Number(bnbBalance.value) / 1e18).toFixed(4)} tBNB`
                  : "0.0000 tBNB"}
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              {wrongNetwork
                ? "Switch network to BSC Testnet (97)."
                : "Required for testnet gas fees."}
            </p>
          </div>

          <div className="rounded-xl border border-line bg-muted-surface p-4">
            <div className="flex items-center justify-between text-xs">
              <span className="uppercase tracking-wider text-ink-muted">Public USDCMock</span>
              <a
                href={bscScanAddressUrl(ADDRESSES.usdcMock)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-ink-secondary hover:text-gold"
              >
                <span>Contract</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
            <p className="mt-2 font-mono text-xl font-semibold tabular-nums text-ink">
              {!isConnected ? "—" : `${formatUsdc(usdcBalance)} USDC`}
            </p>
            <p className="mt-1 text-xs text-ink-muted">Plaintext ERC-20 balance on BscScan.</p>
          </div>

          <div className="rounded-xl border border-line bg-muted-surface p-4">
            <div className="flex items-center justify-between text-xs">
              <span className="uppercase tracking-wider text-ink-muted">Confidential cUSDC</span>
              <span className="sealed-badge inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium">
                <Lock className="h-2.5 w-2.5" />
                <span>euint64</span>
              </span>
            </div>
            <div className="mt-2">
              {!isConnected ? (
                <p className="font-mono text-xl font-semibold text-ink-muted">—</p>
              ) : (
                <SealedValue
                  handle={cusdcHandle as string | undefined}
                  contractAddress={ADDRESSES.cusdcMock}
                  size="sm"
                  uninitializedLabel="Empty"
                />
              )}
            </div>
            <p className="mt-1 text-xs text-ink-muted">Decrypted locally via EIP-712 permit.</p>
          </div>
        </div>
      </section>

      {/* Role Switcher */}
      <section>
        <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
          Role Workspaces
        </h3>
        <div className="mt-3 grid gap-4 md:grid-cols-3">
          <Link
            href="/employer"
            className="group rounded-xl border border-line bg-surface p-5 transition-colors hover:border-gold/40 hover:bg-elevated"
          >
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-gold/25 bg-gold-tint text-gold">
              <Building2 className="h-4 w-4" />
            </span>
            <h4 className="mt-4 text-base font-medium text-ink group-hover:text-gold">
              Employer Admin
            </h4>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
              Fund the confidential vault, manage encrypted team salaries, run batch payroll, and
              control auditor access.
            </p>
            <p className="mt-4 font-mono text-[11px] text-ink-muted">
              ACL: Vault, salaries, payslips, totals
            </p>
          </Link>

          <Link
            href="/employee"
            className="group rounded-xl border border-line bg-surface p-5 transition-colors hover:border-gold/40 hover:bg-elevated"
          >
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-unsealed-border bg-unsealed-bg text-unsealed-text">
              <FileCheck2 className="h-4 w-4" />
            </span>
            <h4 className="mt-4 text-base font-medium text-ink group-hover:text-gold">
              Employee
            </h4>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
              Unseal your own payslips locally and withdraw cUSDCMock to public USDCMock using the
              2-step tracker.
            </p>
            <p className="mt-4 font-mono text-[11px] text-ink-muted">
              ACL: Own salary &amp; payslips only
            </p>
          </Link>

          <Link
            href="/auditor"
            className="group rounded-xl border border-line bg-surface p-5 transition-colors hover:border-gold/40 hover:bg-elevated"
          >
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-pending-text/30 bg-pending-bg text-pending-text">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <h4 className="mt-4 text-base font-medium text-ink group-hover:text-gold">
              Auditor
            </h4>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
              Verify period aggregate payroll totals while individual salaries remain sealed by
              on-chain ACL rules.
            </p>
            <p className="mt-4 font-mono text-[11px] text-ink-muted">
              ACL: Period aggregates only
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
