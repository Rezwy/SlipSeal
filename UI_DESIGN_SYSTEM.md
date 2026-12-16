# SlipSeal — UI/UX Design System & Interface Specification

> **Konsep Visual:** *Obsidian Vault & Seal Gold*  
> Dirancang untuk **SlipSeal** (*Confidential Web3 Payroll & Selective-Disclosure Treasury on BNB Chain*) agar memenuhi kriteria UX Zama: **"Make encrypted state straightforward to use."**

---

## 1. Filosofi Desain & Arah Estetika

* **Institutional Dark Vault, Bukan "Neon Crypto":** Menggunakan kanvas gelap *Obsidian Navy* yang tenang seperti terminal keuangan modern, sehingga angka gaji, status enkripsi, dan aksi utama langsung menonjol tanpa gangguan visual.
* **Kejelasan State Privasi (*Privacy-First Visual Hierarchy*):** Pengguna harus bisa membedakan dalam 1 detik mana angka yang masih **tersegel di blockchain (`🔒 Sealed`)**, mana yang sudah **dibuka secara lokal (`🔓 Unsealed`)**, dan mana yang sedang **menunggu dekripsi gateway (`⏳ Pending`)**.
* **60-30-10 Color Discipline:**
  * **60%** Base obsidian & slate surfaces (tenang, fokus konten).
  * **30%** Struktur UI netral & aksen *Seal Gold* secara hemat pada logo segel dan tombol aksi primer.
  * **10%** Warna semantik privasi (*Emerald Mint* untuk data terdekripsi, *Sky Cyan* untuk proses async gateway, *Coral Red* untuk error/akses ditolak).

---

## 2. Color Tokens (Siap Pakai untuk Tailwind / `globals.css`)

### 2.1 Dark Mode (Default — Direkomendasikan)

```css
:root {
  /* Base & Surfaces (60%) */
  --bg-canvas: #0B0F17;          /* Deep Obsidian */
  --bg-surface: #111827;         /* Vault Slate (Card / Panel) */
  --bg-elevated: #1A2234;        /* Hover / Dropdown / Modal */
  --bg-muted: #0F1522;           /* Table header / Sidebar */

  /* Borders */
  --border-subtle: rgba(255, 255, 255, 0.08);
  --border-strong: rgba(255, 255, 255, 0.16);

  /* Typography */
  --text-primary: #F8FAFC;       /* Crisp White */
  --text-secondary: #94A3B8;     /* Cool Slate */
  --text-muted: #64748B;         /* Dimmed Label / Ciphertext */

  /* Brand Accent (30% — Seal Gold & BNB Chain Harmony) */
  --brand-primary: #F0B90B;      /* Seal Gold */
  --brand-hover: #E5A93C;        /* Warm Brass Hover */
  --brand-tint: rgba(240, 185, 11, 0.12);
  --brand-text-on-gold: #0B0F17; /* High-contrast dark text on gold CTA */

  /* Semantic Privacy States (10%) */
  --privacy-sealed-bg: rgba(100, 116, 139, 0.16);
  --privacy-sealed-text: #94A3B8;

  --privacy-unsealed-bg: rgba(16, 185, 129, 0.12);
  --privacy-unsealed-text: #34D399;
  --privacy-unsealed-border: rgba(16, 185, 129, 0.30);

  --privacy-pending-bg: rgba(56, 189, 248, 0.12);
  --privacy-pending-text: #38BDF8;

  --status-danger-bg: rgba(244, 63, 94, 0.12);
  --status-danger-text: #FB7185;
}
```

### 2.2 Light Mode (Opsional — *"Clean Corporate Ledger"*)
Jika suatu saat ingin menyediakan *theme toggle*:
* `--bg-canvas`: `#F8FAFC` | `--bg-surface`: `#FFFFFF` | `--border-subtle`: `#E2E8F0`
* `--text-primary`: `#0F172A` | `--text-secondary`: `#475569`
* `--brand-primary`: `#D97706` (atau tombol primer `#0F172A` dengan aksen segel `#D97706`)
* `--privacy-unsealed-text`: `#059669`

---

## 3. Tipografi & Aturan Angka

### 3.1 Font Pairing
* **UI & Heading:** `Plus Jakarta Sans` atau `Inter` (bersih, modern, keterbacaan tinggi).
* **Angka Finansial, Ciphertext & Wallet Address:** `JetBrains Mono` (wajib memakai `font-variant-numeric: tabular-nums;` agar semua kolom nominal di tabel sejajar sempurna).

### 3.2 Skala Tipografi
* **Hero / Vault Balance:** `32px–36px` (`font-semibold`, `tracking-tight`, `tabular-nums`)
* **Page Title:** `24px` (`font-semibold`, `tracking-tight`)
* **Section / Card Title:** `16px–18px` (`font-medium`)
* **Body / Table Cell:** `14px` (`leading-relaxed`)
* **Micro Label / Ciphertext Handle / Badge:** `12px` (`font-mono` untuk hash & handle, `uppercase tracking-wider` untuk header tabel).

---

## 4. Layout, Spacing & Elevation

* **App Shell (Dashboard Pages `/employer`, `/employee`, `/auditor`):**
  * **Left Sidebar (`240px` fixed di desktop, collapsible drawer di mobile):** Logo **SlipSeal** (ikon segel emas), navigasi 4 route utama, serta indikator **Active Role** (*Employer / Employee / Auditor*).
  * **Top Utility Bar (`64px`):** Status jaringan (**BSC Testnet · Chain ID 97** — badge hijau jika benar, tombol *"Switch Network"* jika salah), pill saldo gas `tBNB`, dan tombol **Connect Wallet**.
  * **Main Content Container:** `max-width: 1200px`, padding `24px–32px`, jarak antar blok `24px`.
* **Radius & Border:**
  * Card / Panel: `rounded-xl` (`12px`), `1px solid var(--border-subtle)`, tanpa drop-shadow tebal.
  * Button & Input: `rounded-lg` (`8px`), tinggi standar `40px` (`h-10`).
  * Status Pill / Privacy Badge: `rounded-full`.

---

## 5. Komponen Khas SlipSeal (Core UX Differentiators)

### 5.1 `SealedValue` (Komponen Nilai Dual-State)
Setiap saldo atau nominal gaji yang terenkripsi **wajib** memakai komponen ini dengan 3 state jelas:
1. **State `Sealed` (Default sebelum dekripsi):**
   * Tampilan: `•••••• cUSDC` + badge kecil `🔒 Sealed` + sub-teks monospace redup `Handle: 0x9f3a...c21b`.
   * Aksi: Tombol sekunder ramping **"Unseal"** (ikon mata/kunci).
2. **State `Decrypting` (Saat user menandatangani EIP-712):**
   * Tampilan: Spinner halus + teks `"Waiting for wallet signature..."` / `"Decrypting locally..."`.
3. **State `Unsealed` (Setelah `userDecrypt()` berhasil):**
   * Tampilan: Nominal asli dalam `JetBrains Mono` warna **Emerald Mint** (`4,500.00 cUSDC`) + badge `🔓 Decrypted Locally`.
   * Aksi: Tombol kecil **"Hide / Re-seal"** untuk menutup kembali tampilan di layar.

### 5.2 `UnshieldTrackerModal` (Modal 2-Step Unwrap `cUSDCMock` → `USDCMock`)
Karena proses *unshield* FHE bersifat asinkron (2 tahap), modal ini mencegah kebingungan user:
* **Input:** Jumlah `cUSDCMock` yang ingin dicairkan ke `USDCMock` publik + ringkasan rasio `1:1`.
* **Visual Stepper:**
  * **Step 1 — Request Unwrap (`unwrap`):** Menunggu konfirmasi transaksi wallet.
  * **Step 2 — Gateway Decryption & Finalize (`finalizeUnwrap`):** Badge **Sky Cyan** berkedip lembut *"Verifying FHE decryption proof..."* → berubah menjadi **Emerald Mint** saat `USDCMock` publik masuk ke wallet, lengkap dengan link `View on BscScan`.

### 5.3 `ExplorerComparisonCard` (*"What BscScan Sees vs What You See"*)
Komponen kartu terbelah dua (kiri vs kanan) yang diletakkan di bawah ringkasan transaksi sukses atau di halaman utama:
* **Sisi Kiri (Public Explorer / BscScan):** Background `#0F1522`, label `👁️ Public on BscScan`, menampilkan payload/handle terenkripsi (`0x7a12...e804` — *"Amount Hidden"*), plus link langsung ke `testnet.bscscan.com`.
* **Sisi Kanan (SlipSeal Authorized View):** Background tint Emerald tipis, label `🔓 Only Visible to Authorized Role`, menampilkan nominal asli yang sudah di-*unseal* (`$3,200.00 cUSDC`).

### 5.4 `TestnetSetupBanner` (Khusus Kemudahan Juri Hackathon)
Banner ringkas yang bisa di-dismiss di bagian atas jika saldo `USDCMock` atau `cUSDCMock` user masih `0`:
* Menampilkan 3 status checklist: `1. BSC Testnet (97)` → `2. Get USDCMock` (tombol **Quick Mint**) → `3. Shield to cUSDCMock`.

---

## 6. Wireframe, Referensi Visual & Struktur 4 Halaman

* **Referensi Ilustrasi Mockup (tersimpan di `./design-references/`):**
  1. [`01-landing-explorer-comparison.jpg`](./design-references/01-landing-explorer-comparison.jpg) — Landing page (`/`) + perbandingan *What BscScan Sees vs What You See*.
  2. [`02-employer-console.jpg`](./design-references/02-employer-console.jpg) — Employer Console (`/employer`) dengan 3 metric cards & tabel batch payroll.
  3. [`03-employee-vault-unshield-modal.jpg`](./design-references/03-employee-vault-unshield-modal.jpg) — Employee Payslip Vault (`/employee`) dengan modal *2-Step Unshield Tracker*.

### 6.1 `/` — Landing & Interactive Privacy Demo
* **Top Nav Minimalis:** Logo SlipSeal, link cepat ke `Employer`, `Employee`, `Auditor`, dan tombol `Launch App / Connect Wallet`.
* **Hero Section (Fokus, Tanpa Teks Berlebihan):**
  * Headline kuat: *"Confidential Web3 Payroll. Sealed on BNB Chain."*
  * Subheadline 1–2 kalimat menjelaskan enkripsi FHE Zama + *selective audit*.
  * CTA Utama (*Seal Gold*): **Open Employer Console** | CTA Sekunder: **View My Payslip**.
* **Interactive Preview:** Langsung tampilkan `ExplorerComparisonCard` statis/interaktif di bawah hero agar juri paham produk dalam 5 detik.
* **3-Step Flow Strip:** `1. Shield Treasury` → `2. Run Sealed Payroll` → `3. Unseal & Selective Audit`.

### 6.2 `/employer` — Employer Console *(Inspirasi: Request Finance)*
* **Baris Atas (3 Metric Cards sejajar):**
  1. **Vault Balance (`cUSDCMock`):** Pakai `SealedValue` + tombol **Shield USDCMock**.
  2. **Active Team Members:** Angka jumlah penerima aktif (publik).
  3. **Last Payroll Period:** Status periode terakhir + total agregat (`SealedValue`).
* **Konten Utama (2 Tab atau Split Layout):**
  * **Tab/Panel 1 — Team & Payroll Batch:** Tabel daftar karyawan (`Nama/Label`, `Wallet Address`, `Base Salary [SealedValue]`, `Bonus/Deduction Input`, `Status`) + tombol **+ Add Employee** + tombol utama emas **Run Batch Payroll**.
  * **Tab/Panel 2 — Auditor & Access Control:** Input alamat wallet **Auditor**, status ACL aktif, dan riwayat periode yang dapat diaudit.

### 6.3 `/employee` — Employee Payslip Vault *(Inspirasi: LlamaPay + Sablier)*
* **Kartu Saldo Pribadi (Hero Card di atas):**
  * Menampilkan saldo `cUSDCMock` pribadi menggunakan `SealedValue`.
  * Dua tombol aksi jelas: **Unseal Balance** dan **Unshield to Public USDC** (membuka `UnshieldTrackerModal`).
* **Tabel Riwayat Slip Gaji (`My Sealed Payslips`):**
  * Kolom: `Period`, `Date`, `Organization`, `Net Pay [SealedValue]`, `Tx Proof (BscScan)`, `Action (Unseal)`.
  * Jika user belum pernah menerima gaji di wallet tersebut, tampilkan *Empty State* yang ramah berisi panduan singkat cara mengetes dari `/employer`.

### 6.4 `/auditor` — Selective Audit & Privacy Matrix
* **Panel Verifikasi Agregat:**
  * Input/selector **Organization & Period** → tabel periode berisi kolom `Total Recipients (Public)` dan `Total Payroll Outflow [SealedValue]` dengan tombol **Verify Period Total**.
  * Catatan visual tegas: *"Auditor only has ACL permission for period aggregates. Individual salaries remain inaccessible."*
* **Privacy & ACL Matrix Card:**
  * Tabel ringkas yang menampilkan hak akses per role (*Employer*, *Employee*, *Auditor*, *Public Explorer*) untuk dokumentasi transparan saat demo video.

---

## 7. Checklist Anti-Slop (Quality Gate Sebelum Submit)

* [ ] **Tidak ada angka dummy yang menipu:** Jika data belum di-decrypt, wajib tampilkan state `🔒 Sealed` (jangan tampilkan `$0.00` palsu sebelum `userDecrypt()`).
* [ ] **Kontras & keterbacaan terjaga:** Teks di atas tombol emas `#F0B90B` wajib memakai warna gelap `#0B0F17`, bukan putih.
* [ ] **Loading & Error State lengkap:** Setiap transaksi blockchain menampilkan status *Signing → Confirming on BSC Testnet → Confirmed*, serta pesan error yang jelas jika user menolak signature atau kekurangan `tBNB`.
* [ ] **Responsif untuk perekaman video 3 menit:** Pastikan tampilan terlihat tajam dan tidak terpotong pada resolusi `1440×900` atau `1280×720` saat merekam demo HackQuest.
