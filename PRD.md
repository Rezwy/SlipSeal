# SlipSeal — Product Requirements Document (PRD) & Project Brief

> **Confidential Web3 Payroll & Selective-Disclosure Treasury on BNB Chain**  
> Dibangun untuk **BNB Privacy Hackathon** — Track **Zama: Confidential Onchain Finance**

---

## 1. Ringkasan Eksekutif & Konteks Kompetisi

### 1.1 Ringkasan Produk
**SlipSeal** adalah aplikasi payroll dan manajemen treasury Web3 berbasis privasi di **BNB Smart Chain** yang menggunakan **Fully Homomorphic Encryption (FHE)** melalui **Zama Protocol**. SlipSeal memungkinkan organisasi, startup, dan DAO menyimpan dana kas dan menyalurkan gaji tim secara on-chain **tanpa membocorkan nominal gaji individu maupun total saldo kas ke blockchain explorer (BscScan)**—sambil tetap menyediakan mekanisme *selective disclosure* agar:
1. **Karyawan** dapat membuka (*unseal*) slip gaji miliknya sendiri dan mencairkan (`unwrap`) saldo rahasia menjadi token publik 1:1.
2. **Auditor / Compliance** dapat memverifikasi total agregat pengeluaran payroll tanpa pernah melihat gaji per individu.

### 1.2 Detail Hackathon & Target Track
* **Event:** BNB Privacy Hackathon ([HackQuest](https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon))
* **Track:** **Zama — Confidential Onchain Finance**
* **Pool Hadiah:** **10.000 USD equivalent (`10.000 cUSDT`)** untuk hingga **5 pemenang** (usulan pembagian: `3.500 / 2.500 / 2.000 / 1.000 / 1.000 cUSDT`).
* **Deadline Submit:** **15 Januari 2027 pukul 23:59 UTC** *(16 Januari 2027 pukul 06:59 WIB)*
* **Pengumuman Pemenang:** 22 Januari 2027 pukul 23:59 UTC *(23 Januari 2027 pukul 06:59 WIB)*
* **Zama Developer Office Hours:** Selasa, **22 Desember 2026 pukul 10:00 UTC (17:00 WIB)** — [Daftar di Luma](https://luma.com/zama-bnb-workshop)
* **Kontak Teknis Zama:** `developer@zama.org`

### 1.3 Kriteria Penilaian Juri (Wajib Menjadi Kompas Desain)
1. **Use Case:** Menunjukkan apa yang menjadi mungkin ketika data finansial tetap rahasia.
2. **Confidentiality Design:** Menjelaskan secara tegas **apa yang tetap terenkripsi** dan **siapa saja yang berhak mendekripsinya**.
3. **Functionality:** Aplikasi berjalan penuh (*end-to-end*) di **BNB Smart Chain Testnet**.
4. **User Experience (UX):** Membuat state terenkripsi terasa sederhana, jelas, dan mudah dipakai oleh pengguna biasa.
5. **Mainnet Readiness:** Kode bersih, teruji (unit test lengkap), terdokumentasi rapi, dan memiliki rencana jelas menuju produksi/mainnet.

### 1.4 Deliverables Wajib Saat Pengumpulan
1. **Project Codebase** (repo publik dengan smart contract + frontend + test + dokumentasi jelas).
2. **Live App Website** (terhubung ke deployment **BSC Testnet**).
3. **Video Pitch berdurasi 3 menit** (menunjukkan alur end-to-end + perbandingan tampilan terenkripsi di BscScan vs tampilan terdekripsi di SlipSeal).
4. **X (Twitter) Thread atau Artikel** yang memperkenalkan SlipSeal.
5. **Dokumentasi Arsitektur Privasi** (penjelasan eksplisit: data apa yang terenkripsi, siapa yang bisa mendekripsi, dan *path to mainnet*).

---

## 2. Latar Belakang Masalah & Solusi

### 2.1 Masalah
Di blockchain publik seperti BNB Smart Chain, seluruh transfer token ERC-20/BEP-20 bersifat transparan:
* Jika perusahaan/DAO menggaji tim langsung on-chain, **siapa pun bisa melihat gaji tiap karyawan**, memicu kecemburuan internal dan kebocoran struktur biaya ke kompetitor.
* Saldo kas treasury perusahaan terpampang bebas di BscScan.
* Solusi privasi yang mengorbankan auditabilitas menyulitkan kebutuhan akuntansi dan kepatuhan perusahaan.

### 2.2 Solusi SlipSeal
SlipSeal menggabungkan token konfidensial berbasis FHE (`ERC-7984`, direpresentasikan oleh `cUSDCMock` di BSC Testnet) dengan kontrak payroll FHEVM dan antarmuka Web3 kelas SaaS:
* **Opaque on Explorer:** Seluruh penyimpanan saldo, besaran gaji, bonus/potongan, dan transfer antar-alamat disimpan sebagai *ciphertext* (`euint`).
* **Selective Disclosure via ACL:** Kontrak mengatur **Access Control List (ACL)** secara ketat per data terenkripsi.
* **Intuitive Encrypted UX:** Pengguna tidak perlu memahami kriptografi FHE—UI memperjelas status *Sealed vs Unsealed*, alur tanda tangan EIP-712 untuk `userDecrypt()`, dan *2-step progress tracker* untuk proses *async unwrap* ke token publik.

---

## 3. Target Pengguna & User Personas

| Persona | Peran | Kebutuhan Utama |
| :--- | :--- | :--- |
| **Employer / DAO Admin** | Pendana kas & pengelola payroll | Mengisi kas (`USDCMock → cUSDCMock`), mengelola daftar tim, menjalankan batch payroll terenkripsi, dan mengatur akses Auditor. |
| **Employee / Contributor** | Penerima gaji | Melihat riwayat slip gaji tersegel, membuka slip gajinya sendiri (*Unseal*), dan mencairkan (`Unwrap`) menjadi `USDCMock` publik kapan saja. |
| **Auditor / Reviewer** | Pengawas eksternal/internal | Memverifikasi total agregat pengeluaran payroll perusahaan tanpa bisa mengintip nominal gaji per individu. |
| **Hackathon Judge** | Evaluator (menguji semua role) | Mencoba alur penuh dalam < 2 menit lewat *Quick Testnet Faucet*, *Role Switcher* / panduan akun demo, dan melihat bukti transaksi di BscScan. |

---

## 4. Ruang Lingkup Produk (MVP Scope)

> **Prinsip MVP:** Fokus pada **3 pilar fungsional inti** hingga 100% stabil dan teruji di BSC Testnet. Hindari menambah fitur di luar scope sebelum seluruh alur inti mulus.

### 4.1 In-Scope (Wajib Dibangun)
1. **Treasury Vault & Testnet Wrapper (`USDCMock` ↔ `cUSDCMock`):**
   * *Quick Testnet Setup / Faucet Helper* di UI agar juri/user bisa langsung mendapatkan `USDCMock` uji coba (dan panduan tBNB gas faucet).
   * Fungsi *Shield / Wrap* (`USDCMock` → `cUSDCMock`) dan deposit ke Vault payroll perusahaan.
   * Menampilkan saldo Vault terenkripsi (hanya bisa di-*unseal* oleh Employer Admin).
2. **Employee Registry & Encrypted Batch Payroll:**
   * Admin dapat menambah/mengedit/menonaktifkan penerima gaji dalam organisasi.
   * Input nominal **gaji pokok** + **bonus/potongan opsional** dienkripsi di sisi klien memakai Zama SDK (*input proof*) sebelum dikirim ke smart contract.
   * Eksekusi **Run Payroll** dalam satu batch:
     * Menghitung gaji bersih terenkripsi per karyawan dan total pengeluaran periode terenkripsi (komputasi FHE on-chain).
     * Mengecek kecukupan saldo Vault secara terenkripsi.
     * Menyalurkan `cUSDCMock` / mencatat hak klaim terenkripsi untuk tiap karyawan dan mencatat *Payslip Record* per periode.
     * Mengatur izin ACL: **hanya karyawan penerima dan Employer Admin** yang diberi izin dekripsi slip gaji individu; **Auditor** hanya diberi izin dekripsi atas **total agregat pengeluaran periode**.
3. **Employee Payslip Vault & 2-Step Unshield Flow:**
   * Daftar slip gaji tampil dalam kondisi tersegel (`•••••• cUSDC`).
   * Tombol **"Unseal Payslip"** memicu `userDecrypt()` (tanda tangan EIP-712) untuk menampilkan nominal gaji asli secara lokal di browser.
   * Tombol **"Unshield to Public USDC"** menjalankan alur 2 tahap (`unwrap` → verifikasi dekripsi gateway/KMS → `finalizeUnwrap`) dengan indikator status visual yang jelas hingga saldo kembali menjadi `USDCMock` 1:1.
4. **Auditor Selective-Disclosure View & Privacy Comparison Panel:**
   * Halaman khusus Auditor untuk mendekripsi dan memverifikasi **total pengeluaran per periode** tanpa akses ke slip gaji individu.
   * Panel **"What BscScan Sees vs What You See"** yang menautkan langsung ke `testnet.bscscan.com` untuk membuktikan ciphertext di explorer vs hasil dekripsi resmi di UI.

### 4.2 Out-of-Scope (Ditunda untuk Pasca-Hackathon / Roadmap Mainnet)
* Multi-chain bridge lintas jaringan di luar BNB Smart Chain Testnet.
* Integrasi fiat off-ramp / bank transfer langsung.
* Streaming gaji per-detik (*continuous per-second streaming*)—MVP cukup menggunakan *periodic batch payroll* (misal per siklus/periode) agar konsumsi gas FHE hemat dan deterministik.
* Multi-sig governance kompleks (cukup dijelaskan di bagian *Path to Mainnet*).

---

## 5. Model Privasi & Matriks Akses (Confidentiality Design)

Bagian ini menjawab langsung kriteria penilaian #2 Zama (*"explain what stays encrypted and who can decrypt it"*).

| Jenis Data | Status On-Chain | Pihak yang Berhak Mendekripsi (ACL) | Pihak yang TIDAK Bisa Melihat |
| :--- | :--- | :--- | :--- |
| Saldo Kas Vault Perusahaan | Terenkripsi (`euint`) | Employer Admin | Karyawan, Auditor, Publik/BscScan |
| Gaji Pokok, Bonus & Slip Individu | Terenkripsi (`euint`) | Employer Admin + Karyawan Terkait | Karyawan Lain, Auditor, Publik/BscScan |
| Total Pengeluaran Payroll per Periode | Terenkripsi (`euint`) | Employer Admin + Auditor Terdaftar | Karyawan (opsional), Publik/BscScan |
| Alamat Wallet Organisasi & Penerima | Publik (Alamat EVM) | Semua Pihak | *(Metadata alamat tetap publik on-chain)* |
| Nominal saat Unwrap ke `USDCMock` | Publik (Saat Finalisasi) | Semua Pihak (di layer ERC-20 publik) | — *(Karyawan memilih kapan & berapa yang di-unshield)* |

### Pertimbangan Threat Model & Mitigasi
* **Kebocoran lewat Event Log:** Smart contract **tidak boleh** memancarkan nominal gaji dalam event plaintext; event hanya memancarkan metadata non-sensitif (misal `payrollId`, `period`, `recipient`, atau handle terenkripsi).
* **Kebocoran dari Gas / Revert Branching:** Hindari cabang `require` berbasis kondisi nilai terenkripsi yang bisa membocorkan apakah saldo kurang atau gaji lebih besar; gunakan pola penetapan kondisi terenkripsi FHEVM (misal pencairan/transfer bersyarat bernilai 0 jika saldo tidak cukup atau validasi terenkripsi yang aman).
* **Akses Pencabutan (*Revocation*):** Saat Auditor diganti atau karyawan dihapus, ACL untuk periode/entri baru hanya diberikan ke pihak aktif terbaru.

---

## 6. Persyaratan Teknis & Arsitektur Sistem

### 6.1 Target Jaringan & Kontrak Referensi (BSC Testnet)
* **Jaringan:** BNB Smart Chain Testnet (Chain ID: `97`)
* **Konfigurasi RPC & Host Contracts Zama:** Mengacu pada dokumentasi resmi [Chains & RPC — BSC Testnet](https://docs.zama.org/protocol/solidity-guides/foundry/reference/chains-and-rpc#testnet-bnb_smart_chain_testnet)
* **Alamat Kontrak Referensi (tercantum pada track Zama):**
  * `USDCMock`: `0xf468c93b4f9c5fc72698d0674b7c5c61ced124dc`
  * `cUSDCMock`: `0xbD875FBC6048461f703691793049Da082CeF9e78`
  * `Confidential Token Registry`: `0x84c5B9669b1BA109D31096c64AFEF1473Ac4Db43`

### 6.2 Stack Teknologi yang Direkomendasikan
* **Smart Contracts:** Solidity + Zama FHEVM
  * Starter repo: [`zama-ai/fhevm-foundry-template`](https://github.com/zama-ai/fhevm-foundry-template) (dengan `forge-fhevm` & `FhevmTest`) **atau** [`zama-ai/fhevm-hardhat-template`](https://github.com/zama-ai/fhevm-hardhat-template).
  * Referensi token konfidensial: [`OpenZeppelin/openzeppelin-confidential-contracts`](https://github.com/OpenZeppelin/openzeppelin-confidential-contracts) (standar ERC-7984).
  * Bantuan coding agent: [`zama-ai/skills`](https://github.com/zama-ai/skills).
* **Frontend & Integrasi Klien:**
  * **Next.js (App Router) + TypeScript + Tailwind CSS**
  * **Wallet Connection:** wagmi / viem / RainbowKit (dikonfigurasi ke BSC Testnet Chain ID `97`)
  * **FHE Client SDK:** [Zama Protocol SDK](https://docs.zama.org/protocol/sdk) untuk menghasilkan *encrypted inputs* + *input proofs* dan menjalankan `userDecrypt()` (EIP-712) / `publicDecrypt()`.
* **Indexing (Opsional — Nilai Plus):**
  * [Goldsky Decrypted Transfers Pipeline](https://docs.goldsky.com/turbo-pipelines/sources/zama-decrypted-transfers) untuk memuat riwayat transaksi terindeks dengan cepat.

### 6.3 Rancangan Kontrak Utama (`SlipSealPayroll.sol`)
> **Catatan Implementasi:** Nama method impor FHEVM dan signature interface `cUSDCMock` harus diverifikasi langsung terhadap repositori template resmi Zama (`fhevm-foundry-template` / `fhevm-hardhat-template`) pada hari pertama setup.

* **Entitas Data Utama:**
  * `Organization`: `admin`, `auditor`, `vaultBalance` (terenkripsi / saldo `cUSDCMock` milik organisasi), `totalPaidAggregate` per periode (terenkripsi).
  * `Employee`: `wallet`, `encryptedBaseSalary`, `active`, `lastPaidPeriod`.
  * `Payslip`: `periodId`, `recipient`, `encryptedGross`, `encryptedBonusOrDeduction`, `encryptedNetAmount`, `timestamp`, `txReference`.
* **Fungsi Inti Kontrak:**
  1. `registerOrganization()` / setup admin & auditor.
  2. `setAuditor(address auditor)` — mengelola izin auditor.
  3. `upsertEmployee(address employee, externalEuint encryptedSalary, bytes inputProof)` — menambah/memperbarui gaji terenkripsi dan memberi izin ACL ke admin + karyawan.
  4. `depositConfidential(externalEuint encryptedAmount, bytes inputProof)` (atau transfer `cUSDCMock` terenkripsi ke kontrak Vault).
  5. `runPayroll(address[] recipients, externalEuint[] encryptedAdjustments, bytes inputProof)` — menghitung gaji bersih (`base + adjustment`), memperbarui total agregat terenkripsi periode, mentransfer `cUSDCMock` terenkripsi ke penerima, menyimpan `Payslip`, dan menetapkan ACL masing-masing pihak.
  6. `getMyPayslipHandle(uint256 periodId)` / `getPeriodAggregateHandle(uint256 periodId)` — mengembalikan handle ciphertext untuk didekripsi di klien melalui Zama SDK.

---

## 7. Spesifikasi Antarmuka & User Experience (UI/UX)

Karena UX menjadi salah satu poin penilaian utama Zama, desain SlipSeal harus menonjolkan **kejelasan state privasi**:

### 7.1 Bahasa Visual & Komponen Khas SlipSeal
* **Visual Dual-State (`Sealed` vs `Unsealed`):**
  * Angka yang terenkripsi tampil dengan badge segel (mis. `🔒 Sealed Ciphertext` + potongan hash pendek `0x9f3a...c21b`) dan tombol aksi jelas **"Unseal with Wallet"**.
  * Setelah tanda tangan EIP-712 berhasil, angka terbuka dengan animasi halus dan penanda **"🔓 Decrypted Locally (Only Visible to You)"**.
* **Explorer Comparison Drawer / Card:**
  * Setiap transaksi sukses (Deposit, Run Payroll, Unwrap) menampilkan link `View on BscScan` sekaligus kotak perbandingan ringkas: *Explorer melihat `0x...` (ciphertext), sedangkan Anda melihat nominal asli*.
* **2-Step Unshield Tracker:**
  * Modal khusus saat karyawan mencairkan `cUSDCMock` ke `USDCMock` publik dengan 2 langkah eksplisit:
    * Step 1: *Submit Unwrap Request* (konfirmasi tx wallet)
    * Step 2: *Gateway Decryption & Finalize* (status real-time + estimasi proses async hingga `USDCMock` masuk 1:1).

### 7.2 Peta Halaman (Routes)
1. **`/` — Overview & Quick Demo:**
   * Hero pitch SlipSeal + diagram alur 3 langkah (*Shield Treasury → Run Sealed Payroll → Unseal & Verify*).
   * **Role Switcher / Quick Testnet Helper:** Kartu status jaringan (cek apakah sudah di BSC Testnet Chain ID `97`), status saldo `tBNB`, `USDCMock`, dan `cUSDCMock`, plus tombol bantu mint/wrap.
2. **`/employer` — Employer Console:**
   * Ringkasan Vault (`Unseal Vault Balance`, tombol `Shield USDCMock`).
   * Tabel Manajemen Tim (tambah karyawan, input gaji rahasia, status aktif).
   * Panel **Run Payroll**: pilih karyawan, tambahkan bonus/potongan terenkripsi, preview estimasi jumlah penerima, eksekusi 1 klik.
   * Pengaturan alamat **Auditor**.
3. **`/employee` — My Sealed Payslips:**
   * Kartu saldo `cUSDCMock` pribadi (*Unseal Balance* + tombol *Unshield to Public USDC*).
   * Daftar slip gaji per periode dengan status *Sealed / Unsealed* dan tombol *Unseal Payslip*.
4. **`/auditor` — Selective Audit & Privacy Matrix:**
   * Tabel audit per periode: Auditor mengklik **Verify Period Total** untuk mendekripsi hanya total agregat pengeluaran tanpa melihat rincian per karyawan.
   * Tabel statis/interaktif **Privacy & ACL Matrix** yang menjelaskan desain keamanan SlipSeal secara transparan.

### 7.3 Referensi UI/UX & Starter Frontend (Siap Dipoles)
* **Referensi Kode & Hook Resmi Zama (Pondasi Integrasi):**
  * [`zama-ai/fhevm-react-template`](https://github.com/zama-ai/fhevm-react-template) — Starter React + Next.js dengan Zama provider, Wagmi/RainbowKit, serta pola baca/tulis/dekripsi state terenkripsi.
  * [`zama-ai/dapps` (`./packages/erc7984example`)](https://github.com/zama-ai/dapps) — Contoh resmi UI React berinteraksi dengan token konfidensial **ERC-7984** (standar `cUSDCMock`).
  * [`zama-ai/sdk`](https://github.com/zama-ai/sdk) — Menyediakan `@zama-fhe/sdk` dan `@zama-fhe/react-sdk` (`ZamaProvider`, `useConfidentialBalance`, `useConfidentialBalances`, `useConfidentialTransfer`).
* **Inspirasi Layout & Alur Produk Web3 Payroll Nyata:**
  * **Request Finance** (`requestfinance.com`) — Inspirasi halaman `/employer` & `/auditor`: posisi kas di atas, tabel batch payout rapi, serta alur approval & audit trail bergaya B2B SaaS.
  * **LlamaPay** — Inspirasi halaman `/employee`: pemisahan peran ringkas antara deposit vault oleh Employer dan portal *self-serve* untuk Employee.
  * **Sablier** (`sablier.com`) — Inspirasi visualisasi kartu status saldo (*Sealed vs Unsealed* dan *2-Step Unshield Tracker*).
* **Starter Dashboard Next.js + shadcn/ui (Tinggal Poles Tampilan):**
  * `arhamkhnz/next-shadcn-admin-dashboard` (*Studio Admin*) — Memiliki layout multi-dashboard siap pakai termasuk varian **Finance**, sidebar bersih, dan preset tema yang mudah disesuaikan.
  * `kiranism/next-shadcn-dashboard-starter` — Boilerplate Next.js App Router + shadcn/ui + TanStack Table + Recharts untuk tabel tim, riwayat slip gaji, dan form.
  * `21st.dev` / shadcn/ui blocks — Referensi komponen UI modern (kartu metrik, stepper modal, tabel responsif).

---

## 8. Non-Functional Requirements & Keamanan

* **Keamanan Kunci & Privasi Sisi Klien:** Hasil `userDecrypt()` hanya disimpan di state memori browser selama sesi aktif (tidak dikirim ke server analitik atau disimpan plaintext di `localStorage` tanpa persetujuan).
* **Penanganan Error yang Ramah:** Tangani dengan jelas kasus salah jaringan (tombol *Switch to BSC Testnet*), saldo `tBNB` gas kosong, atau proses *async decrypt* yang sedang menunggu konfirmasi gateway.
* **Test Coverage:** Seluruh skenario kontrak utama wajib diuji menggunakan `forge-fhevm` (`FhevmTest`) atau FHEVM Hardhat plugin, mencakup:
  * Happy path: Wrap → Deposit → Add Employee → Run Payroll → Employee Decrypt → Auditor Decrypt Aggregate → Unwrap.
  * Security / Negative tests: Karyawan A gagal mendekripsi slip Karyawan B; Auditor gagal mendekripsi slip individu; Non-admin gagal menjalankan `runPayroll` atau `setAuditor`; Penanganan saldo Vault tidak mencukupi.

---

## 9. Rencana Eksekusi 30 Hari (16 Des 2026 – 15 Jan 2027)

| Fase | Rentang Tanggal | Target Utama |
| :--- | :--- | :--- |
| **Fase 1: Setup & Verifikasi FHEVM** | 16–19 Des 2026 | Clone template resmi Zama (`fhevm-foundry-template` / `fhevm-hardhat-template`), tes lokal FHEVM, verifikasi interaksi `USDCMock` & `cUSDCMock` di BSC Testnet (`97`). |
| **Milestone: Office Hours Zama** | **22 Des 2026 (17:00 WIB)** | Hadiri [Zama Workshop](https://luma.com/zama-bnb-workshop) untuk validasi desain kontrak & ACL SlipSeal. |
| **Fase 2: Smart Contract & Unit Tests** | 20–29 Des 2026 | Implementasi `SlipSealPayroll.sol`, integrasi `cUSDCMock`, ACL karyawan + auditor, dan lulus semua unit test positif & negatif. |
| **Fase 3: Fullstack & UI/UX Polish** | 30 Des 2026 – 7 Jan 2027 | Bangun 4 halaman Next.js + Zama SDK (`input proof`, `userDecrypt`), 2-step Unshield modal, Explorer Comparison widget, dan Testnet Faucet helper. |
| **Fase 4: E2E Testnet QA & Docs** | 8–12 Jan 2027 | Deploy final di BSC Testnet, uji multi-wallet (Admin, 2 Employee, 1 Auditor), tulis `README.md` + arsitektur privasi + rencana mainnet. |
| **Fase 5: Video Demo, X Thread & Submit** | 13–15 Jan 2027 | Rekam video demo ≤ 3 menit, terbitkan X thread/artikel, final check 4 link HackQuest, submit sebelum **15 Jan 2027 23:59 UTC**. |

---

## 10. Daftar Referensi & Tautan Resmi

* **Halaman Hackathon:** [BNB Privacy Hackathon (HackQuest)](https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon)
* **Zama Protocol Docs:** [docs.zama.org/protocol](https://docs.zama.org/protocol)
* **Foundry Guide & Template:** [Foundry Quickstart](https://docs.zama.org/protocol/solidity-guides/foundry/quickstart) | [fhevm-foundry-template](https://github.com/zama-ai/fhevm-foundry-template)
* **Hardhat Guide & Template:** [Hardhat Tutorial](https://docs.zama.org/protocol/solidity-guides/hardhat/tutorial) | [fhevm-hardhat-template](https://github.com/zama-ai/fhevm-hardhat-template)
* **Zama SDK & Confidential Contracts:** [Zama SDK](https://docs.zama.org/protocol/sdk) | [zama-ai/sdk](https://github.com/zama-ai/sdk) | [OpenZeppelin Confidential Contracts](https://github.com/OpenZeppelin/openzeppelin-confidential-contracts) | [Zama Coding Agent Skills](https://github.com/zama-ai/skills)
* **Frontend Templates & Examples:** [fhevm-react-template](https://github.com/zama-ai/fhevm-react-template) | [ERC-7984 React Example](https://github.com/zama-ai/dapps) | [awesome-zama](https://github.com/zama-ai/awesome-zama)
* **BSC Testnet Config & Explorers:** [Zama BSC Testnet Config](https://docs.zama.org/protocol/solidity-guides/foundry/reference/chains-and-rpc#testnet-bnb_smart_chain_testnet) | [cUSDCMock](https://testnet.bscscan.com/address/0xbD875FBC6048461f703691793049Da082CeF9e78) | [USDCMock](https://testnet.bscscan.com/token/0xf468c93b4f9c5fc72698d0674b7c5c61ced124dc#transactions) | [Confidential Token Registry](https://testnet.bscscan.com/address/0x84c5B9669b1BA109D31096c64AFEF1473Ac4Db43)
* **Indexing & Komunitas:** [Goldsky Decrypted Transfers](https://docs.goldsky.com/turbo-pipelines/sources/zama-decrypted-transfers) | [BNB Hack Telegram](https://t.me/+MhiOLT0YUnlmNWFk) | [BNB Chain Discord](https://discord.gg/bnbchain)
