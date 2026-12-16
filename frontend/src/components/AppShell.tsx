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
  { href: "/employer", label: "Employer", roleLabel: "Employer Admin", icon: Building2 },
  { href: "/employee", label: "Employee", roleLabel: "Employee Portal", icon: FileCheck2 },
  { href: "/auditor", label: "Auditor", roleLabel: "Selective Auditor", icon: ShieldCheck },
] as const;

function SealMark() {
  return (
    <svg
      width="32"
      height="32"
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="32" height="32" rx="9" fill="#F0B90B" />
      <path
        d="M8.5 11.5H23.5V20.5C23.5 21.6046 22.6046 22.5 21.5 22.5H10.5C9.39543 22.5 8.5 21.6046 8.5 20.5V11.5Z"
        stroke="#0B0F17"
        strokeWidth="1.9"
      />
      <path d="M8.5 12L16 16.5L23.5 12" stroke="#0B0F17" strokeWidth="1.9" strokeLinejoin="round" />
      <circle cx="16" cy="16.2" r="2.7" fill="#0B0F17" stroke="#F0B90B" strokeWidth="1" />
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

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-muted-surface">
      <div>
        <Link
          href="/"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-3 px-5 py-5"
        >
          <SealMark />
          <div className="leading-tight">
            <p className="text-base font-semibold tracking-tight text-ink">SlipSeal</p>
            <p className="text-xs text-ink-muted">Obsidian Vault</p>
          </div>
        </Link>

        {/* Active role indicator */}
        <div className="mx-3 mb-3 rounded-lg border border-line bg-surface px-3 py-2.5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
            Active Role
          </p>
          <p className="mt-0.5 text-sm font-medium text-gold">{activeItem.roleLabel}</p>
        </div>

        <nav className="mt-1 space-y-1 px-3" aria-label="Main navigation">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors",
                  active
                    ? "border border-gold/25 bg-gold-tint text-gold"
                    : "border border-transparent text-ink-secondary hover:bg-elevated hover:text-ink",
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
        <div className="rounded-lg border border-line bg-surface p-3">
          <div className="flex items-center gap-2 text-xs font-medium text-ink">
            <Lock className="h-3.5 w-3.5 text-unsealed-text" />
            <span>In-memory decryption</span>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-ink-muted">
            Plaintext stays only in session memory and clears automatically on disconnect.
          </p>
        </div>

        <div className="space-y-1.5 text-xs text-ink-secondary">
          <a
            href={bscScanAddressUrl(ADDRESSES.cusdcMock)}
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-between rounded px-1 py-0.5 transition-colors hover:text-gold"
          >
            <span className="font-mono">cUSDCMock</span>
            <ExternalLink className="h-3 w-3" />
          </a>
          {IS_PAYROLL_DEPLOYED && (
            <a
              href={bscScanAddressUrl(ADDRESSES.payroll)}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-between rounded px-1 py-0.5 transition-colors hover:text-gold"
            >
              <span className="font-mono">SlipSealPayroll</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-canvas text-ink">
      {/* Desktop sidebar (240px fixed) */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 border-r border-line bg-muted-surface lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 border-r border-line bg-muted-surface">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close menu"
              className="absolute right-3 top-4 rounded-lg p-1.5 text-ink-secondary hover:bg-elevated hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      <div className="flex min-h-screen flex-col lg:pl-60">
        {/* Top utility bar (64px) */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-line bg-canvas/90 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg border border-line bg-surface p-2 text-ink-secondary hover:bg-elevated hover:text-ink lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div>
              <h1 className="text-sm font-semibold text-ink sm:text-base">{activeItem.label}</h1>
              <p className="hidden font-mono text-[11px] text-ink-muted sm:block">
                BNB Smart Chain Testnet · Chain ID 97
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {wrongNetwork ? (
              <button
                type="button"
                onClick={() => switchChain({ chainId: BSC_TESTNET_CHAIN_ID })}
                disabled={isSwitching}
                className="inline-flex h-10 items-center gap-1.5 rounded-full border border-danger-text/30 bg-danger-bg px-3.5 text-xs font-medium text-danger-text transition-colors hover:bg-danger-text/20"
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                <span>{isSwitching ? "Switching…" : "Switch Network"}</span>
              </button>
            ) : (
              <span className="hidden h-9 items-center gap-2 rounded-full border border-unsealed-border bg-unsealed-bg px-3 text-xs font-medium text-unsealed-text sm:inline-flex">
                <span className="h-1.5 w-1.5 rounded-full bg-unsealed-text" />
                <span>BSC Testnet · 97</span>
              </span>
            )}

            {isConnected && (
              <span className="hidden h-9 items-center gap-1.5 rounded-full border border-line bg-surface px-3 font-mono text-xs tabular-nums text-ink-secondary md:inline-flex">
                <Fuel className="h-3.5 w-3.5 text-gold" />
                <span>
                  {bnbBalance ? (Number(bnbBalance.value) / 1e18).toFixed(4) : "0.0000"} tBNB
                </span>
              </span>
            )}

            {isConnected && address ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setWalletMenuOpen((o) => !o)}
                  className="inline-flex h-10 items-center gap-2 rounded-lg border border-line-strong bg-surface px-3.5 text-xs font-medium text-ink transition-colors hover:bg-elevated"
                >
                  <Wallet className="h-3.5 w-3.5 text-gold" />
                  <span className="font-mono">{shortHex(address, 6, 4)}</span>
                </button>

                {walletMenuOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-10"
                      onClick={() => setWalletMenuOpen(false)}
                      aria-hidden="true"
                    />
                    <div className="absolute right-0 z-20 mt-2 w-60 rounded-xl border border-line-strong bg-elevated p-2">
                      <div className="border-b border-line px-2.5 pb-2.5 pt-1.5">
                        <p className="text-[11px] uppercase tracking-wider text-ink-muted">
                          Connected wallet
                        </p>
                        <p className="mt-1 font-mono text-xs font-medium text-ink">
                          {shortHex(address, 8, 6)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleCopy}
                        className="mt-1 flex h-9 w-full items-center gap-2 rounded-lg px-2.5 text-xs text-ink-secondary hover:bg-surface hover:text-ink"
                      >
                        {copied ? (
                          <Check className="h-3.5 w-3.5 text-unsealed-text" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        <span>{copied ? "Copied address" : "Copy address"}</span>
                      </button>
                      <a
                        href={bscScanAddressUrl(address)}
                        target="_blank"
                        rel="noreferrer"
                        className="flex h-9 w-full items-center gap-2 rounded-lg px-2.5 text-xs text-ink-secondary hover:bg-surface hover:text-ink"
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
                        className="flex h-9 w-full items-center gap-2 rounded-lg px-2.5 text-xs text-ink-secondary hover:bg-surface hover:text-ink"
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
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-gold px-4 text-xs font-semibold text-on-gold transition-colors hover:bg-gold-hover disabled:opacity-60"
              >
                <Wallet className="h-3.5 w-3.5" />
                <span>{isConnecting ? "Connecting…" : "Connect Wallet"}</span>
              </button>
            )}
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
