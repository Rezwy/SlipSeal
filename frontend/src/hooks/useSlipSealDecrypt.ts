"use client";

import { useCallback, useState } from "react";
import { useAccount, useSwitchChain } from "wagmi";
import { useZamaSDK } from "@zama-fhe/react-sdk";
import type { Address } from "viem";
import { BSC_TESTNET_CHAIN_ID } from "@/lib/contracts";
import { friendlyError, isInitializedHandle } from "@/lib/format";
import { useSessionPrivacy } from "@/lib/session-decrypt";

export interface DecryptTarget {
  handle: string;
  contractAddress: Address;
}

export function useSlipSealDecrypt() {
  const sdk = useZamaSDK();
  const { address, chainId } = useAccount();
  const { switchChainAsync } = useSwitchChain();
  const { setDecryptedMany, clearHandle, getDecrypted } = useSessionPrivacy();
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const decryptHandles = useCallback(
    async (targets: DecryptTarget[], keyLabel?: string): Promise<Record<string, bigint> | null> => {
      setError(null);
      if (!address) {
        setError("Connect your wallet to unseal encrypted values.");
        return null;
      }
      if (chainId !== BSC_TESTNET_CHAIN_ID) {
        try {
          await switchChainAsync({ chainId: BSC_TESTNET_CHAIN_ID });
        } catch (err) {
          setError(friendlyError(err));
          return null;
        }
      }

      const validTargets = targets.filter((t) => isInitializedHandle(t.handle));
      if (validTargets.length === 0) return {};

      // Deduplicate by handle + contractAddress
      const seen = new Set<string>();
      const deduped = validTargets.filter((t) => {
        const k = `${t.contractAddress.toLowerCase()}:${t.handle.toLowerCase()}`;
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      });

      const activeKey = keyLabel ?? deduped[0].handle;
      setPendingKey(activeKey);
      try {
        const result = await sdk.decryption.decryptValues(
          deduped.map((t) => ({
            encryptedValue: t.handle as `0x${string}`,
            contractAddress: t.contractAddress,
          })),
        );

        const mapped: Record<string, bigint> = {};
        for (const t of deduped) {
          const val = (result as Record<string, bigint | boolean | string | undefined>)[t.handle];
          if (typeof val === "bigint") {
            mapped[t.handle] = val;
          } else if (typeof val === "number") {
            mapped[t.handle] = BigInt(val);
          } else if (typeof val === "string" && /^\d+$/.test(val)) {
            mapped[t.handle] = BigInt(val);
          }
        }
        setDecryptedMany(mapped);
        return mapped;
      } catch (err) {
        setError(friendlyError(err));
        return null;
      } finally {
        setPendingKey(null);
      }
    },
    [address, chainId, sdk, setDecryptedMany, switchChainAsync],
  );

  return {
    decryptHandles,
    getDecrypted,
    clearHandle,
    pendingKey,
    isDecrypting: pendingKey !== null,
    error,
    clearError: () => setError(null),
  };
}
