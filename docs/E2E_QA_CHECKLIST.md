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
- [x] Connect `ADMIN` wallet (`0x2d0b…1833`); verify top badge reads `BSC Testnet · 97` (green) and `tBNB` balance renders (`0.2880 tBNB`).
- [x] Confirm **Quick Testnet Setup** banner shows Step 1 complete.
- [x] Click **Mint 10,000 USDCMock**; wait for tx confirmation.
- [x] Click **Shield** → confirm approve + wrap txs ([tx `0xaee9…c47c`](https://testnet.bscscan.com/tx/0xaee9bbcf3342d4e2a4aef906fbedd770dc08afa9aa8eb4a62155afbefa0bc47c)).
- [x] Verify **Confidential cUSDC** updates to a non-zero handle; click **Unseal** → sign EIP-712 → confirm `$10,000.00 cUSDC` appears in Emerald (Public `USDCMock`: `8,000.00 USDC`).
- [x] Confirm no plaintext amount appears in `cUSDCMock` events on BscScan.

### B. Register Organization & Fund Vault (`ADMIN` on `/employer`)
- [x] Confirm top bar displays `Live BSC Testnet` (not `Interactive Preview`).
- [x] In **Register Your Organization**, enter `SlipSeal QA Org` + `AUDITOR_1` (`0x7415…6827`) → submit → confirm tx ([tx `0xffa9…af21`](https://testnet.bscscan.com/tx/0xffa9b25094eb2f2de2b1e55fe8d0ea364c72cd0e518be4f1ff087fd54c0faf21)).
- [x] Confirm Org `#2` (`SlipSeal QA Org`) is created and selected.
- [x] Click **Deposit / Withdraw** → tab **Deposit** → enter `6000` → click **Deposit Encrypted** (1-tx `confidentialTransferAndCall`, [tx `0xcb65…c4ea`](https://testnet.bscscan.com/tx/0xcb653decc81736a45c10bd2185ef203f83595a8dc6de16df6bc32279471ac4ea)).
- [x] Click **Unseal** on **Vault Balance** card → confirm `$6,000.00 cUSDC` deposited.

### C. Register Employees (`ADMIN` on `/employer`)
- [x] Click **+ Add Employee** → wallet `EMP_A` (`0x0cF9…8586`), salary `2000` → **Encrypt & Save** → confirm tx ([tx `0x55c6…b6db`](https://testnet.bscscan.com/tx/0x55c646962b6f2bee319af80cc5bfc632f460c02cdc2e61987bae889e397bb6db)).
- [x] Click **+ Add Employee** → wallet `EMP_B` (`0xf285…a18D`), salary `1500` → **Encrypt & Save** → confirm tx ([tx `0x9f9c…7387`](https://testnet.bscscan.com/tx/0x9f9c92af9333669c9a311b295365b42c939ebe43a2c91a2f04de64ab902c7387)).
- [x] Check BscScan tx logs for `EmployeeUpserted`: only `orgId`, `employee`, and `bytes32 salaryHandle` emitted (no plaintext salary).

### D. Execute Confidential Batch Payroll Period #1 (`ADMIN` on `/employer`)
- [x] Set Period label to `Period 1 — QA`.
- [x] Enter `EMP_A` Bonus = `200`, Deduction = `0`.
- [x] Enter `EMP_B` Bonus = `0`, Deduction = `150`.
- [x] Click **Run Batch Payroll** → confirm single batched proof encryption + tx ([tx `0x4c11…f02e`](https://testnet.bscscan.com/tx/0x4c1196c2aafd8e9c072ab8ccafa7f28cd9c57f4b6acee1fa3631b26f813af02e)).
- [x] Confirm `Vault Balance` unseals to **`$2,450.00 cUSDC`** (`6000 - (2200 + 1350)`, Handle `0x5c7e…0500`).
- [x] Confirm `Last Payroll Period` total equals **`$3,550.00 cUSDC`**.
- [x] Check BscScan tx logs for `PayslipRecorded` and `PayrollExecuted`: zero plaintext numbers visible.

### E. Employee Decrypt & 2-Step Unshield (`EMP_A` on `/employee`)
- [x] Switch wallet to `EMP_A` (`0x0cF9…8586`); previous admin decrypted cache is wiped.
- [x] On `/employee`, click **Unseal Balance** → confirm `$2,700.00 cUSDC` (`$500` prior balance + `$2,200` Period #1 net pay).
- [x] On `Period #1`, click **Unseal** → confirm Net **`$2,200.00 cUSDC`** with breakdown `Gross $2,200.00 · Bonus $200.00 · Deduct $0.00`.
- [x] Click **Unshield to Public USDC** → enter `1000` → complete Step 1 (`unwrap`, [tx `0x90e9…57f8`](https://testnet.bscscan.com/tx/0x90e9abe7165447d09b871b37c9c2e0bf0ec6c81149dc441e929fa87f535c57f8)) and Step 2 (`finalizeUnwrap`, [tx `0x24b0…2009`](https://testnet.bscscan.com/tx/0x24b03448da3115ad683064537b4c8941ae61a502db4a7bd3874e145e63c52009)).
- [x] Verify on-chain `1,000.00 USDCMock` settled 1:1 to `EMP_A` (`Public USDCMock`: `$500.00` → `$1,500.00`), and remaining `cUSDCMock` unseals to **`$1,700.00 cUSDC`** (`Handle: 0x8e2a…0500`).

### F. Selective Auditor Verification (`AUDITOR_1` on `/auditor`)
- [x] Switch wallet to `AUDITOR_1` (`0x7415…6827`).
- [x] On `/auditor`, select **Org #2** (`SlipSeal QA Org`).
- [x] Click **Verify Period Total** on `#1 Period 1 — QA` → confirm **`$3,550.00 cUSDC`** (`Decrypted Locally`, Handle `0x5c4c…0500`).

---

## 3. Negative ACL & Security Verification (Must Fail / Stay Sealed)

- [x] **Cross-Employee Denial** *(Verified live read-only on `ZAMA_ACL` `0x9Adac8…ac36` at BSC Testnet block `149717093` + `test_aclIsolationAcrossRoles`)*:
  - `EMP_B` (`0xf285…a18D`) against ALL 5 `EMP_A` (`0x0cF9…8586`) handles (`baseSalary` `0xa2cf…0500`, `payslipGross`, `payslipBonus`, `payslipDed`, `payslipNet` `0x9d43…0500`): `isAllowed == false` and `persistAllowed == false`.
  - Positive control: `EMP_A` on own `baseSalary` & `payslipNet` returned `isAllowed == true`, `persistAllowed == true`.
- [x] **Auditor Cannot Read Individual Salaries** *(Verified live read-only on `ZAMA_ACL` `0x9Adac8…ac36` at BSC Testnet block `149717093` + `test_aclIsolationAcrossRoles`)*:
  - Both `AUDITOR_1` (`0x7415…6827`) and `AUDITOR_2` (`0x675C…199E`) returned `isAllowed == false` and `persistAllowed == false` on `EMP_A` `baseSalary`, `payslipNet` (plus `gross`/`bonus`/`ded` for `AUDITOR_2`), `vaultBalance` (`0x5c7e…0500`), and `allTimeTotal` (`0x29f0…0500`).
  - Positive control: both `AUDITOR_1` and `AUDITOR_2` returned `isAllowed == true` on `Period #1` aggregate total (`0x5c4c…0500`).
- [x] **Auditor Rotation (`ADMIN` → `AUDITOR_2` `0x675c…199e` on `Org #2`)**:
  1. Switched to `ADMIN` on `/employer` → tab **Auditor & ACL** → updated auditor from `0x7415…6827` to `0x675c…199e` ([tx `0x8ebd…edb0`](https://testnet.bscscan.com/tx/0x8ebd5cecfb2a148beb333b5460dd3e9071f72578656b69ba8b0d7e95de0bedb0)).
  2. Verified ungranted historical periods return `ACL denied or signature rejected` (also confirmed on `Org #1` Period `#2` prior to grant).
  3. Switched to `ADMIN` → **Explicit Historical Grant** → period `1` → clicked **Grant Period Total** ([tx `0x3776…652b`](https://testnet.bscscan.com/tx/0x377648de3a8ad7a963e1d40d59afcafd5bfd9a900e4e6d7cae949cefea8e652b)).
  4. Switched back to `AUDITOR_2` (`0x675c…199e`) → selected `Org #2` → clicked **Verify Period Total** on `#1 Period 1 — QA` → confirmed **`$3,550.00 cUSDC`** (`Decrypted Locally`, Handle `0x5c4c…0500`).
- [x] **Unauthorized Admin Rejection** *(Verified live via `eth_call` simulation from `EMP_A` against `0xAb14…1929` at BSC Testnet block `149717093` + `test_nonAdminRejectedEverywhere`)*:
  - `setAuditor(2, EMP_A)` → reverted `UnauthorizedAdmin(2, 0x0cF9F7a662D73896C792Ff323E42238958E28586)` (`0x932eb78c…`).
  - `upsertEmployee(2, EMP_B, …)` → reverted `UnauthorizedAdmin(2, 0x0cF9F7a662D73896C792Ff323E42238958E28586)` (`0x932eb78c…`).
  - `runPayroll(2, "Hack", …)` → reverted `UnauthorizedAdmin(2, 0x0cF9F7a662D73896C792Ff323E42238958E28586)` (`0x932eb78c…`).
- [ ] **Overdraft Non-Revert (Optional Live Broadcast — Covered by Foundry FHEVM Tests)**: Verified passing in `forge test` (`test_withdrawConfidentialPartialAndOverdraft` & `test_insufficientVaultDoesNotRevertAndPaysZero`, confirming branchless `FHE.select` transfers encrypted `0` with no revert and leaves vault balance unchanged). Live BSC Testnet broadcast requires a signed wallet tx + client-side relayer proof for `withdrawConfidential(2, enc(99999), proof)`.

---

## 4. Live Transaction Log (Fill After Broadcast)

| Step | Actor | Tx Hash / Address | BscScan Result |
| :--- | :--- | :--- | :--- |
| Deploy `SlipSealPayroll` | `ADMIN` (`0x2d0b…1833`) | [`0xAb140533Ff53140be2427aB24FBA69BF55F01929`](https://testnet.bscscan.com/address/0xAb140533Ff53140be2427aB24FBA69BF55F01929) ([tx `0x574c…8b60f`](https://testnet.bscscan.com/tx/0x574c8389d1e3e66b83e27450128789abd054eefbfa81c83d4eff16eea388b60f)) | Broadcasted at block `149105497`; RPC confirmed `CONFIDENTIAL_TOKEN == 0xbD875F…e78` |
| `registerOrganization` (`Org #2`) | `ADMIN` (`0x2d0b…1833`) | [`0xffa9…af21`](https://testnet.bscscan.com/tx/0xffa9b25094eb2f2de2b1e55fe8d0ea364c72cd0e518be4f1ff087fd54c0faf21) | `SlipSeal QA Org` created with `AUDITOR_1` (`0x7415…6827`) |
| `wrap` (`USDCMock → cUSDCMock`) | `ADMIN` (`0x2d0b…1833`) | [`0xaee9…c47c`](https://testnet.bscscan.com/tx/0xaee9bbcf3342d4e2a4aef906fbedd770dc08afa9aa8eb4a62155afbefa0bc47c) | Ciphertext handle emitted; unsealed `$10,000.00 cUSDC` |
| `confidentialTransferAndCall` | `ADMIN` (`0x2d0b…1833`) | [`0xcb65…c4ea`](https://testnet.bscscan.com/tx/0xcb653decc81736a45c10bd2185ef203f83595a8dc6de16df6bc32279471ac4ea) | Org `#2` vault funded (`$6,000.00 cUSDC`, no plaintext amount) |
| `upsertEmployee` (`EMP_A`, `EMP_B`) | `ADMIN` (`0x2d0b…1833`) | [`0x55c6…b6db`](https://testnet.bscscan.com/tx/0x55c646962b6f2bee319af80cc5bfc632f460c02cdc2e61987bae889e397bb6db), [`0x9f9c…7387`](https://testnet.bscscan.com/tx/0x9f9c92af9333669c9a311b295365b42c939ebe43a2c91a2f04de64ab902c7387) | `0x0cF9…8586` (`$2,000`) & `0xf285…a18D` (`$1,500`) salary handles emitted |
| `runPayroll` (Org `#2`, Period `#1`) | `ADMIN` (`0x2d0b…1833`) | [`0x4c11…f02e`](https://testnet.bscscan.com/tx/0x4c1196c2aafd8e9c072ab8ccafa7f28cd9c57f4b6acee1fa3631b26f813af02e) | 2 `PayslipRecorded` + `PayrollExecuted` (`$3,550.00` aggregate; `$2,450.00` vault remaining) |
| `unwrap` + `finalizeUnwrap` | `EMP_A` (`0x0cF9…8586`) | [`0x90e9…57f8`](https://testnet.bscscan.com/tx/0x90e9abe7165447d09b871b37c9c2e0bf0ec6c81149dc441e929fa87f535c57f8), [`0x24b0…2009`](https://testnet.bscscan.com/tx/0x24b03448da3115ad683064537b4c8941ae61a502db4a7bd3874e145e63c52009) | `1,000.00 USDCMock` settled 1:1 (`$500` → `$1,500` public; `$2,700` → `$1,700` cUSDC) |
| `setAuditor` (`AUDITOR_2`) | `ADMIN` (`0x2d0b…1833`) | [`0x8ebd…edb0`](https://testnet.bscscan.com/tx/0x8ebd5cecfb2a148beb333b5460dd3e9071f72578656b69ba8b0d7e95de0bedb0) | Org `#2` auditor rotated `0x7415…6827` → `0x675c…199e` |
| `grantAuditorPeriodAccess` (`#1`) | `ADMIN` (`0x2d0b…1833`) | [`0x3776…652b`](https://testnet.bscscan.com/tx/0x377648de3a8ad7a963e1d40d59afcafd5bfd9a900e4e6d7cae949cefea8e652b) | Historical ACL granted for Org `#2` Period `#1`; `AUDITOR_2` decrypted `$3,550.00 cUSDC` |
