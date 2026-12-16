"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  useAccount,
  useBalance,
  useConnect,
  useDisconnect,
  useSwitchChain,
} from "wagmi";
import {
  AlertTriangle,
  Building2,
  Check,
  ChevronRight,
  Copy,
  ExternalLink,
  FileCheck2,
  Fuel,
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
  { href: "/", label: "Overview", roleLabel: "Privacy Demo", icon: LayoutDashboard },
  { href: "/employer", label: "Employer Console", roleLabel: "Admin Panel", icon: Building2 },
  { href: "/employee", label: "Employee Vault", roleLabel: "Employee Portal", icon: FileCheck2 },
  { href: "/auditor", label: "Auditor View", roleLabel: "Selective Auditor", icon: ShieldCheck },
] as const;

export function SealShieldMark({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M16 3L27 7.5V15.5C27 22.1 22.3 27.6 16 29.5C9.7 27.6 5 22.1 5 15.5V7.5L16 3Z"
        fill="#09090B"
      />
      <rect x="12.2" y="14.5" width="7.6" height="6.2" rx="1.2" fill="#FFFFFF" />
      <path
        d="M13.6 14.5V12.8C13.6 11.4745 14.6745 10.4 16 10.4C17.3255 10.4 18.4 11.4745 18.4 12.8V14.5"
        stroke="#FFFFFF"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      <circle cx="16" cy="17.6" r="1.15" fill="#10B981" />
    </svg>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isLanding = pathname === "/";

  const { address, isConnected, chainId } = useAccount();
  const { connect, connectors, isPending: isConnecting } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChain, isPending: isSwitching } = useSwitchChain();
  const { clearAll } = useSessionPrivacy();

  const { data: bnbBalance } = useBalance({
    address,
    chainId: BSC_TESTNET_CHAIN_ID,
    query: { enabled: Boolean(address) },
  });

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

  const walletControl =
    isConnected && address ? (
      <div className="relative">
        <button
          type="button"
          onClick={() => setWalletMenuOpen((o) => !o)}
          className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-surface px-3 text-xs font-medium text-ink transition-colors hover:bg-muted-surface"
        >
          <Wallet className="h-3.5 w-3.5 text-ink-secondary" />
          <span className="font-mono">{shortHex(address, 6, 4)}</span>
        </button>

        {walletMenuOpen && (
          <>
            <div
              className="fixed inset-0 z-10"
              onClick={() => setWalletMenuOpen(false)}
              aria-hidden="true"
            />
            <div className="absolute right-0 z-20 mt-2 w-60 rounded-xl border border-line bg-surface p-2 shadow-sm">
              <div className="border-b border-line px-2.5 pb-2.5 pt-1.5">
                <p className="text-[11px] uppercase tracking-wider text-ink-muted">Connected</p>
                <p className="mt-1 font-mono text-xs font-medium text-ink">
                  {shortHex(address, 8, 6)}
                </p>
              </div>
              <button
                type="button"
                onClick={handleCopy}
                className="mt-1 flex h-9 w-full items-center gap-2 rounded-lg px-2.5 text-xs text-ink-secondary hover:bg-muted-surface hover:text-ink"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-accent" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{copied ? "Copied address" : "Copy address"}</span>
              </button>
              <a
                href={bscScanAddressUrl(address)}
                target="_blank"
                rel="noreferrer"
                className="flex h-9 w-full items-center gap-2 rounded-lg px-2.5 text-xs text-ink-secondary hover:bg-muted-surface hover:text-ink"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>View on BscScan</span>
              </a>
              <button
                type="button"
                onClick={() => {
                  clearAll();
                  setWalletMenuOpen(false);
                }}
                className="flex h-9 w-full items-center gap-2 rounded-lg px-2.5 text-xs text-ink-secondary hover:bg-muted-surface hover:text-ink"
              >
                <Lock className="h-3.5 w-3.5" />
                <span>Clear local decrypts</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  clearAll();
                  disconnect();
                  setWalletMenuOpen(false);
                }}
                className="flex h-9 w-full items-center gap-2 rounded-lg px-2.5 text-xs text-danger-text hover:bg-danger-bg"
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
        className={cn(
          "inline-flex h-9 items-center gap-2 rounded-lg px-3.5 text-xs font-medium transition-colors disabled:opacity-60",
          isLanding
            ? "border border-line bg-surface text-ink hover:bg-muted-surface"
            : "bg-cta text-cta-text hover:bg-cta-hover",
        )}
      >
        <Wallet className="h-3.5 w-3.5" />
        <span>{isConnecting ? "Connecting…" : "Connect Wallet"}</span>
      </button>
    );

  // Full-bleed Landing Layout (Solid Pure White + subtle hairline grid)
  if (isLanding) {
    return (
      <div className="light-grid min-h-screen text-ink">
        <header className="sticky top-0 z-30 border-b border-line bg-canvas/90 backdrop-blur-md">
          <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-8">
              <Link href="/" className="flex items-center gap-2.5">
                <SealShieldMark size={26} />
                <span className="text-base font-semibold tracking-tight text-ink">SlipSeal</span>
              </Link>

              <nav className="hidden items-center gap-6 text-sm text-ink-secondary sm:flex">
                <Link href="/employer" className="transition-colors hover:text-ink">
                  Employer
                </Link>
                <Link href="/employee" className="transition-colors hover:text-ink">
                  Employee
                </Link>
                <Link href="/auditor" className="transition-colors hover:text-ink">
                  Auditor
                </Link>
              </nav>
            </div>

            <div className="flex items-center gap-2.5">
              {wrongNetwork ? (
                <button
                  type="button"
                  onClick={() => switchChain({ chainId: BSC_TESTNET_CHAIN_ID })}
                  disabled={isSwitching}
                  className="danger-badge inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-medium"
                >
                  <AlertTriangle className="h-3.5 w-3.5" />
                  <span>{isSwitching ? "Switching…" : "Switch Network"}</span>
                </button>
              ) : (
                <span className="unsealed-badge hidden h-9 items-center gap-2 rounded-full px-3.5 text-xs font-medium sm:inline-flex">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-beam" />
                  <span>BSC Testnet · 97</span>
                </span>
              )}
              {walletControl}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1200px] px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
          <ExplorerComparisonBanner />
          {children}
        </main>
      </div>
    );
  }

  // Dashboard App Shell (240px sidebar #FAFAFA / #F4F4F5)
  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-elevated">
      <div>
        <Link
          href="/"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-3 px-5 py-5"
        >
          <SealShieldMark size={28} />
          <div className="leading-tight">
            <p className="text-base font-semibold tracking-tight text-ink">SlipSeal</p>
            <p className="text-[11px] text-ink-muted">Confidential Treasury</p>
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
                  "flex h-10 items-center justify-between rounded-lg px-3 text-sm font-medium transition-colors",
                  active
                    ? "border border-line bg-surface text-ink shadow-[inset_2.5px_0_0_#059669]"
                    : "border border-transparent text-ink-secondary hover:bg-muted-surface hover:text-ink",
                )}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0",
                      active ? "text-emerald-accent" : "text-ink-muted",
                    )}
                  />
                  <span>{label}</span>
                </span>
                {active && <span className="h-1.5 w-1.5 rounded-full bg-emerald-beam" />}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="space-y-3 border-t border-line p-4">
        <div className="space-y-1 text-xs text-ink-muted">
          <a
            href={bscScanAddressUrl(ADDRESSES.cusdcMock)}
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-between rounded-md px-2 py-1 hover:bg-muted-surface hover:text-ink"
          >
            <span className="font-mono">cUSDCMock</span>
            <ExternalLink className="h-3 w-3" />
          </a>
          {IS_PAYROLL_DEPLOYED && (
            <a
              href={bscScanAddressUrl(ADDRESSES.payroll)}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-between rounded-md px-2 py-1 hover:bg-muted-surface hover:text-ink"
            >
              <span className="font-mono">SlipSealPayroll</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>

        <div className="flex items-center gap-2.5 rounded-lg border border-line bg-surface px-3 py-2.5">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-cta font-mono text-[11px] font-semibold text-cta-text">
            {activeItem.label.slice(0, 1)}
          </span>
          <div className="min-w-0 leading-tight">
            <p className="truncate text-xs font-medium text-ink">{activeItem.roleLabel}</p>
            <p className="text-[11px] text-emerald-accent">In-memory decrypt</p>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 border-r border-line bg-elevated lg:block">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-ink/25 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 border-r border-line bg-elevated">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close menu"
              className="absolute right-3 top-4 rounded-lg p-1.5 text-ink-secondary hover:bg-muted-surface hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      <div className="flex min-h-screen flex-col lg:pl-60">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-line bg-canvas/95 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg border border-line bg-surface p-2 text-ink-secondary hover:bg-muted-surface hover:text-ink lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2 text-sm">
              <span className="font-semibold text-ink">{activeItem.label}</span>
              <ChevronRight className="h-3.5 w-3.5 text-ink-muted" />
              <span className="hidden text-xs text-ink-muted sm:inline">
                {IS_PAYROLL_DEPLOYED ? "Live BSC Testnet" : "Interactive Preview"}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {wrongNetwork ? (
              <button
                type="button"
                onClick={() => switchChain({ chainId: BSC_TESTNET_CHAIN_ID })}
                disabled={isSwitching}
                className="danger-badge inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-medium"
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                <span>{isSwitching ? "Switching…" : "Switch Network"}</span>
              </button>
            ) : (
              <span className="unsealed-badge hidden h-9 items-center gap-2 rounded-full px-3 text-xs font-medium sm:inline-flex">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-beam" />
                <span>BSC Testnet · 97</span>
              </span>
            )}

            {isConnected && (
              <span className="hidden h-9 items-center gap-1.5 rounded-full border border-line bg-elevated px-3 font-mono text-xs tabular-nums text-ink-secondary md:inline-flex">
                <Fuel className="h-3.5 w-3.5 text-emerald-accent" />
                <span>
                  {bnbBalance ? (Number(bnbBalance.value) / 1e18).toFixed(4) : "0.0000"} tBNB
                </span>
              </span>
            )}

            {walletControl}
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <ExplorerComparisonBanner />
          {children}
        </main>
      </div>
    </div>
  );
}
