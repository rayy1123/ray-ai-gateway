# Ray AI by Ratechs — All-Model AI API Platform

Platform penyedia API Key All-Model OpenAI-compatible + Portal Customer (QRIS Top Up) + Dashboard Admin berbasis **Next.js (App Router)** di **Vercel** dan **Supabase (PostgreSQL)**.

## Fitur Utama

- **Proxy `/v1/*` (`/v1/models`, `/v1/chat/completions`, `/v1/responses`, `/v1/embeddings`, dll.):**
  - Berjalan di Vercel Edge Runtime dengan streaming SSE real-time tanpa buffering.
  - Memvalidasi API key pembeli berawalan `ray-` (tersimpan sebagai hash SHA-256) terhadap status aktif, tanggal kedaluwarsa, kuota request, dan kuota token.
  - Mendukung pasangan `upstream_api_key` (`gk-...`) khusus per pembeli yang dienkripsi AES-256-GCM di database, dengan fallback opsional ke `UPSTREAM_API_KEY`.
  - Menyamarkan error otentikasi & error 5xx upstream tanpa membocorkan URL maupun API key upstream.
- **Portal Customer & Pembayaran QRIS (`/login`, `/register`, `/dashboard`):**
  - Autentikasi unified di `/login` (mendukung customer maupun admin berdasarkan akun yang masuk) dan pendaftaran customer di `/register`.
  - Panduan langkah-demi-langkah di `/dashboard`, pembayaran kuota via QRIS, serta pembuatan & pengelolaan API key `ray-...` mandiri.
- **Dashboard Admin (`/admin`):**
  - Manajemen penuh API key, pasangan `gk-...`, log pemakaian, verifikasi pembayaran QRIS customer, dan tabel acuan harga modal vs harga jual (+100%).
- **Halaman Utama & Katalog Model (`/`):**
  - Menampilkan 79+ daftar model & harga jual (+100% markup), serta panduan integrasi `opencode.json`, `cURL`, dan `PowerShell`.

## Persiapan Database Supabase

1. Buat project di [Supabase](https://supabase.com).
2. Buka **SQL Editor**, salin seluruh isi file [`supabase/schema.sql`](supabase/schema.sql), lalu jalankan.
3. Ambil **URL** (`SUPABASE_URL`) dari **Project Settings → Data API** dan **Secret / `service_role` key** (`SUPABASE_SERVICE_ROLE_KEY`) dari **Project Settings → API Keys**.

## Menjalankan Secara Lokal

```bash
cp .env.example .env.local
npm install
npm run dev
```

## Verifikasi & Test

```bash
npm test
npx tsc --noEmit
npm run build
```

## Environment Variables di Vercel

- `UPSTREAM_BASE_URL` = `https://ai.geraikita.com/v1`
- `UPSTREAM_API_KEY` = *(opsional)* API key default fallback
- `SUPABASE_URL` = URL project Supabase
- `SUPABASE_SERVICE_ROLE_KEY` = Secret / `service_role` key Supabase
- `ADMIN_EMAIL` = email login admin di `/login` (default jika kosong: `admin@rayai.id`)
- `ADMIN_PASSWORD` = password login admin di `/login`
- `ADMIN_SESSION_SECRET` = string acak panjang (>= 32 karakter) untuk signing session & enkripsi key
