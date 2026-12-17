# SlipSeal Privacy Architecture & Threat Model

> **Purpose:** Explicitly documents *what stays encrypted on-chain*, *who can decrypt each ciphertext handle*, and *how SlipSeal mitigates metadata and side-channel leakage* on BNB Smart Chain using Zama FHEVM.

---

## 1. Encryption & Access Control Matrix (ACL)

All monetary amounts in [`SlipSealPayroll.sol`](../contracts/src/SlipSealPayroll.sol) are stored as Zama **`euint64`** ciphertexts (6 decimal places, matching `USDCMock` / `cUSDCMock`). Public blockchain explorers such as BscScan only see opaque `bytes32` ciphertext handles.

| Data Field | On-Chain Type | Contract Storage | Employer Admin | Specific Employee | Peer Employee | Active Auditor | BscScan / Public |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| Organization Vault Balance | `euint64` | `_organizations[orgId].vaultBalance` | Decrypt (`FHE.allow`) | Denied | Denied | Denied | Ciphertext handle |
| All-Time Cumulative Outflow | `euint64` | `_organizations[orgId].totalPaidAllTime` | Decrypt (`FHE.allow`) | Denied | Denied | Denied | Ciphertext handle |
| Employee Base Salary | `euint64` | `_employees[orgId][emp].encryptedBaseSalary` | Decrypt (`FHE.allow`) | Own only | Denied | Denied | Ciphertext handle |
| Payslip (`gross`, `bonus`, `deduction`, `net`) | 4× `euint64` | `_payslips[orgId][periodId][emp]` | Decrypt (`FHE.allow`) | Own only | Denied | Denied | Ciphertext handle |
| Period Payroll Outflow (Aggregate) | `euint64` | `_periods[orgId][periodId].encryptedTotalPaid` | Decrypt (`FHE.allow`) | Denied | Denied | Active period at execution* | Ciphertext handle |
| Wallet `cUSDCMock` Balance | `euint64` | `cUSDCMock` (ERC-7984) | Own wallet only | Own wallet only | Own wallet only | Own wallet only | Ciphertext handle |
| Org Name, Period Label, Recipient Count | `string` / `uint256` | Public struct fields | Public | Public | Public | Public | Public |
| Admin, Employee & Auditor Addresses | `address` | Public arrays / mappings | Public | Public | Public | Public | Public |
| Unshielded `USDCMock` Amount | `uint256` | `USDCMock` (ERC-20) | Public | Public | Public | Public | Public (at finalization) |

*\*Previously executed periods retain append-only FHEVM ACLs. Rotating the auditor via `setAuditor` prevents the previous auditor from decrypting future periods, while the new auditor cannot read historical periods unless the admin explicitly calls `grantAuditorPeriodAccess(orgId, periodId)`.*

---

## 2. Smart Contract Privacy Invariants

1. **Zero Plaintext in Event Logs**
   - Every event (`VaultDeposited`, `VaultWithdrawn`, `EmployeeUpserted`, `PayslipRecorded`, `PayrollExecuted`) emits only non-sensitive metadata (`orgId`, `periodId`, `recipient`, `recipientCount`, `periodLabel`, `timestamp`) and `bytes32` ciphertext handles — never plaintext numbers.
   - Covered by `test_eventsEmitCiphertextHandlesNotPlaintext`.

2. **No Revert-Branch Leakage on Encrypted Values**
   - **Insufficient Vault Balance (`runPayroll`)**: Computes `payableAmount = FHE.select(FHE.le(netRequested, ctx.vaultBalance), netRequested, ctx.zero)`. Instead of reverting (which would publicly leak that the vault balance was below the payroll total), the transfer executes for encrypted `0`. Covered by `test_insufficientVaultDoesNotRevertAndPaysZero`.
   - **Vault Overdraft (`withdrawConfidential`)**: Uses `FHE.select(FHE.le(requested, currentBalance), requested, FHE.asEuint64(0))` so overdrafts safely transfer encrypted `0` without reverting. Covered by `test_withdrawConfidentialPartialAndOverdraft`.
   - **Insufficient Wallet Balance (`depositConfidential`)**: Uses the actual `transferred` ciphertext returned by `CONFIDENTIAL_TOKEN.confidentialTransferFrom(...)` so underfunded deposits credit encrypted `0`. Covered by `test_depositWithInsufficientWalletCreditsZero`.

3. **Overflow & Underflow Clamping Inside FHE**
   - `rawGross = FHE.add(base, bonus)`, checked via `noOverflow = FHE.ge(rawGross, base)`; overflowing bonuses are clamped to `0`.
   - `validDeduction = FHE.le(deduction, gross)`; deductions exceeding gross are clamped to `gross` so `netRequested` never underflows.
   - Covered by `test_deductionClampedAndBonusOverflowGuarded`.

4. **Distinct Handle Separation for Rotated Auditors**
   - On Period 1, `totalPaidAllTime` computes `FHE.add(zero, periodTotal)` rather than assigning `periodTotal` directly. This ensures the admin-only cumulative handle is cryptographically distinct from the auditor-readable `periodTotal` handle, preventing rotated auditors from inferring prior period spending by subtracting cumulative totals.

5. **Strict Input Proof Binding & Callback Guards**
   - `onConfidentialTransferReceived` accepts calls **only** from `CONFIDENTIAL_TOKEN` (`UnauthorizedTokenCallback`), requires exact 32-byte ABI-encoded `orgId` (`InvalidCallbackData`), verifies the organization exists, and verifies `from == org.admin || operator == org.admin` (`UnauthorizedAdmin`).
   - Frontend `VaultTransferModal` binds `confidentialTransferAndCall` input proofs to `cUSDCMock` and `withdrawConfidential` / `upsertEmployee` / `runPayroll` input proofs to `SlipSealPayroll`.

6. **Multi-Organization Isolation**
   - Vault balances, employee registries, period summaries, and payslips are strictly keyed by `orgId`. An admin of Org A cannot read or mutate Org B (`test_multiOrgVaultIsolation`, `test_nonAdminRejectedEverywhere`).

7. **Reentrancy & Batch Bounds**
   - All state-changing token/payroll entrypoints use `nonReentrant`.
   - `MAX_BATCH_SIZE = 20` caps per-transaction FHE operations for predictable gas, with duplicate-recipient rejection per period (`DuplicateRecipientInPeriod`).

---

## 3. Client-Side Privacy & Relayer Boundary

- **Memory-Only Decryption Cache**: [`SessionPrivacyProvider`](../frontend/src/lib/session-decrypt.tsx) stores `userDecrypt` results exclusively in a React `Map` keyed by `${wallet}:${handle}`. It **never** writes plaintext amounts to `localStorage`, `sessionStorage`, cookies, or analytics.
- **Instant Wipe on Account Switch / Disconnect**: `SessionPrivacyState` is keyed by `address?.toLowerCase()`, forcing a clean state unmount and cache wipe whenever the connected wallet changes or disconnects.
- **Explicit Manual Re-Seal**: Every `SealedValue` control and employee payslip row exposes a `Hide` button that immediately deletes decrypted handles from memory.
- **Same-Origin Relayer Proxy**: [`route.ts`](../frontend/src/app/api/relayer/[network]/[...path]/route.ts) allowlists only network `97`, validates same-origin headers, restricts paths to the 6 known Zama relayer routes (`v2/keyurl`, `v2/input-proof`, `v2/public-decrypt`, `v2/user-decrypt`, `v2/delegated-user-decrypt`, `v3/user-decrypt`), enforces a 30s timeout, and keeps any optional `ZAMA_RELAYER_API_KEY` strictly server-side.

---

## 4. Known Privacy Trade-Offs & Scope Boundaries

These items are publicly observable by design in the current MVP:

- **Graph Metadata Is Public**: Organization names, admin/employee/auditor wallet addresses, period labels, recipient counts, and transaction timestamps are visible on-chain.
- **Gas/Timing Correlation on Unwrap**: When an employee chooses to unshield `cUSDCMock` into public `USDCMock` (`finalizeUnwrap`), the withdrawn ERC-20 amount becomes public at the ERC-20 layer. Employees control *when* and *how much* to unshield.
- **Append-Only Historical ACL**: In FHEVM, once `FHE.allow(handle, addr)` is granted for a specific ciphertext handle, it cannot be revoked retroactively on that handle. SlipSeal handles auditor rotation by issuing fresh handles for every subsequent period and requiring explicit `grantAuditorPeriodAccess` calls for any past period.
- **Fixed-Cap Batch Sizing**: Each batch call processes up to `20` recipients (`MAX_BATCH_SIZE`). Larger organizations execute chunked batches or use multi-period queues on mainnet (see [PATH_TO_MAINNET.md](./PATH_TO_MAINNET.md)).
