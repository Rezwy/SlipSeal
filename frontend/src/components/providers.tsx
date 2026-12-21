"use client";

import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { WagmiProvider } from "wagmi";
import { ZamaProvider } from "@zama-fhe/react-sdk";
import { createConfig as createZamaConfig } from "@zama-fhe/react-sdk/wagmi";
import { web } from "@zama-fhe/sdk/web";
import { bscTestnet as fheBscTestnet, type FheChain } from "@zama-fhe/sdk/chains";
import { wagmiConfig } from "@/lib/wagmi";
import { BSC_TESTNET_CHAIN_ID, BSC_TESTNET_RPC_URL } from "@/lib/contracts";
import { SessionPrivacyProvider } from "@/lib/session-decrypt";
import { DemoStoreProvider } from "@/lib/demo-store";
import { WalletPromptProvider } from "@/components/WalletPrompt";

function makeZamaConfig() {
  const origin = typeof window === "undefined" ? "http://localhost:3000" : window.location.origin;

  const bscTestnetChain = {
    ...fheBscTestnet,
    network: BSC_TESTNET_RPC_URL,
    relayerUrl: `${origin}/api/relayer/${BSC_TESTNET_CHAIN_ID}`,
  } as const satisfies FheChain;

  return createZamaConfig({
    chains: [bscTestnetChain],
    wagmiConfig,
    relayers: {
      [BSC_TESTNET_CHAIN_ID]: web(),
    },
  });
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 15_000,
            refetchOnWindowFocus: false,
            retry: 1,
          },
        },
      }),
  );
  const [zamaConfig] = useState(makeZamaConfig);

  return (
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={queryClient}>
        <ZamaProvider config={zamaConfig}>
          <SessionPrivacyProvider>
            <DemoStoreProvider>
              <WalletPromptProvider>{children}</WalletPromptProvider>
            </DemoStoreProvider>
          </SessionPrivacyProvider>
        </ZamaProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}
