"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  useAccount,
  useBalance,
  useDisconnect,
  useSwitchChain,
} from "wagmi";
import {
  AlertTriangle,
  Check,
  ChevronRight,
  Copy,
  ExternalLink,
  Fuel,
  Lock,
  LogOut,
  Menu,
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
import { useWalletPrompt } from "@/components/WalletPrompt";
import { NetworkDropdown } from "@/components/NetworkDropdown";
import { ExplorerComparisonBanner } from "./ExplorerComparisonBanner";
import {
  CipherSplitIcon,
  DiamondKeyholeIcon,
  SealedLedgerIcon,
  TeamLedgerIcon,
} from "./SlipSealIcons";
import { SlipSealLogo } from "./SlipSealLogo";
import { Button } from "./ui/button";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/", label: "Overview", roleLabel: "Privacy Demo", icon: CipherSplitIcon },
  { href: "/employer", label: "Employer Console", roleLabel: "Admin Panel", icon: TeamLedgerIcon },
  { href: "/employee", label: "Employee Vault", roleLabel: "Employee Portal", icon: SealedLedgerIcon },
  { href: "/auditor", label: "Auditor View", roleLabel: "Selective Auditor", icon: DiamondKeyholeIcon },
] as const;

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isLanding = pathname === "/";

  const { address, isConnected, chainId } = useAccount();
  const { disconnect } = useDisconnect();
  const { switchChain, isPending: isSwitching } = useSwitchChain();
  const { clearAll } = useSessionPrivacy();
  const { connectOrPrompt, isConnecting } = useWalletPrompt();

  const { data: bnbBalance } = useBalance({
    address,
    chainId: BSC_TESTNET_CHAIN_ID,
    query: { enabled: Boolean(address) },
  });

  const [mobileOpenPath, setMobileOpenPath] = useState<string | null>(null);
  const [landingMenuOpenPath, setLandingMenuOpenPath] = useState<string | null>(null);
  const [walletMenuOpenPath, setWalletMenuOpenPath] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const walletMenuRef = useRef<HTMLDivElement>(null);

  const mobileOpen = mobileOpenPath === pathname;
  const landingMenuOpen = landingMenuOpenPath === pathname;
  const walletMenuOpen = walletMenuOpenPath === pathname;

  const setMobileOpen = (value: boolean | ((prev: boolean) => boolean)) => {
    setMobileOpenPath((curr) => {
      const prev = curr === pathname;
      const next = typeof value === "function" ? value(prev) : value;
      return next ? pathname : null;
    });
  };
  const setLandingMenuOpen = (value: boolean | ((prev: boolean) => boolean)) => {
    setLandingMenuOpenPath((curr) => {
      const prev = curr === pathname;
      const next = typeof value === "function" ? value(prev) : value;
      return next ? pathname : null;
    });
  };
  const setWalletMenuOpen = (value: boolean | ((prev: boolean) => boolean)) => {
    setWalletMenuOpenPath((curr) => {
      const prev = curr === pathname;
      const next = typeof value === "function" ? value(prev) : value;
      return next ? pathname : null;
    });
  };

  useEffect(() => {
    if (!walletMenuOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (walletMenuRef.current && !walletMenuRef.current.contains(event.target as Node)) {
        setWalletMenuOpenPath(null);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setWalletMenuOpenPath(null);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [walletMenuOpen]);

  useEffect(() => {
    if (!landingMenuOpen && !mobileOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setLandingMenuOpenPath(null);
        setMobileOpenPath(null);
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [landingMenuOpen, mobileOpen]);

  const wrongNetwork = isConnected && chainId !== BSC_TESTNET_CHAIN_ID;
  const isLiveMode = IS_PAYROLL_DEPLOYED && isConnected && !wrongNetwork;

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
    connectOrPrompt();
  };

  const walletControl =
    isConnected && address ? (
      <div ref={walletMenuRef} className="relative">
        <Button
          variant="outline"
          size="sm"
          onClick={() => setWalletMenuOpen((o) => !o)}
          aria-expanded={walletMenuOpen}
          aria-haspopup="menu"
          className="h-9 gap-1.5 px-2.5 font-mono text-xs sm:h-10 sm:gap-2 sm:px-3.5 sm:text-[13px]"
        >
          <Wallet className="h-4 w-4 text-ink-secondary" />
          <span>{shortHex(address, 5, 4)}</span>
        </Button>

        {walletMenuOpen && (
          <div
            role="menu"
            className="absolute right-0 z-40 mt-2 w-64 rounded-xl border border-neutral-200 bg-white p-2 shadow-xl"
          >
            <div className="border-b border-line px-3 pb-2.5 pt-1.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Connected Wallet
              </p>
              <p className="mt-1 font-mono text-sm font-semibold text-ink">
                {shortHex(address, 8, 6)}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className="mt-1 flex h-9 w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 text-sm font-medium text-ink-secondary hover:bg-muted-surface hover:text-ink"
            >
              {copied ? (
                <Check className="h-4 w-4 text-emerald-accent" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
              <span>{copied ? "Copied address" : "Copy address"}</span>
            </button>
            <a
              href={bscScanAddressUrl(address)}
              target="_blank"
              rel="noreferrer"
              className="flex h-9 w-full items-center gap-2.5 rounded-lg px-3 text-sm font-medium text-ink-secondary hover:bg-muted-surface hover:text-ink"
            >
              <ExternalLink className="h-4 w-4" />
              <span>View on BscScan</span>
            </a>
            <button
              type="button"
              onClick={() => {
                clearAll();
                setWalletMenuOpen(false);
              }}
              className="flex h-9 w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 text-sm font-medium text-ink-secondary hover:bg-muted-surface hover:text-ink"
            >
              <Lock className="h-4 w-4" />
              <span>Clear local decrypts</span>
            </button>
            <button
              type="button"
              onClick={() => {
                clearAll();
                disconnect();
                setWalletMenuOpen(false);
              }}
              className="flex h-9 w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 text-sm font-semibold text-danger-text hover:bg-danger-bg"
            >
              <LogOut className="h-4 w-4" />
              <span>Disconnect</span>
            </button>
          </div>
        )}
      </div>
    ) : (
      <Button
        variant={isLanding ? "outline" : "default"}
        size="sm"
        onClick={handleConnect}
        disabled={isConnecting}
        className="h-9 whitespace-nowrap px-3 text-xs sm:h-10 sm:px-4 sm:text-sm"
      >
        <Wallet className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
        <span>{isConnecting ? "Connecting…" : "Connect Wallet"}</span>
      </Button>
    );

  const networkIndicator = wrongNetwork ? (
    <Button
      variant="destructive"
      size="sm"
      onClick={() => switchChain({ chainId: BSC_TESTNET_CHAIN_ID })}
      disabled={isSwitching}
      className="h-9 sm:h-10"
    >
      <AlertTriangle className="h-4 w-4" />
      <span>{isSwitching ? "Switching…" : "Switch Network"}</span>
    </Button>
  ) : (
    <NetworkDropdown className="hidden md:block" />
  );

  // Full-bleed Landing Layout (Solid Pure White + radial-masked hairline grid)
  if (isLanding) {
    return (
      <div className="relative min-h-screen bg-canvas text-ink">
        <div
          aria-hidden="true"
          className="light-grid-pattern pointer-events-none absolute inset-x-0 top-0 h-[760px] [mask-image:radial-gradient(ellipse_at_center,black_45%,transparent_85%)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[460px] bg-[radial-gradient(ellipse_55%_45%_at_50%_0%,rgba(16,185,129,0.08),transparent_72%)]"
        />

        <header className="sticky top-0 z-30 border-b border-neutral-200/80 bg-white/85 backdrop-blur-md">
          <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <Link href="/" className="flex shrink-0 items-center">
              <SlipSealLogo markSize={30} />
            </Link>

            <nav
              aria-label="Landing navigation"
              className="hidden items-center gap-5 text-sm font-semibold text-ink-secondary lg:flex"
            >
              <a href="#how-it-works" className="transition-colors hover:text-ink">
                How It Works
              </a>
              <a href="#architecture" className="transition-colors hover:text-ink">
                Architecture
              </a>
              <a href="#security" className="transition-colors hover:text-ink">
                Security
              </a>
              <a
                href="https://docs.zama.org/protocol"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 transition-colors hover:text-ink"
              >
                <span>Docs</span>
                <ExternalLink className="h-3.5 w-3.5 text-ink-muted" />
              </a>
            </nav>

            <div className="flex shrink-0 items-center gap-2">
              {wrongNetwork ? (
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => switchChain({ chainId: BSC_TESTNET_CHAIN_ID })}
                  disabled={isSwitching}
                >
                  <AlertTriangle className="h-4 w-4" />
                  <span>{isSwitching ? "Switching…" : "Switch Network"}</span>
                </Button>
              ) : (
                <NetworkDropdown className="hidden lg:block" />
              )}

              <Link href="/employee" className="hidden sm:inline-flex">
                <Button
                  variant="outline"
                  size="sm"
                  className="whitespace-nowrap border-neutral-300 hover:border-neutral-900 hover:bg-neutral-50"
                >
                  View Payslip
                </Button>
              </Link>

              <Link href="/employer">
                <Button variant="default" size="sm" className="whitespace-nowrap px-3 sm:px-3.5">
                  Launch Console
                </Button>
              </Link>

              {isConnected && walletControl}

              <button
                type="button"
                onClick={() => setLandingMenuOpen((open) => !open)}
                aria-expanded={landingMenuOpen}
                aria-controls="landing-mobile-menu"
                aria-label={landingMenuOpen ? "Close navigation menu" : "Open navigation menu"}
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-neutral-200 bg-white text-ink-secondary transition-colors hover:bg-neutral-100 hover:text-ink lg:hidden"
              >
                {landingMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {/* Mobile / Tablet Landing Navigation Drawer */}
          {landingMenuOpen && (
            <div
              id="landing-mobile-menu"
              className="border-t border-neutral-200 bg-white shadow-lg lg:hidden"
            >
              <nav
                aria-label="Mobile navigation"
                className="mx-auto max-w-[1200px] space-y-1 px-4 py-4 sm:px-6"
              >
                <a
                  href="#how-it-works"
                  onClick={() => setLandingMenuOpen(false)}
                  className="flex h-10 items-center rounded-lg px-3 text-sm font-semibold text-neutral-800 hover:bg-neutral-100"
                >
                  How It Works
                </a>
                <a
                  href="#architecture"
                  onClick={() => setLandingMenuOpen(false)}
                  className="flex h-10 items-center rounded-lg px-3 text-sm font-semibold text-neutral-800 hover:bg-neutral-100"
                >
                  Architecture
                </a>
                <a
                  href="#security"
                  onClick={() => setLandingMenuOpen(false)}
                  className="flex h-10 items-center rounded-lg px-3 text-sm font-semibold text-neutral-800 hover:bg-neutral-100"
                >
                  Security
                </a>
                <a
                  href="https://docs.zama.org/protocol"
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => setLandingMenuOpen(false)}
                  className="flex h-10 items-center justify-between rounded-lg px-3 text-sm font-semibold text-neutral-800 hover:bg-neutral-100"
                >
                  <span>Docs</span>
                  <ExternalLink className="h-3.5 w-3.5 text-neutral-500" />
                </a>

                <div className="my-2 grid grid-cols-2 gap-2 border-t border-neutral-200 pt-3">
                  <Link href="/employee" onClick={() => setLandingMenuOpen(false)}>
                    <Button variant="outline" size="sm" className="w-full">
                      View Payslip
                    </Button>
                  </Link>
                  <Link href="/employer" onClick={() => setLandingMenuOpen(false)}>
                    <Button variant="default" size="sm" className="w-full">
                      Launch Console
                    </Button>
                  </Link>
                </div>

                <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                        BSC Testnet (Chain ID: 97)
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-neutral-600">
                        bsc-testnet-rpc.publicnode.com
                      </p>
                    </div>
                    <span
                      className={cn(
                        "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[11px] font-semibold",
                        isLiveMode
                          ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                          : "border-amber-200 bg-amber-50 text-amber-800",
                      )}
                    >
                      <span
                        className={cn(
                          "h-1.5 w-1.5 rounded-full",
                          isLiveMode ? "bg-emerald-500" : "bg-amber-500",
                        )}
                      />
                      {isLiveMode ? "Live" : "Preview"}
                    </span>
                  </div>

                  <div className="mt-2.5 space-y-1 border-t border-neutral-200 pt-2">
                    {[
                      { label: "USDCMock", addr: ADDRESSES.usdcMock },
                      { label: "cUSDCMock (7984)", addr: ADDRESSES.cusdcMock },
                      { label: "Token Registry", addr: ADDRESSES.registry },
                      ...(IS_PAYROLL_DEPLOYED
                        ? [{ label: "SlipSealPayroll", addr: ADDRESSES.payroll }]
                        : []),
                    ].map((item) => (
                      <a
                        key={item.label}
                        href={bscScanAddressUrl(item.addr)}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center justify-between rounded-md px-2 py-1 text-xs font-medium text-neutral-700 hover:bg-white"
                      >
                        <span>{item.label}</span>
                        <span className="inline-flex items-center gap-1 font-mono text-neutral-500">
                          {shortHex(item.addr, 4, 4)}
                          <ExternalLink className="h-3 w-3" />
                        </span>
                      </a>
                    ))}
                  </div>

                  {!isConnected && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="mt-2.5 w-full bg-white"
                      onClick={() => {
                        setLandingMenuOpen(false);
                        handleConnect();
                      }}
                    >
                      <Wallet className="h-3.5 w-3.5" />
                      <span>Switch to BSC Testnet</span>
                    </Button>
                  )}
                </div>
              </nav>
            </div>
          )}
        </header>

        <main className="relative z-10 mx-auto w-full max-w-[1200px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>

        <ExplorerComparisonBanner />
      </div>
    );
  }

  // Dashboard App Shell (240px crisp white sidebar over #FAFAFA workspace canvas)
  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-surface">
      <div>
        <Link
          href="/"
          onClick={() => setMobileOpen(false)}
          className="flex items-center px-5 py-5"
        >
          <SlipSealLogo markSize={30} subtitle="Confidential Treasury" />
        </Link>

        <div className="px-4 pb-2">
          <p className="px-2 text-xs font-bold uppercase tracking-wider text-ink-muted">
            Workspaces
          </p>
        </div>

        <nav className="space-y-1.5 px-3" aria-label="Main navigation">
          {NAV_ITEMS.map(({ href, label, roleLabel, icon: Icon }) => {
            const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center justify-between rounded-lg px-3 py-3 transition-all",
                  active
                    ? "border border-cta bg-cta text-white shadow-xs"
                    : "border border-transparent text-ink-secondary hover:border-line-strong hover:bg-elevated hover:text-ink",
                )}
              >
                <span className="flex items-center gap-3">
                  <span
                    className={cn(
                      "flex h-8 w-8 shrink-0 items-center justify-center rounded-md border transition-colors",
                      active
                        ? "border-emerald-accent bg-emerald-accent text-white"
                        : "border-line-strong bg-elevated text-ink-secondary",
                    )}
                  >
                    <Icon
                      className="h-4 w-4"
                      accentColor={active ? "#A7F3D0" : "#059669"}
                    />
                  </span>
                  <span className="leading-snug">
                    <span
                      className={cn(
                        "block text-sm font-semibold",
                        active ? "text-white" : "text-ink",
                      )}
                    >
                      {label}
                    </span>
                    <span
                      className={cn(
                        "block text-xs font-medium",
                        active ? "text-zinc-300" : "text-ink-muted",
                      )}
                    >
                      {roleLabel}
                    </span>
                  </span>
                </span>
                {active && <span className="h-2 w-2 rounded-xs bg-emerald-beam" />}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="space-y-3 border-t border-line-strong p-4">
        <div className="rounded-lg border border-line-strong bg-elevated p-3">
          <p className="px-1.5 pb-1.5 text-xs font-bold uppercase tracking-wider text-ink-muted">
            BSC Testnet Contracts
          </p>
          <div className="space-y-1 text-xs font-medium text-ink-secondary">
            <a
              href={bscScanAddressUrl(ADDRESSES.usdcMock)}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-between rounded-md px-1.5 py-1 hover:bg-surface hover:text-ink"
            >
              <span className="font-mono">USDCMock</span>
              <ExternalLink className="h-3.5 w-3.5 text-ink-muted" />
            </a>
            <a
              href={bscScanAddressUrl(ADDRESSES.cusdcMock)}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-between rounded-md px-1.5 py-1 hover:bg-surface hover:text-ink"
            >
              <span className="font-mono">cUSDCMock (7984)</span>
              <ExternalLink className="h-3.5 w-3.5 text-ink-muted" />
            </a>
            {IS_PAYROLL_DEPLOYED && (
              <a
                href={bscScanAddressUrl(ADDRESSES.payroll)}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-between rounded-md px-1.5 py-1 hover:bg-surface hover:text-ink"
              >
                <span className="font-mono">SlipSealPayroll</span>
                <ExternalLink className="h-3.5 w-3.5 text-ink-muted" />
              </a>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-lg border border-line-strong bg-elevated px-3 py-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-cta font-mono text-xs font-bold text-cta-text">
            {activeItem.label.slice(0, 1)}
          </span>
          <div className="min-w-0 leading-snug">
            <p className="truncate text-sm font-semibold text-ink">{activeItem.roleLabel}</p>
            <p className="text-xs font-medium text-emerald-accent">In-memory decrypt only</p>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-elevated text-ink">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 border-r border-line-strong bg-surface lg:block">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 border-r border-line-strong bg-white shadow-xl">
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
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-2 border-b border-line-strong bg-white/95 px-4 backdrop-blur-md sm:gap-3 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-line-strong bg-white text-ink-secondary hover:bg-muted-surface hover:text-ink lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <span className="whitespace-nowrap text-sm font-bold text-ink sm:text-base">
                {activeItem.label}
              </span>
              <ChevronRight className="hidden h-4 w-4 shrink-0 text-ink-muted sm:inline-flex" />
              <span
                className={cn(
                  "hidden items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold sm:inline-flex",
                  isLiveMode
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-amber-200 bg-amber-50 text-amber-800",
                )}
              >
                <span className="relative flex h-1.5 w-1.5 items-center justify-center">
                  {isLiveMode && (
                    <span
                      aria-hidden="true"
                      className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-70 motion-reduce:hidden"
                    />
                  )}
                  <span
                    className={cn(
                      "relative inline-flex h-1.5 w-1.5 rounded-full",
                      isLiveMode ? "bg-emerald-600" : "bg-amber-500",
                    )}
                  />
                </span>
                <span>
                  {isLiveMode
                    ? "Live · BSC Testnet (97)"
                    : "Interactive Preview · BSC Testnet (97)"}
                </span>
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            {networkIndicator}

            {isConnected && (
              <span className="hidden h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-neutral-200 bg-elevated px-3 font-mono text-[13px] font-semibold tabular-nums text-ink md:inline-flex sm:h-10">
                <Fuel className="h-4 w-4 text-emerald-accent" />
                <span>
                  {bnbBalance ? (Number(bnbBalance.value) / 1e18).toFixed(4) : "0.0000"} tBNB
                </span>
              </span>
            )}

            {walletControl}
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>

        <ExplorerComparisonBanner />
      </div>
    </div>
  );
}
