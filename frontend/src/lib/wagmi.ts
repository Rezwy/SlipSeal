import { createConfig, http, injected, cookieStorage, createStorage } from "wagmi";
import { bscTestnet } from "wagmi/chains";
import { BSC_TESTNET_RPC_URL } from "./contracts";

export const wagmiConfig = createConfig({
  chains: [bscTestnet],
  transports: {
    [bscTestnet.id]: http(BSC_TESTNET_RPC_URL),
  },
  connectors: [
    injected({
      shimDisconnect: true,
    }),
  ],
  ssr: true,
  storage: createStorage({
    storage: cookieStorage,
  }),
});
