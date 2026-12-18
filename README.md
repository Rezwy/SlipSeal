# SlipSeal

> **Confidential Web3 Payroll & Selective-Disclosure Treasury on BNB Chain**  
> Built for the **BNB Privacy Hackathon** — Track **Zama: Confidential Onchain Finance**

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
