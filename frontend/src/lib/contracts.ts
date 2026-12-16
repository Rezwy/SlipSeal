import { type Address } from "viem";
import { bscTestnet as viemBscTestnet } from "wagmi/chains";

export const BSC_TESTNET_CHAIN_ID = 97 as const;
export const BSC_TESTNET_EXPLORER = "https://testnet.bscscan.com" as const;

export const BSC_TESTNET_CHAIN = viemBscTestnet;

export const USDC_DECIMALS = 6 as const;

export const ADDRESSES = {
  usdcMock: (process.env.NEXT_PUBLIC_USDC_MOCK_ADDRESS ||
    "0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC") as Address,
  cusdcMock: (process.env.NEXT_PUBLIC_CUSDC_MOCK_ADDRESS ||
    "0xbD875FBC6048461f703691793049Da082CeF9e78") as Address,
  registry: (process.env.NEXT_PUBLIC_CONFIDENTIAL_TOKEN_REGISTRY_ADDRESS ||
    "0x84c5B9669b1BA109D31096c64AFEF1473Ac4Db43") as Address,
  payroll: (process.env.NEXT_PUBLIC_SLIPSEAL_PAYROLL_ADDRESS || "") as Address | "",
} as const;

export const IS_PAYROLL_DEPLOYED =
  typeof ADDRESSES.payroll === "string" && /^0x[a-fA-F0-9]{40}$/.test(ADDRESSES.payroll);

export const BSC_TESTNET_RPC_URL =
  process.env.NEXT_PUBLIC_BSC_TESTNET_RPC_URL || "https://bsc-testnet-rpc.publicnode.com";

export function bscScanTxUrl(txHash: string): string {
  return `${BSC_TESTNET_EXPLORER}/tx/${txHash}`;
}

export function bscScanAddressUrl(address: string): string {
  return `${BSC_TESTNET_EXPLORER}/address/${address}`;
}

export const TBNB_FAUCET_URL = "https://www.bnbchain.org/en/testnet-faucet";
export const ZERO_HANDLE =
  "0x0000000000000000000000000000000000000000000000000000000000000000" as const;
