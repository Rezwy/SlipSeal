"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useAccount } from "wagmi";
import type { Address } from "viem";

export interface TxReceiptProof {
  id: string;
  action: string;
  txHash: `0x${string}`;
  handle?: `0x${string}`;
  localPlaintext?: string;
  roleNote: string;
  route: string;
  timestamp: number;
}

interface SessionPrivacyContextValue {
  /** Strictly in-memory map of decrypted ciphertext values: `${wallet}:${handle}` -> bigint */
  getDecrypted: (handle: string | undefined) => bigint | undefined;
  setDecryptedMany: (entries: Record<string, bigint>) => void;
  clearHandle: (handle: string) => void;
  clearAll: () => void;
  /** Most recent explorer comparison entry scoped to the current route */
  latestProof: TxReceiptProof | null;
  recordProof: (proof: Omit<TxReceiptProof, "id" | "timestamp" | "route">) => void;
  dismissProof: () => void;
}

const SessionPrivacyContext = createContext<SessionPrivacyContextValue | null>(null);

function SessionPrivacyState({
  address,
  children,
}: {
  address: Address | undefined;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const prevPathRef = useRef(pathname);
  const [cache, setCache] = useState<Map<string, bigint>>(() => new Map());
  const [proofState, setProofState] = useState<TxReceiptProof | null>(null);

  // Clear any route-scoped transaction confirmation when navigating to another page.
  useEffect(() => {
    if (prevPathRef.current !== pathname) {
      prevPathRef.current = pathname;
      setProofState(null);
    }
  }, [pathname]);

  const latestProof = proofState && proofState.route === pathname ? proofState : null;

  const scopeKey = useCallback(
    (handle: string, wallet: Address | undefined = address) =>
      `${(wallet ?? "none").toLowerCase()}:${handle.toLowerCase()}`,
    [address],
  );

  const getDecrypted = useCallback(
    (handle: string | undefined): bigint | undefined => {
      if (!handle || !address) return undefined;
      return cache.get(scopeKey(handle));
    },
    [address, cache, scopeKey],
  );

  const setDecryptedMany = useCallback(
    (entries: Record<string, bigint>) => {
      if (!address) return;
      setCache((prev) => {
        const next = new Map(prev);
        for (const [handle, value] of Object.entries(entries)) {
          next.set(scopeKey(handle), value);
        }
        return next;
      });
    },
    [address, scopeKey],
  );

  const clearHandle = useCallback(
    (handle: string) => {
      if (!address) return;
      setCache((prev) => {
        const next = new Map(prev);
        next.delete(scopeKey(handle));
        return next;
      });
    },
    [address, scopeKey],
  );

  const clearAll = useCallback(() => {
    setCache(new Map());
  }, []);

  const recordProof = useCallback(
    (proof: Omit<TxReceiptProof, "id" | "timestamp" | "route">) => {
      setProofState({
        ...proof,
        route: pathname,
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: Date.now(),
      });
    },
    [pathname],
  );

  const dismissProof = useCallback(() => setProofState(null), []);

  const value = useMemo(
    () => ({
      getDecrypted,
      setDecryptedMany,
      clearHandle,
      clearAll,
      latestProof,
      recordProof,
      dismissProof,
    }),
    [clearAll, clearHandle, dismissProof, getDecrypted, latestProof, recordProof, setDecryptedMany],
  );

  return <SessionPrivacyContext.Provider value={value}>{children}</SessionPrivacyContext.Provider>;
}

export function SessionPrivacyProvider({ children }: { children: React.ReactNode }) {
  const { address } = useAccount();
  // Keying by wallet address guarantees all in-memory decrypted values are wiped on disconnect or switch
  return (
    <SessionPrivacyState key={address?.toLowerCase() ?? "disconnected"} address={address}>
      {children}
    </SessionPrivacyState>
  );
}

export function useSessionPrivacy() {
  const ctx = useContext(SessionPrivacyContext);
  if (!ctx) {
    throw new Error("useSessionPrivacy must be used inside SessionPrivacyProvider");
  }
  return ctx;
}
