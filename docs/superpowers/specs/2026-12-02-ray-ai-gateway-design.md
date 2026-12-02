# Ray AI API Gateway — Design Specification

**Tanggal:** 2026-12-02
**Brand:** Ray AI (Geraikita)
**Target Deploy:** Vercel (Next.js App Router) + Supabase (PostgreSQL)

---

## 1. Intent & Why

Ray AI adalah website sekaligus backend API Gateway (reverse proxy OpenAI-compatible) untuk pelanggan Geraikita. Layanan ini memungkinkan pembeli mengakses model AI melalui OpenCode dan client OpenAI-compatible lainnya menggunakan API key buatan sendiri berformat `ray-...`, sementara URL upstream (`https://ai.geraikita.com/v1`) dan API key upstream tetap tersembunyi sepenuhnya di environment variable server.

Gateway ini juga memberi admin kendali penuh atas akses pembeli: membuat key, membatasi kuota request/token dan masa aktif secara fleksibel, mengaktifkan/menonaktifkan akses seketika, serta memantau ringkasan dan log pemakaian.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- Menyediakan endpoint proxy `/v1/*` (`/v1/models`, `/v1/chat/completions`, `/v1/responses`, `/v1/embeddings`, dll.) yang kompatibel penuh dengan OpenCode dan SDK/client OpenAI-compatible.
- Mendukung streaming Server-Sent Events (SSE) secara real-time tanpa buffering.
- Memvalidasi API key pembeli (`ray-...`) terhadap status aktif, masa aktif (`expires_at`), batas jumlah request, dan batas total token sebelum meneruskan request ke upstream.
- Mencatat jumlah request dan pemakaian token (prompt, completion, total) ke Supabase—termasuk pada request streaming SSE.
- Menyamarkan error otentikasi upstream (`401`/`403`) dan error internal upstream agar tidak membocorkan informasi upstream ke pembeli.
- Menyediakan dashboard admin (`/admin` & `/admin/login`) dengan autentikasi admin untuk CRUD key `ray-...`, reset kuota, ringkasan pemakaian, dan riwayat log request.
- Menyediakan halaman dokumentasi publik (`/`) bergaya Clean Light SaaS (dominan putih) dengan panduan pasang untuk pembeli (`opencode.json`, `curl`, PowerShell).

### Non-Goals
- Registrasi atau self-service sign-up pembeli.
- Integrasi payment gateway / checkout otomatis.
- Portal login khusus pembeli untuk melihat kuota sendiri.
- Filtering atau aliasing daftar model per pembeli (seluruh model upstream diteruskan apa adanya).
- Sistem multi-admin atau role-based access control yang kompleks.

### Anti-Goals
- **Kebocoran upstream:** `UPSTREAM_BASE_URL`, `UPSTREAM_API_KEY`, header identifikasi upstream, atau pesan error otentikasi dari upstream tidak boleh pernah muncul di respons API publik, log error yang dikirim ke client, maupun bundle JavaScript frontend.
- **SSE buffering:** Gateway tidak boleh menunggu seluruh respons selesai sebelum mengirim chunk ke client (harus streaming langsung agar client seperti OpenCode tidak hang atau timeout).
- **Akses admin terbuka:** Endpoint `/api/admin/*` dan halaman `/admin` (selain `/admin/login`) tidak boleh dapat diakses tanpa cookie session admin yang valid.

---

## 3. Constraints

- **Stack:** Next.js (App Router, TypeScript) di **Vercel**, dengan **Supabase (PostgreSQL)** sebagai database persisten.
- **Akses Database:** Server mengakses Supabase menggunakan `@supabase/supabase-js` dengan `SUPABASE_SERVICE_ROLE_KEY` (tidak menggunakan anon key untuk operasi key/log di sisi client).
- **Proxy Runtime:** Route handler `/v1/[...path]` menggunakan Edge Runtime (`export const runtime = 'edge'`) dan Web Standard APIs (`fetch`, `ReadableStream`, `TransformStream`, `TextDecoder`, `crypto.subtle`) agar SSE streaming berjalan langsung tanpa buffering dan bebas dari batas timeout singkat Node serverless default.
- **Keamanan Key Pembeli:** Key `ray-...` disimpan di database dalam bentuk hash SHA-256 (`key_hash`) beserta potongan label (`key_prefix`, misalnya `ray-ab12...9z`). Key penuh hanya ditampilkan saat baru dibuat atau di-regenerate.
- **Visual Direction:** Clean Light SaaS (latar dominan putih/zinc terang, tipografi bersih, aksen warna Ray AI by Geraikita).
- **Environment Variables Wajib:**
  - `UPSTREAM_BASE_URL` (contoh: `https://ai.geraikita.com/v1`)
  - `UPSTREAM_API_KEY`
  - `SUPABASE_URL`
  - `SUPABASE_SERVICE_ROLE_KEY`
  - `ADMIN_PASSWORD`
  - `ADMIN_SESSION_SECRET`

---

## 4. Decided Architecture & Behavior

### 4.1 Skema Database Supabase (`supabase/schema.sql`)

1. **Tabel `api_keys`**
   - `id` (`uuid`, primary key, default `gen_random_uuid()`)
   - `name` (`text`, not null — nama/label pembeli)
   - `notes` (`text`, nullable — catatan opsional admin)
   - `key_hash` (`text`, unique, not null — SHA-256 hex dari raw key `ray-...`)
   - `key_prefix` (`text`, not null — contoh `ray-ab12...9z`)
   - `is_active` (`boolean`, not null, default `true`)
   - `expires_at` (`timestamptz`, nullable — `null` berarti tidak ada batas waktu)
   - `max_requests` (`bigint`, nullable — `null` berarti tanpa batas jumlah request)
   - `max_tokens` (`bigint`, nullable — `null` berarti tanpa batas total token)
   - `used_requests` (`bigint`, not null, default `0`)
   - `used_prompt_tokens` (`bigint`, not null, default `0`)
   - `used_completion_tokens` (`bigint`, not null, default `0`)
   - `used_total_tokens` (`bigint`, not null, default `0`)
   - `last_used_at` (`timestamptz`, nullable)
   - `created_at` (`timestamptz`, not null, default `now()`)
   - `updated_at` (`timestamptz`, not null, default `now()`)

2. **Tabel `usage_logs`**
   - `id` (`uuid`, primary key, default `gen_random_uuid()`)
   - `api_key_id` (`uuid`, not null, references `api_keys(id)` on delete cascade)
   - `method` (`text`, not null)
   - `path` (`text`, not null — misalnya `/v1/chat/completions`)
   - `model` (`text`, nullable)
   - `is_stream` (`boolean`, not null, default `false`)
   - `status_code` (`integer`, not null)
   - `prompt_tokens` (`integer`, not null, default `0`)
   - `completion_tokens` (`integer`, not null, default `0`)
   - `total_tokens` (`integer`, not null, default `0`)
   - `latency_ms` (`integer`, not null, default `0`)
   - `error_code` (`text`, nullable — kode ringkas internal/gateway)
   - `created_at` (`timestamptz`, not null, default `now()`)

3. **Fungsi SQL Atomik & Index**
   - Index pada `api_keys(key_hash)`, `usage_logs(api_key_id, created_at desc)`, dan `usage_logs(created_at desc)`.
   - PostgreSQL RPC `record_api_key_usage(...)` yang melakukan increment atomik pada `used_requests`, `used_prompt_tokens`, `used_completion_tokens`, `used_total_tokens`, memperbarui `last_used_at`, dan menyisipkan baris baru ke `usage_logs` dalam satu transaksi.
   - Mengaktifkan Row Level Security (RLS) pada kedua tabel tanpa policy publik sehingga akses langsung via anon key tertutup total; hanya `service_role` di server yang dapat membaca/menulis.

### 4.2 Proxy Endpoint `/v1/*`

Route handler `src/app/v1/[...path]/route.ts` menangani `GET`, `POST`, `PUT`, `DELETE`, dan `OPTIONS` (CORS preflight agar kompatibel dengan berbagai client):

1. **Ekstraksi & Validasi Key Pembeli:**
   - Ambil key dari header `Authorization: Bearer <token>` (atau `x-api-key` sebagai fallback). Token harus berawalan `ray-`.
   - Jika kosong atau format tidak diawali `ray-`, balas `401` JSON OpenAI-style (`{ error: { message, type: "invalid_request_error", code: "invalid_api_key" } }`).
   - Hitung SHA-256 hash token menggunakan `crypto.subtle.digest` dan cari di `api_keys`.
   - Periksa secara berurutan:
     - Tidak ditemukan -> `401 invalid_api_key`
     - `is_active === false` -> `403 key_disabled`
     - `expires_at !== null && new Date(expires_at) <= now` -> `403 key_expired`
     - `max_requests !== null && used_requests >= max_requests` -> `429 quota_exceeded`
     - `max_tokens !== null && used_total_tokens >= max_tokens` -> `429 token_quota_exceeded`

2. **Penerusan Request ke Upstream:**
   - Bangun target URL dari `UPSTREAM_BASE_URL` (hilangkan trailing slash) + `/` + path segments + query string.
   - Teruskan method dan header yang relevan (`content-type`, `accept`, dll.), buang header hop-by-hop (`host`, `connection`, `content-length`, `authorization`, `x-api-key`), lalu pasang `Authorization: Bearer ${UPSTREAM_API_KEY}`.
   - Jika method memiliki JSON body dan mengarah ke chat completions dengan `stream: true`, pastikan `stream_options: { include_usage: true }` ikut disisipkan (tanpa menimpa properti `stream_options` lain bila sudah ada) agar upstream menyertakan objek `usage` di chunk akhir SSE.

3. **Penyamaran Error Upstream:**
   - Jika fetch ke upstream gagal (network/DNS/timeout), kembalikan `502 Bad Gateway` dengan pesan netral Ray AI (tanpa menyebut URL atau host upstream).
   - Jika upstream mengembalikan status `401` atau `403`: **cegat dan samarkan**. Kembalikan `503 Service Unavailable` JSON OpenAI-style dengan pesan netral (misalnya `"Ray AI gateway is temporarily unavailable due to upstream authentication. Please contact Geraikita support."`) tanpa meneruskan body atau header upstream.
   - Catat request gagal tersebut di `usage_logs` (dengan `error_code` seperti `upstream_auth_error` / `upstream_network_error`) tanpa membocorkannya ke client.

4. **Streaming SSE & Non-Streaming + Pencatatan Usage:**
   - **Streaming (`Content-Type` mengandung `text/event-stream`):**
     - Pipe `upstreamResponse.body` melewati `TransformStream` yang langsung meneruskan byte chunk apa adanya ke client (`controller.enqueue(chunk)`), sembari mendecode teks secara inkremental dengan buffer per baris (`\n`) untuk membaca event `data: {...}`.
     - Ekstrak `model` (bila belum ada dari request) dan objek `usage` (`prompt_tokens` / `input_tokens`, `completion_tokens` / `output_tokens`, `total_tokens`) dari chunk SSE.
     - Saat stream berakhir (di `flush()`), panggil RPC `record_api_key_usage` (memakai `context.waitUntil` bila tersedia / awaited cleanly) untuk menambah `used_requests` (+1) dan token, serta menulis log ke `usage_logs`.
   - **Non-streaming:**
     - Jika respons berupa JSON, parse untuk mengambil `model` dan `usage` bila tersedia, catat pemakaian via `record_api_key_usage`, lalu kembalikan respons dengan status code asli upstream (selain `401`/`403` yang sudah disamarkan) dan `Content-Type` yang sesuai.
     - Untuk `GET /v1/models` atau endpoint non-generasi lainnya, tetap hitung `used_requests` (+1) dan tulis log ringkas (0 token) atau catat status responsnya.

### 4.3 Autentikasi & Dashboard Admin (`/admin/login`, `/admin`)

- **Autentikasi Admin:**
  - `POST /api/admin/login` memverifikasi password terhadap `ADMIN_PASSWORD` menggunakan perbandingan konstan-waktu, lalu menyetel cookie `HttpOnly; SameSite=Lax; Path=/` (`Secure` di production) berisi payload kedaluwarsa yang ditandatangani HMAC-SHA256 memakai `ADMIN_SESSION_SECRET`.
  - `POST /api/admin/logout` menghapus cookie session.
  - Middleware atau helper server memverifikasi cookie di semua route `/api/admin/*` (kecuali `/api/admin/login`) dan mengalihkan `/admin` ke `/admin/login` bila belum login.
- **Fitur Dashboard Admin (`/admin`):**
  - **Kartu Ringkasan Global:** Total API key (aktif/nonaktif), total request tercatat, dan total token terpakai.
  - **Manajemen API Key (CRUD penuh):**
    - Tombol **Buat Key Baru**: form nama pembeli, catatan, batas request (opsional), batas token (opsional), dan masa aktif/tanggal kedaluwarsa (opsional). Setelah dibuat, tampilkan modal dengan key penuh `ray-...` + tombol salin satu klik dan peringatan bahwa key penuh hanya tampil kali ini.
    - Tabel daftar key: nama pembeli, potongan key (`ray-xxxx...yyyy`), badge status (`Aktif`, `Nonaktif`, `Kedaluwarsa`, `Kuota Habis`), pemakaian vs batas (`used_requests / max_requests`, `used_total_tokens / max_tokens`), tanggal kedaluwarsa, terakhir dipakai, dan tombol aksi:
      - Toggle Aktif/Nonaktif instan
      - Edit batas kuota / masa aktif / nama / catatan
      - Reset Kuota (kembalikan hitungan request & token ke `0`)
      - Regenerate Key (terbitkan secret `ray-...` baru sambil mempertahankan riwayat atau memperbarui hash)
      - Hapus Key (dengan konfirmasi)
  - **Log & Ringkasan Pemakaian:**
    - Panel log request terbaru yang dapat difilter berdasarkan key pembeli tertentu, menampilkan waktu, nama key, endpoint/model, status HTTP, mode (Stream/Standard), jumlah token, dan latensi.

### 4.4 Halaman Dokumentasi Pembeli (`/`)

- Bertema **Clean Light SaaS** (latar putih bersih, kartu berbingkai halus, blok kode mudah dibaca dengan tombol copy sekali klik).
- Header/Navbar menampilkan brand **Ray AI** (by Geraikita) dan tautan ke halaman **Admin**.
- Menampilkan **Base URL** gateway secara dinamis mengikuti origin domain yang sedang dibuka (misalnya `https://<domain>/v1`).
- Tab panduan konfigurasi siap salin:
  1. **OpenCode (`opencode.json`)**: contoh lengkap konfigurasi provider OpenAI-compatible dengan `baseURL` mengarah ke `${origin}/v1` dan `apiKey` berformat `ray-...`.
  2. **cURL**: contoh pengecekan `/v1/models` dan test chat streaming `/v1/chat/completions`.
  3. **PowerShell**: contoh menggunakan `Invoke-RestMethod` (dan `curl.exe` untuk tes SSE streaming di Windows PowerShell).
- Bagian FAQ singkat untuk pembeli (di mana menaruh key `ray-...`, apa arti error kuota/kedaluwarsa, kontak admin Geraikita).

---

## 5. What's Left to the Builder

Bagian berikut diserahkan kepada implementer pada tahap perencanaan & eksekusi:
- Penataan struktur direktori Next.js (`src/app`, `src/lib`, komponen UI) dan konfigurasi Tailwind CSS.
- Penulisan file migrasi SQL (`supabase/schema.sql`) beserta panduan singkat setup di Supabase SQL Editor dan Vercel Environment Variables.
- Penanganan detail parsing `usage` untuk variasi payload OpenAI-compatible (`/chat/completions` vs `/responses` seperti `input_tokens`/`output_tokens` vs `prompt_tokens`/`completion_tokens`).
- Strategi rate/concurrency guard dan error boundary UI di dashboard admin.
- Pembuatan unit test untuk validasi key, streaming SSE usage extraction, dan penyamaran error upstream.
