# SlipSeal — Path to Mainnet & Production Readiness

> **Purpose:** Outlines the engineering, security, operational, and compliance milestones required to evolve SlipSeal from the BNB Smart Chain Testnet MVP into a production mainnet treasury & payroll platform.

---

## Current Baseline (Hackathon Testnet MVP)

- **Smart Contract**: `SlipSealPayroll.sol` compiled with Solidity `0.8.27` (`evm_version = cancun`, optimizer `800` runs) against `@fhevm/solidity 0.14.9`.
- **Automated Tests**: `16 passed; 0 failed` (`13` payroll/ACL/security tests in `SlipSealPayroll.t.sol` + `3` template sanity tests in `FHECounter.t.sol`) executed locally via `@fhevm/forge 0.14.1`.
- **Frontend**: Next.js 16 App Router + TypeScript + Tailwind + wagmi/viem + `@zama-fhe/react-sdk` (`lint`, `typecheck`, and production `build` passing cleanly).
- **Testnet Infra**: Verified against BSC Testnet (`97`) `USDCMock`, `cUSDCMock`, `ConfidentialTokenRegistry`, and all 5 Zama host contracts at block `149037880`.

---

## Phase A — Security & Contract Hardening

1. **External Smart Contract Audit & Formal Review**
   - Commission an independent audit specializing in Zama FHEVM + ERC-7984 integrations, focusing on ACL handle reuse, transient allowance scoping (`FHE.allowTransient`), callback spoofing, gas griefing, and rounding semantics.
   - Add Foundry fuzz/invariant tests covering arbitrary sequences of deposits, withdrawals, employee activations, auditor rotations, and partial payroll batches.
2. **Governance & Admin Key Security**
   - Replace single-EOA `admin` wallets with **Safe (Gnosis Safe) multisig** support + optional timelock for high-value `withdrawConfidential`, `setAuditor`, and payroll execution.
   - Add optional **two-step admin transfer** (`proposeAdmin` / `acceptAdmin`) and role-based delegates (e.g., *Payroll Preparer* vs *Treasury Approver* vs *Auditor Manager*).
3. **Emergency Controls**
   - Add per-organization pause (`paused`) and optional global emergency circuit breaker for underlying ERC-7984 wrapper incidents while preserving employees' ability to unshield funds already delivered to their wallets.

---

## Phase B — Production Assets & Confidential UX

1. **Mainnet Confidential Stablecoins**
   - Replace `USDCMock` / `cUSDCMock` with audited mainnet ERC-7984 wrappers (e.g., confidential USDT/USDC deployed and verified in the official BNB Chain `ConfidentialTokenRegistry`).
   - Support multi-token organizations (`orgId → token → vaultBalance`) rather than a single immutable `CONFIDENTIAL_TOKEN` so teams can pay in USDC, USDT, or native ecosystem stables.
2. **Encrypted Off-Chain Metadata**
   - Current live mode stores only wallet addresses on-chain; names/departments exist client-side during the session.
   - Add an optional **wallet-encrypted off-chain store** (e.g., AES-GCM encrypted with a deterministic wallet signature or Lit/threshold key store) so admins see human-readable rosters across devices without exposing employee identities publicly.
3. **Wallet & Onboarding Upgrades**
   - Add RainbowKit / WalletConnect / Passkey smart-account support alongside injected browser wallets.
   - Add clear batch-payroll preview summaries (recipient count, pending bonus/deduction count, gas estimate in BNB/USD) and downloadable signed **PDF / JSON payslip receipts** generated 100% locally in the browser after EIP-712 decryption.

---

## Phase C — Scalability, Indexing & Relayer Operations

1. **Goldsky Indexing Pipeline**
   - Deploy a [Goldsky Decrypted Transfers / Event Indexing](https://docs.goldsky.com/turbo-pipelines/sources/zama-decrypted-transfers) pipeline for `SlipSealPayroll` events (`OrganizationRegistered`, `EmployeeUpserted`, `PayslipRecorded`, `PayrollExecuted`) so `/employer`, `/employee`, and `/auditor` load arbitrarily long histories in a single query instead of looping `getPayslip` / `getPeriodSummary` calls via RPC.
2. **Large-Organization Batching (> 20 Recipients)**
   - Keep `MAX_BATCH_SIZE = 20` per tx for deterministic FHE gas limits, and introduce **multi-chunk payroll runs** (`payrollRunId` + chunked calls) that accumulate into a single period aggregate total (`encryptedTotalPaid`) across 200+ contributors.
3. **Production Relayer & RPC SLA**
   - Move off the shared testnet relayer (`relayer.testnet.zama.org`) to a dedicated API-key-backed Zama mainnet relayer endpoint configured via `ZAMA_RELAYER_API_KEY` inside the server-side `/api/relayer` proxy.
   - Add per-IP/origin rate limiting, structured telemetry (never logging plaintext amounts or user signatures), and multi-provider BSC RPC fallback (primary + backup archive node).

---

## Phase D — Privacy & Compliance Evolution

1. **Configurable Disclosure Policies**
   - Allow organizations to issue **time-boxed, read-only viewing permits** for external tax firms or regulators via delegated EIP-712 decryption (`v2/delegated-user-decrypt`) covering selected periods only.
2. **Optional Batch Recipient Privacy / Stealth Addresses**
   - Pair SlipSeal with ERC-5564 stealth addresses or encrypted claim vaults to reduce on-chain graph correlation between an organization treasury and contributor wallet histories.
3. **Payroll Scheduling & Accounting Exports**
   - Support recurring payroll schedules with off-chain keepers (transaction still requires multisig approval & encrypted proof generation), plus QuickBooks/Xero-compatible aggregate expense exports (totals only — individual salaries remain sealed).
