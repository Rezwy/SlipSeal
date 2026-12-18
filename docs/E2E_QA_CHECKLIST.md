# SlipSeal — Live BSC Testnet E2E QA Checklist

> **Purpose:** Step-by-step multi-wallet QA verification protocol for **Fase 4** on **BNB Smart Chain Testnet (Chain ID `97`)**. Complete this checklist right after broadcasting `SlipSealPayroll.sol` and record transaction hashes in the log table at the bottom.

---

## 0. Prerequisites & Test Wallets

Prepare **5 distinct test wallets** (e.g., MetaMask accounts) on **BSC Testnet (Chain ID `97`)** funded with small amounts of `tBNB` gas from [BNB Chain Testnet Faucet](https://www.bnbchain.org/en/testnet-faucet):

| Role | Alias | Notes |
| :--- | :--- | :--- |
| Deployer / Employer Admin | `ADMIN` | Holds `tBNB` gas, deploys `SlipSealPayroll`, manages Org #1 |
| Employee 1 | `EMP_A` | Receives base salary + bonus |
| Employee 2 | `EMP_B` | Receives base salary + deduction (and tests cross-employee ACL denial) |
| Initial Auditor | `AUDITOR_1` | Assigned at registration; verifies Period #1 aggregate |
| Rotated Auditor | `AUDITOR_2` | Assigned after Period #1; tests ACL isolation & explicit historical grant |

---

## 1. Deploy & Post-Deploy Contract Check

> **Verified On-Chain Status (BSC Testnet Chain ID `97`):**
> - **Deployed `SlipSealPayroll`:** [`0xAb140533Ff53140be2427aB24FBA69BF55F01929`](https://testnet.bscscan.com/address/0xAb140533Ff53140be2427aB24FBA69BF55F01929)
> - **Broadcast Tx:** [`0x574c8389d1e3e66b83e27450128789abd054eefbfa81c83d4eff16eea388b60f`](https://testnet.bscscan.com/tx/0x574c8389d1e3e66b83e27450128789abd054eefbfa81c83d4eff16eea388b60f) (Block `149105497`, Deployer `0x2d0bdee979f2b2ed620472e5bc6442dbf6931833`)
> - **RPC State Check (`bsc-testnet-rpc.publicnode.com`):** `CONFIDENTIAL_TOKEN == 0xbD875FBC6048461f703691793049Da082CeF9e78`, `nextOrgId == 1` (`0` orgs registered yet)
> - **Frontend Wiring:** `NEXT_PUBLIC_SLIPSEAL_PAYROLL_ADDRESS` is configured in `frontend/.env.local` (set the same env var in production hosting).

1. Copy `contracts/.env.example` → `contracts/.env` and set `PRIVATE_KEY` (funded `ADMIN` key) and optional `BSCSCAN_API_KEY`. **Never commit `.env`.**
2. Run dry-run simulation:
   ```bash
   cd contracts
   forge script script/DeploySlipSeal.s.sol --rpc-url bsc_testnet
   ```
3. Broadcast live deployment *(done at block `149105497`)*:
   ```bash
   forge script script/DeploySlipSeal.s.sol --rpc-url bsc_testnet --broadcast
   ```
4. Verify contract metadata on-chain (read-only):
   ```bash
   SLIPSEAL_PAYROLL_ADDRESS=0xAb140533Ff53140be2427aB24FBA69BF55F01929 forge script script/VerifyDeployment.s.sol --rpc-url bsc_testnet
   ```
   Confirm `CONFIDENTIAL_TOKEN == 0xbD875FBC6048461f703691793049Da082CeF9e78`, `confidentialProtocolId == 10001`, and `Status: VERIFIED`.
5. Optional: verify source on BscScan:
   ```bash
   forge verify-contract 0xAb140533Ff53140be2427aB24FBA69BF55F01929 src/SlipSealPayroll.sol:SlipSealPayroll \
     --chain bsc-testnet \
     --constructor-args $(cast abi-encode "constructor(address)" 0xbD875FBC6048461f703691793049Da082CeF9e78)
   ```
6. Set `NEXT_PUBLIC_SLIPSEAL_PAYROLL_ADDRESS=0xAb140533Ff53140be2427aB24FBA69BF55F01929` in `frontend/.env.local` *(done)* and configure the same env var in your Vercel deployment.

---

## 2. Happy-Path Multi-Wallet E2E Flow

### A. Testnet Faucet & Shield (`ADMIN` on `/`)
- [ ] Connect `ADMIN` wallet; verify top badge reads `BSC Testnet · 97` (green) and `tBNB` balance renders.
- [ ] Confirm **Quick Testnet Setup** banner shows Step 1 complete.
- [ ] Click **Mint 10,000 USDCMock**; wait for tx confirmation; verify Public `USDCMock` shows `10,000.00 USDC`.
- [ ] Click **Shield** → enter `8000` → confirm approve + wrap txs.
- [ ] Verify **Confidential cUSDC** updates to a non-zero handle; click **Unseal** → sign EIP-712 → confirm `$8,000.00 cUSDC` appears in Emerald.
- [ ] Click **View on BscScan** in the `ExplorerComparisonBanner` and confirm no plaintext `8000` appears in `cUSDCMock` balance events.

### B. Register Organization & Fund Vault (`ADMIN` on `/employer`)
- [ ] Confirm top bar displays `Live BSC Testnet` (not `Interactive Preview`).
- [ ] In **Register Your Organization**, enter `SlipSeal QA Org` + `AUDITOR_1` address → submit → confirm tx.
- [ ] Confirm Org `#1` is selected automatically.
- [ ] Click **Deposit / Withdraw** → tab **Deposit** → enter `6000` → click **Deposit Encrypted** (1-tx `confidentialTransferAndCall`, no `setOperator` prompt).
- [ ] Click **Unseal** on **Vault Balance** card → confirm `$6,000.00 cUSDC`.

### C. Register Employees (`ADMIN` on `/employer`)
- [ ] Click **+ Add Employee** → wallet `EMP_A`, salary `2000` → **Encrypt & Save** → confirm tx.
- [ ] Click **+ Add Employee** → wallet `EMP_B`, salary `1500` → **Encrypt & Save** → confirm tx.
- [ ] Unseal both base salaries in the table → confirm `$2,000.00` and `$1,500.00`.
- [ ] Check BscScan tx logs for `EmployeeUpserted`: confirm only `orgId`, `employee`, and `bytes32 salaryHandle` are emitted (no plaintext salary).

### D. Execute Confidential Batch Payroll Period #1 (`ADMIN` on `/employer`)
- [ ] Set Period label to `Period 1 — QA`.
- [ ] Enter `EMP_A` Bonus = `500`, Deduction = `0`.
- [ ] Enter `EMP_B` Bonus = `0`, Deduction = `250`.
- [ ] Click **Run Batch Payroll** → confirm single batched proof encryption + tx.
- [ ] Confirm `Vault Balance` unseals to **`$2,250.00 cUSDC`** (`6000 - (2500 + 1250)`).
- [ ] Confirm `Last Payroll Period` unseals to **`$3,750.00 cUSDC`**.
- [ ] Check BscScan tx logs for `PayslipRecorded` and `PayrollExecuted`: zero plaintext numbers visible.

### E. Employee Decrypt & 2-Step Unshield (`EMP_A` on `/employee`)
- [ ] Switch wallet to `EMP_A` (verify previous admin decrypted cache is immediately wiped!).
- [ ] On `/employee`, click **Unseal Balance** → confirm `$2,500.00 cUSDC`.
- [ ] On `Period #1`, click **Unseal** → confirm Net `$2,500.00 cUSDC` with breakdown `Gross $2,500.00 · Bonus $500.00 · Deduct $0.00`.
- [ ] Click **Hide** → verify values immediately return to `•••••• Sealed`.
- [ ] Click **Unshield to Public USDC** → enter `1000` → complete Step 1 (`unwrap`) and Step 2 (`Gateway Decryption & Finalize`).
- [ ] Verify BscScan tx confirms `1,000.00 USDCMock` arrives 1:1 in `EMP_A`, and `EMP_A`'s remaining `cUSDCMock` unseals to `$1,500.00 cUSDC`.

### F. Selective Auditor Verification (`AUDITOR_1` on `/auditor`)
- [ ] Switch wallet to `AUDITOR_1`.
- [ ] On `/auditor`, confirm `Assigned Organization` shows `SlipSeal QA Org`.
- [ ] Click **Verify Period Total** on `#1 Period 1 — QA` → confirm **`$3,750.00 cUSDC`**.

---

## 3. Negative ACL & Security Verification (Must Fail / Stay Sealed)

- [ ] **Cross-Employee Denial**: While connected as `EMP_B`, confirm `/employee` shows only `EMP_B`'s payslip (`$1,250.00 cUSDC`). Attempting to decrypt `EMP_A`'s payslip handle via SDK/relayer fails ACL authorization.
- [ ] **Auditor Cannot Read Individual Salaries**: While connected as `AUDITOR_1`, attempting to decrypt `EMP_A`'s `salaryHandle` or `payslip.encryptedNetAmount` fails ACL authorization.
- [ ] **Auditor Rotation (`ADMIN` → `AUDITOR_2`)**:
  1. Switch to `ADMIN` on `/employer` → tab **Auditor & ACL** → update auditor to `AUDITOR_2`.
  2. Switch to `AUDITOR_2` on `/auditor`: verify `#1 Period 1 — QA` **cannot** be decrypted yet (`ACL denied or signature rejected`).
  3. Switch to `ADMIN` → **Explicit Historical Grant** → period `1` → click **Grant Period Total**.
  4. Switch back to `AUDITOR_2` → click **Verify Period Total** on `#1` → confirm **`$3,750.00 cUSDC`** now decrypts!
- [ ] **Unauthorized Admin Rejection**: From `EMP_A`, confirm calls to `setAuditor`, `upsertEmployee`, or `runPayroll` revert with `UnauthorizedAdmin`.
- [ ] **Overdraft Non-Revert**: From `ADMIN`, request `withdrawConfidential` for `99999` (above remaining vault balance `$2,250.00`); verify tx **succeeds** (no revert) and transfers encrypted `0`, leaving vault balance unchanged at `$2,250.00`.

---

## 4. Live Transaction Log (Fill After Broadcast)

| Step | Actor | Tx Hash / Address | BscScan Result |
| :--- | :--- | :--- | :--- |
| Deploy `SlipSealPayroll` | `ADMIN` (`0x2d0b…1833`) | [`0xAb140533Ff53140be2427aB24FBA69BF55F01929`](https://testnet.bscscan.com/address/0xAb140533Ff53140be2427aB24FBA69BF55F01929) ([tx `0x574c…8b60f`](https://testnet.bscscan.com/tx/0x574c8389d1e3e66b83e27450128789abd054eefbfa81c83d4eff16eea388b60f)) | Broadcasted at block `149105497`; RPC confirmed `CONFIDENTIAL_TOKEN == 0xbD875F…e78` & `nextOrgId == 1` |
| `registerOrganization` | `ADMIN` | `0x...` | Org `#1` created |
| `wrap` (`USDCMock → cUSDCMock`) | `ADMIN` | `0x...` | Ciphertext handle emitted |
| `confidentialTransferAndCall` | `ADMIN` | `0x...` | Vault funded (no plaintext amount) |
| `upsertEmployee` (`EMP_A`, `EMP_B`) | `ADMIN` | `0x...` | Salary handles emitted |
| `runPayroll` (Period `#1`) | `ADMIN` | `0x...` | Aggregate & payslip handles emitted |
| `unwrap` + `finalizeUnwrap` | `EMP_A` | `0x...` | `1,000.00 USDCMock` settled 1:1 |
| `setAuditor` (`AUDITOR_2`) | `ADMIN` | `0x...` | Auditor rotated |
| `grantAuditorPeriodAccess` (`#1`) | `ADMIN` | `0x...` | Explicit historical ACL grant |
