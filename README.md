# Ray AI — OpenAI-Compatible API Gateway (Geraikita)

Reverse proxy OpenAI-compatible + dashboard admin + dokumentasi pembeli berbasis **Next.js (App Router)** di **Vercel** dan **Supabase (PostgreSQL)**.

## Fitur Utama

- **Proxy `/v1/*` (`/v1/models`, `/v1/chat/completions`, `/v1/responses`, `/v1/embeddings`, dll.):**
  - Berjalan di Vercel Edge Runtime dengan streaming SSE real-time tanpa buffering.
  - Memvalidasi API key pembeli berawalan `ray-` (tersimpan sebagai hash SHA-256) terhadap status aktif, tanggal kedaluwarsa, kuota request, dan kuota token.
  - Menyisipkan `stream_options: { include_usage: true }` secara otomatis pada request chat streaming agar pemakaian token tetap tercatat.
  - Menyamarkan error otentikasi upstream (`401`/`403`) menjadi error netral Ray AI (`503`) tanpa membocorkan URL maupun API key upstream.
- **Dashboard Admin (`/admin` & `/admin/login`):**
  - Login admin tunggal dengan cookie session `HttpOnly` bertanda tangan HMAC-SHA256.
  - CRUD penuh API key `ray-...`, toggle aktif/nonaktif, reset pemakaian, regenerate secret key, serta ringkasan dan log pemakaian per pembeli.
- **Halaman Dokumentasi Pembeli (`/`):**
  - Panduan cepat OpenCode (`opencode.json`), `cURL`, dan `PowerShell` dengan Base URL otomatis mengikuti domain deployment Anda.

## Persiapan Database Supabase

1. Buat project baru di [Supabase](https://supabase.com).
2. Buka **SQL Editor**, salin seluruh isi file [`supabase/schema.sql`](supabase/schema.sql), lalu jalankan.
3. Ambil **Project URL** (`SUPABASE_URL`) dan **Service Role Key** (`SUPABASE_SERVICE_ROLE_KEY`) dari **Project Settings → API**.

## Menjalankan Secara Lokal

1. Salin `.env.example` menjadi `.env.local` dan lengkapi seluruh nilainya:

```bash
cp .env.example .env.local
```

2. Jalankan development server:

```bash
npm install
npm run dev
```

3. Buka `http://localhost:3000` untuk halaman dokumentasi dan `http://localhost:3000/admin` untuk dashboard admin.

## Verifikasi & Test

```bash
npm test
npx tsc --noEmit
npm run build
```

## Deploy ke Vercel

1. Push repository ini ke GitHub/GitLab/Bitbucket dan import ke Vercel.
2. Tambahkan Environment Variables berikut di **Vercel Project Settings → Environment Variables**:
   - `UPSTREAM_BASE_URL` = `https://ai.geraikita.com/v1`
   - `UPSTREAM_API_KEY` = *(opsional)* API key `gk-...` default jika suatu key `ray-...` tidak dipasangkan key upstream khusus di dashboard
   - `SUPABASE_URL` = URL project Supabase
   - `SUPABASE_SERVICE_ROLE_KEY` = service role / secret key Supabase
   - `ADMIN_PASSWORD` = password login `/admin`
   - `ADMIN_SESSION_SECRET` = string acak panjang (>= 32 karakter) untuk signing cookie & enkripsi key upstream per pembeli
3. Deploy — endpoint `https://<domain-anda>/v1` langsung siap dipakai di OpenCode (`opencode.json`) dan client OpenAI-compatible lainnya.
