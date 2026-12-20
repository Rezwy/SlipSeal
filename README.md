# SlipSeal

> **Confidential Web3 Payroll & Selective-Disclosure Treasury on BNB Chain**  
> Built for the **BNB Privacy Hackathon** — Track **Zama: Confidential Onchain Finance**  
> **Live App:** [`https://slipseal.vercel.app`](https://slipseal.vercel.app) · **Contract (`SlipSealPayroll`):** [`0xAb14…1929`](https://testnet.bscscan.com/address/0xAb140533Ff53140be2427aB24FBA69BF55F01929)

SlipSeal lets organizations, startups, and DAO teams hold treasury reserves and disburse batch payroll on **BNB Smart Chain Testnet (Chain ID 97)** using **Zama FHEVM** and **ERC-7984 (`cUSDCMock`)** — keeping vault balances, individual salaries, bonuses, deductions, and period totals encrypted as `euint64` ciphertexts on-chain.

---

## Key Capabilities

- **Encrypted Treasury Vault (`USDCMock` ↔ `cUSDCMock`)** — Wrap public ERC-20 `USDCMock` into confidential `cUSDCMock` (1:1), deposit into an isolated per-organization vault via 1-transaction `confidentialTransferAndCall`, and withdraw without leaking balances on overdraft.
- **Confidential Batch Payroll** — Encrypt salaries, bonuses, and deductions client-side with Zama input proofs. On-chain FHE arithmetic clamps deductions to gross, guards bonus overflow, and pays `0` instead of reverting when the vault balance is insufficient (eliminating revert-branch leakage).
- **Selective Disclosure via FHEVM ACL** —
  - **Employer Admin**: decrypts vault balance, all-time cumulative outflow, employee salaries, payslips, and period aggregates.
  - **Employee**: decrypts only their own payslips via EIP-712 (`userDecrypt`) and unshields `cUSDCMock` back to public `USDCMock` 1:1 through a 2-step async Gateway/KMS tracker.
  - **Auditor**: decrypts only period aggregate totals (with explicit historical grants required after auditor rotation), never individual salaries.
- **Privacy-First Frontend UX** — Built with Next.js 16, TypeScript, Tailwind CSS, wagmi/viem, `@zama-fhe/react-sdk`, and `motion`, featuring `SealedValue` dual-state controls (`Sealed` → `Signing EIP-712` → `Decrypted Locally`), the `"What BscScan Sees vs What You See"` comparison panel, and a 2-step `UnshieldModal`.

---

## Architecture Overview

```mermaid
flowchart LR
    U["Browser Wallet (Admin / Employee / Auditor)"]
    FE["SlipSeal Next.js App"]
    PX["Relayer Proxy (/api/relayer/97/*)"]
    ZM["Zama Testnet Relayer & KMS"]
    CT["SlipSealPayroll.sol (BSC Testnet 97)"]
    TK["cUSDCMock (ERC-7984) & USDCMock"]
    EX["BscScan (Sees Ciphertext Handles Only)"]

    U -->|"EIP-712 userDecrypt & Tx Signatures"| FE
    FE -->|"Client-side Encrypted Inputs & Proofs"| PX
    PX --> ZM
    FE -->|"wagmi / viem Contract Calls"| CT
    FE -->|"Wrap / TransferAndCall / Unwrap"| TK
    CT -->|"confidentialTransfer & FHE.allow ACL"| TK
    CT -.->|"Public Metadata & Ciphertext Handles"| EX
```

---

## BSC Testnet Contracts (Chain ID `97`)

Verified live via `contracts/script/CheckBscTestnet.s.sol` at block **`149037880`**:

| Contract | Address | Details |
| :--- | :--- | :--- |
| **`USDCMock`** | [`0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC`](https://testnet.bscscan.com/address/0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC) | `USD Coin (Mock)`, 6 decimals, mintable testnet ERC-20 |
| **`cUSDCMock`** | [`0xbD875FBC6048461f703691793049Da082CeF9e78`](https://testnet.bscscan.com/address/0xbD875FBC6048461f703691793049Da082CeF9e78) | `Confidential USDC (Mock)`, ERC-7984 wrapper, `rate: 1`, `protocolId: 10001` |
| **`ConfidentialTokenRegistry`** | [`0x84c5B9669b1BA109D31096c64AFEF1473Ac4Db43`](https://testnet.bscscan.com/address/0x84c5B9669b1BA109D31096c64AFEF1473Ac4Db43) | Maps `USDCMock` ↔ `cUSDCMock` (`1` registered pair) |
| **`SlipSealPayroll`** | [`0xAb140533Ff53140be2427aB24FBA69BF55F01929`](https://testnet.bscscan.com/address/0xAb140533Ff53140be2427aB24FBA69BF55F01929) | Deployed on BSC Testnet ([tx `0x574c…8b60f`](https://testnet.bscscan.com/tx/0x574c8389d1e3e66b83e27450128789abd054eefbfa81c83d4eff16eea388b60f)) |

Zama FHEVM host contracts on BSC Testnet (all verified deployed):
- `ZAMA_ACL`: `0x9Adac873Ae2f737AF011f0778305Cff0B220ac36`
- `ZAMA_COPROCESSOR`: `0x24f6bBCd97E2FE90E43cb9C32B89A9828d8Ece08`
- `ZAMA_INPUT_VERIFIER`: `0xDd378841F0125656b97818d9d371e1027Df4c424`
- `ZAMA_KMS_VERIFIER`: `0x1F7CAD0c05fDED5F988683AdfDB4F242b310cdcB`
- `ZAMA_PROTOCOL_CONFIG`: `0xC320dd3d4e15D8E4c20dff42fE09Aa936A88b3ED`

### Verified Live E2E Proof (`Org #2` — `SlipSeal QA Org`)

Every core workflow was executed and verified end-to-end on **BSC Testnet (Chain ID `97`)** with real wallets (full checklist in [`docs/E2E_QA_CHECKLIST.md`](./docs/E2E_QA_CHECKLIST.md)):

| Step | Actor | Tx Hash | Verified Result |
| :--- | :--- | :--- | :--- |
| **`wrap`** (`USDCMock → cUSDCMock`) | `ADMIN` | [`0xaee9…c47c`](https://testnet.bscscan.com/tx/0xaee9bbcf3342d4e2a4aef906fbedd770dc08afa9aa8eb4a62155afbefa0bc47c) | Unsealed `$10,000.00 cUSDC` locally |
| **`registerOrganization`** (`Org #2`) | `ADMIN` | [`0xffa9…af21`](https://testnet.bscscan.com/tx/0xffa9b25094eb2f2de2b1e55fe8d0ea364c72cd0e518be4f1ff087fd54c0faf21) | `SlipSeal QA Org` with `AUDITOR_1` |
| **`confidentialTransferAndCall`** | `ADMIN` | [`0xcb65…c4ea`](https://testnet.bscscan.com/tx/0xcb653decc81736a45c10bd2185ef203f83595a8dc6de16df6bc32279471ac4ea) | Org `#2` vault funded (`$6,000.00 cUSDC`) |
| **`upsertEmployee`** (`EMP_A`, `EMP_B`) | `ADMIN` | [`0x55c6…b6db`](https://testnet.bscscan.com/tx/0x55c646962b6f2bee319af80cc5bfc632f460c02cdc2e61987bae889e397bb6db), [`0x9f9c…7387`](https://testnet.bscscan.com/tx/0x9f9c92af9333669c9a311b295365b42c939ebe43a2c91a2f04de64ab902c7387) | Encrypted salary handles (`$2,000`, `$1,500`) |
| **`runPayroll`** (Period `#1`) | `ADMIN` | [`0x4c11…f02e`](https://testnet.bscscan.com/tx/0x4c1196c2aafd8e9c072ab8ccafa7f28cd9c57f4b6acee1fa3631b26f813af02e) | Paid `$3,550.00` aggregate; vault `$2,450.00` left |
| **`unwrap` + `finalizeUnwrap`** | `EMP_A` | [`0x90e9…57f8`](https://testnet.bscscan.com/tx/0x90e9abe7165447d09b871b37c9c2e0bf0ec6c81149dc441e929fa87f535c57f8), [`0x24b0…2009`](https://testnet.bscscan.com/tx/0x24b03448da3115ad683064537b4c8941ae61a502db4a7bd3874e145e63c52009) | `1,000.00 USDCMock` settled 1:1 (`$500` → `$1,500`) |
| **`setAuditor`** (`AUDITOR_2`) | `ADMIN` | [`0x8ebd…edb0`](https://testnet.bscscan.com/tx/0x8ebd5cecfb2a148beb333b5460dd3e9071f72578656b69ba8b0d7e95de0bedb0) | Rotated Org `#2` auditor to `0x675c…199e` |
| **`grantAuditorPeriodAccess`** (`#1`) | `ADMIN` | [`0x3776…652b`](https://testnet.bscscan.com/tx/0x377648de3a8ad7a963e1d40d59afcafd5bfd9a900e4e6d7cae949cefea8e652b) | Historical ACL grant; `AUDITOR_2` decrypted `$3,550.00` |

---

## Repository Layout

```text
SlipSeal/
├── contracts/                   # Foundry + @fhevm/solidity 0.14.9 + @fhevm/forge 0.14.1
│   ├── src/
│   │   ├── SlipSealPayroll.sol  # Core multi-org confidential payroll & ACL contract
│   │   ├── BscTestnetAddresses.sol
│   │   └── interfaces/          # IUSDCMock, IConfidentialUSDC, IERC7984Receiver, Registry
│   ├── script/
│   │   ├── CheckBscTestnet.s.sol
│   │   ├── DeploySlipSeal.s.sol
│   │   └── VerifyDeployment.s.sol
│   └── test/
│       └── SlipSealPayroll.t.sol # 13 positive, negative ACL, overflow, and isolation tests
├── frontend/                    # Next.js 16 App Router + TypeScript + Tailwind + Zama SDK
│   └── src/
│       ├── app/
│       │   ├── page.tsx         # / — Landing, interactive explorer comparison, faucet helper
│       │   ├── employer/        # /employer — Org setup, vault deposit/withdraw, payroll batch, ACL
│       │   ├── employee/        # /employee — Sealed payslips, local decrypt, 2-step unshield modal
│       │   ├── auditor/         # /auditor — Aggregate period verification & ACL matrix
│       │   └── api/relayer/     # Same-origin proxy for Zama testnet relayer
│       ├── components/          # AppShell, SlipSealLogo, SealedValue, Shield/Vault/Unshield modals
│       ├── hooks/               # useSlipSealDecrypt (EIP-712 userDecrypt wrapper)
│       └── lib/                 # ABIs, contracts config, wagmi config, in-memory session cache
├── docs/
│   ├── PRIVACY_ARCHITECTURE.md  # Confidentiality model, ACL matrix, threat model & mitigations
│   ├── PATH_TO_MAINNET.md       # Production readiness roadmap & security checklist
│   └── E2E_QA_CHECKLIST.md      # Multi-wallet BSC Testnet QA protocol & tx log template
├── PRD.md                       # Full product requirements & hackathon timeline
└── UI_DESIGN_SYSTEM.md          # Layout structure & component specifications
```

---

## Quickstart

### 1. Run Smart Contract Tests (No Network Required)

```bash
cd contracts
forge test --summary
```

Current test suite result: **`16 passed; 0 failed; 0 skipped`** (`13` in `SlipSealPayrollTest`, `3` in `FHECounterTest`).

### 2. Verify BSC Testnet Reference Contracts

```bash
cd contracts
forge script script/CheckBscTestnet.s.sol --rpc-url bsc_testnet
```

### 3. Deploy `SlipSealPayroll` to BSC Testnet

Copy `contracts/.env.example` to `contracts/.env`, set a funded testnet deployer `PRIVATE_KEY` (never commit `.env`), and run:

```bash
cd contracts
# Dry-run simulation first
forge script script/DeploySlipSeal.s.sol --rpc-url bsc_testnet

# Broadcast live transaction
forge script script/DeploySlipSeal.s.sol --rpc-url bsc_testnet --broadcast

# Optional BscScan verification (requires BSCSCAN_API_KEY in contracts/.env)
forge verify-contract <DEPLOYED_ADDRESS> src/SlipSealPayroll.sol:SlipSealPayroll \
  --chain bsc-testnet --constructor-args $(cast abi-encode "constructor(address)" 0xbD875FBC6048461f703691793049Da082CeF9e78)

# Post-deploy read-only health check
SLIPSEAL_PAYROLL_ADDRESS=<DEPLOYED_ADDRESS> forge script script/VerifyDeployment.s.sol --rpc-url bsc_testnet
```

### 4. Run the Frontend Locally

```bash
cd frontend
cp .env.example .env.local
# Set NEXT_PUBLIC_SLIPSEAL_PAYROLL_ADDRESS=0xAb140533Ff53140be2427aB24FBA69BF55F01929 in .env.local for live mode
# (Leave empty to explore Interactive Preview mode with seeded local data)
npm install
npm run dev
```

Visit `http://localhost:3000` (check `/`, `/employer`, `/employee`, and `/auditor`).

---

## Application Routes

| Route | Role | Key Flows |
| :--- | :--- | :--- |
| **`/`** | Overview & Judge Helper | Hero pitch, interactive `ExplorerComparisonCard` (`What BscScan Sees vs What You See`), 3-step flow, BSC Testnet status, `Mint 10,000 USDCMock`, `Shield`, and `Unshield` controls |
| **`/employer`** | Employer Admin | Register organization, shield `USDCMock`, 1-tx deposit/withdraw vault (`confidentialTransferAndCall` / `withdrawConfidential`), add/deactivate employees with encrypted salaries, enter encrypted per-employee bonuses & deductions, run batch payroll, rotate auditor, and grant historical period access |
| **`/employee`** | Employee | View & unseal personal `cUSDCMock` balance, unseal payslips with `Gross / Bonus / Deduction / Net` breakdown (strictly in memory), and unshield `cUSDCMock` → `USDCMock` 1:1 via 2-step async tracker |
| **`/auditor`** | Selective Auditor | Verify only period aggregate totals without ACL access to individual salaries, jump to BscScan, and inspect the interactive Privacy & ACL Matrix |

---

## Documentation

- **[PRD.md](./PRD.md)** — Product requirements, hackathon context, criteria, and 30-day roadmap
- **[docs/PRIVACY_ARCHITECTURE.md](./docs/PRIVACY_ARCHITECTURE.md)** — What stays encrypted, who can decrypt it, ACL enforcement, and threat model
- **[docs/PATH_TO_MAINNET.md](./docs/PATH_TO_MAINNET.md)** — Audits, multisig governance, ERC-7984 liquidity, KMS/relayer infra, and scaling plan
- **[docs/E2E_QA_CHECKLIST.md](./docs/E2E_QA_CHECKLIST.md)** — Multi-wallet BSC Testnet verification script (Admin, Employee A, Employee B, Auditor 1, Auditor 2)
- **[contracts/README.md](./contracts/README.md)** — Foundry setup, scripts, and contract test breakdown

---

## License

- Smart contracts: MIT (`SlipSealPayroll.sol`, scripts, interfaces)
- Template dependencies: see [contracts/LICENSE](./contracts/LICENSE)
