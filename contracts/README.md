# SlipSeal Smart Contracts (Foundry + Zama FHEVM)

Smart contracts for **SlipSeal** — confidential multi-organization payroll and selective-disclosure treasury on **BNB Smart Chain Testnet (Chain ID `97`)** using `@fhevm/solidity 0.14.9` and `@fhevm/forge 0.14.1`.

## Contracts & Scripts

- `src/SlipSealPayroll.sol` — Multi-organization payroll vault, encrypted employee registry, overflow/underflow-safe homomorphic batch payroll (`MAX_BATCH_SIZE = 20`), 1-tx ERC-7984 `onConfidentialTransferReceived` deposit receiver, overdraft-safe `withdrawConfidential`, and strict per-role FHEVM ACL (`admin`, `employee`, `auditor`).
- `src/BscTestnetAddresses.sol` — Canonical BSC Testnet (`97`) addresses for `USDCMock`, `cUSDCMock`, `ConfidentialTokenRegistry`, and Zama FHEVM host contracts.
- `script/CheckBscTestnet.s.sol` — Read-only verification of reference tokens, registry mappings, and Zama host contracts.
- `script/DeploySlipSeal.s.sol` — Deployment script targeting `cUSDCMock` on BSC Testnet (`97`).
- `script/VerifyDeployment.s.sol` — Read-only post-deployment health check for a live `SlipSealPayroll` address.
- `test/SlipSealPayroll.t.sol` — 13 unit & negative security tests (ACL isolation, auditor rotation & explicit grants, clamping/overflow guards, insufficient vault non-revert, multi-org isolation, event privacy, 1-tx deposits, withdrawals, callback/validation guards).

## Commands

```bash
# Run all FHEVM tests locally (no network required)
forge test --summary

# Verify live BSC Testnet reference contracts
forge script script/CheckBscTestnet.s.sol --rpc-url bsc_testnet

# Simulate deployment (read-only)
forge script script/DeploySlipSeal.s.sol --rpc-url bsc_testnet

# Broadcast live deployment (requires PRIVATE_KEY in .env)
forge script script/DeploySlipSeal.s.sol --rpc-url bsc_testnet --broadcast

# Post-deployment check
SLIPSEAL_PAYROLL_ADDRESS=0x... forge script script/VerifyDeployment.s.sol --rpc-url bsc_testnet
```

See root [README.md](../README.md), [docs/PRIVACY_ARCHITECTURE.md](../docs/PRIVACY_ARCHITECTURE.md), and [docs/E2E_QA_CHECKLIST.md](../docs/E2E_QA_CHECKLIST.md) for full system documentation.

## License

- `SlipSealPayroll.sol` and SlipSeal scripts/interfaces: MIT
- Upstream Foundry FHEVM template files: BSD-3-Clause-Clear (see [LICENSE](LICENSE))
