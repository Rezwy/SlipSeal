"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  useAccount,
  useConnect,
  useDisconnect,
  useSwitchChain,
} from "wagmi";
import {
  AlertTriangle,
  Building2,
  Check,
  Copy,
  ExternalLink,
  FileCheck2,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  ShieldCheck,
  Wallet,
  X,
} from "lucide-react";
import {
  ADDRESSES,
  BSC_TESTNET_CHAIN_ID,
  IS_PAYROLL_DEPLOYED,
  bscScanAddressUrl,
} from "@/lib/contracts";
import { shortHex } from "@/lib/format";
import { useSessionPrivacy } from "@/lib/session-decrypt";
import { ExplorerComparisonBanner } from "./ExplorerComparisonBanner";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/", label: "Overview", icon: LayoutDashboard },
  { href: "/employer", label: "Employer", icon: Building2 },
  { href: "/employee", label: "Employee", icon: FileCheck2 },
  { href: "/auditor", label: "Auditor", icon: ShieldCheck },
] as const;

function SealMark() {
  return (
    <svg
      width="28"
      height="28"
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="28" height="28" rx="8" fill="#0B6B4F" />
      <path
        d="M8 10.5H20V18.5C20 19.6046 19.1046 20.5 18 20.5H10C8.89543 20.5 8 19.6046 8 18.5V10.5Z"
        stroke="#FFFFFF"
        strokeWidth="1.6"
      />
      <path d="M8 11L14 15L20 11" stroke="#FFFFFF" strokeWidth="1.6" strokeLinejoin="round" />
      <circle cx="14" cy="14.5" r="2.2" fill="#E4D2A4" stroke="#0B6B4F" strokeWidth="0.9" />
    </svg>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { address, isConnected, chainId } = useAccount();
  const { connect, connectors, isPending: isConnecting } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChain, isPending: isSwitching } = useSwitchChain();
  const { clearAll } = useSessionPrivacy();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [walletMenuOpen, setWalletMenuOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const wrongNetwork = isConnected && chainId !== BSC_TESTNET_CHAIN_ID;
  const activeItem =
    NAV_ITEMS.find((item) =>
      item.href === "/" ? pathname === "/" : pathname.startsWith(item.href),
    ) ?? NAV_ITEMS[0];

  const handleCopy = async () => {
    if (!address) return;
    await navigator.clipboard.writeText(address);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleConnect = () => {
    const connector = connectors[0];
    if (connector) {
      connect({ connector });
    }
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between">
      <div>
        <Link
          href="/"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-2.5 px-5 py-5"
        >
          <SealMark />
          <div className="leading-tight">
            <p className="text-base font-semibold tracking-tight text-ink">SlipSeal</p>
            <p className="text-xs text-ink-muted">Confidential payroll</p>
          </div>
        </Link>

        <nav className="mt-2 space-y-1 px-3" aria-label="Main navigation">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-seal-soft text-seal"
                    : "text-ink-muted hover:bg-surface-subtle hover:text-ink",
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="space-y-3 border-t border-line p-4">
        <div className="rounded-lg bg-surface-subtle p-3">
          <div className="flex items-center gap-2 text-xs font-medium text-ink">
            <Lock className="h-3.5 w-3.5 text-seal" />
            <span>In-memory decryption</span>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-ink-muted">
            Unsealed salaries live only in session memory and clear on disconnect.
          </p>
        </div>

        <div className="space-y-1 text-xs text-ink-muted">
          <a
            href={bscScanAddressUrl(ADDRESSES.cusdcMock)}
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-between rounded px-1 py-0.5 hover:text-ink"
          >
            <span>cUSDCMock</span>
            <ExternalLink className="h-3 w-3" />
          </a>
          {IS_PAYROLL_DEPLOYED && (
            <a
              href={bscScanAddressUrl(ADDRESSES.payroll)}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-between rounded px-1 py-0.5 hover:text-ink"
            >
              <span>SlipSealPayroll</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-canvas">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 border-r border-line bg-surface lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-ink/30"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 border-r border-line bg-surface">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close menu"
              className="absolute right-3 top-4 rounded-md p-1.5 text-ink-muted hover:bg-surface-subtle hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      <div className="flex min-h-screen flex-col lg:pl-60">
        {/* Top bar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-line bg-surface/95 px-4 backdrop-blur sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg border border-line p-2 text-ink-muted hover:bg-surface-subtle lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div>
              <h1 className="text-sm font-semibold text-ink sm:text-base">{activeItem.label}</h1>
              <p className="hidden text-xs text-ink-muted sm:block">
                BNB Smart Chain Testnet (Chain ID 97)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {wrongNetwork ? (
              <button
                type="button"
                onClick={() => switchChain({ chainId: BSC_TESTNET_CHAIN_ID })}
                disabled={isSwitching}
                className="inline-flex items-center gap-1.5 rounded-lg border border-danger/30 bg-danger-soft px-3 py-1.5 text-xs font-medium text-danger hover:bg-danger/10"
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                <span>{isSwitching ? "Switching…" : "Switch to BSC Testnet"}</span>
              </button>
            ) : (
              <span className="hidden items-center gap-1.5 rounded-lg border border-line bg-surface-subtle px-2.5 py-1.5 text-xs font-medium text-ink-muted sm:inline-flex">
                <span className="h-2 w-2 rounded-full bg-seal" />
                <span>BSC Testnet</span>
              </span>
            )}

            {isConnected && address ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setWalletMenuOpen((o) => !o)}
                  className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:border-line-strong"
                >
                  <Wallet className="h-3.5 w-3.5 text-seal" />
                  <span className="font-mono">{shortHex(address, 6, 4)}</span>
                </button>

                {walletMenuOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-10"
                      onClick={() => setWalletMenuOpen(false)}
                      aria-hidden="true"
                    />
                    <div className="absolute right-0 z-20 mt-2 w-56 rounded-xl border border-line bg-surface p-2 shadow-sm">
                      <div className="border-b border-line px-2.5 pb-2 pt-1">
                        <p className="text-xs text-ink-muted">Connected wallet</p>
                        <p className="mt-0.5 font-mono text-xs font-medium text-ink">
                          {shortHex(address, 8, 6)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleCopy}
                        className="mt-1 flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-ink hover:bg-surface-subtle"
                      >
                        {copied ? (
                          <Check className="h-3.5 w-3.5 text-seal" />
                        ) : (
                          <Copy className="h-3.5 w-3.5 text-ink-muted" />
                        )}
                        <span>{copied ? "Copied address" : "Copy address"}</span>
                      </button>
                      <a
                        href={bscScanAddressUrl(address)}
                        target="_blank"
                        rel="noreferrer"
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-ink hover:bg-surface-subtle"
                      >
                        <ExternalLink className="h-3.5 w-3.5 text-ink-muted" />
                        <span>View on BscScan</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          clearAll();
                          setWalletMenuOpen(false);
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-ink hover:bg-surface-subtle"
                      >
                        <Lock className="h-3.5 w-3.5 text-ink-muted" />
                        <span>Clear local decrypts</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          clearAll();
                          disconnect();
                          setWalletMenuOpen(false);
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-danger hover:bg-danger-soft"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        <span>Disconnect</span>
                      </button>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={handleConnect}
                disabled={isConnecting}
                className="inline-flex items-center gap-2 rounded-lg bg-seal px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-seal-hover disabled:opacity-60"
              >
                <Wallet className="h-3.5 w-3.5" />
                <span>{isConnecting ? "Connecting…" : "Connect wallet"}</span>
              </button>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <ExplorerComparisonBanner />
          {children}
        </main>
      </div>
    </div>
  );
}
