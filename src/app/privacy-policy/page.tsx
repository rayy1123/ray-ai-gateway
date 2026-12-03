import Link from 'next/link';
import { Navbar } from '@/components/Navbar';

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-white text-slate-900">
      <Navbar active="docs" />

      <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
        <div className="border-b border-slate-200 pb-6">
          <p className="text-xs font-semibold text-blue-600">Legal &amp; Privasi</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
            Kebijakan Privasi (Privacy Policy)
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Terakhir diperbarui: 3 Desember 2026 · Berlaku untuk layanan Ray AI by Ratechs
          </p>
        </div>

        <div className="mt-8 space-y-8 text-sm leading-7 text-slate-700">
          <section>
            <h2 className="text-lg font-semibold text-slate-900">1. Informasi yang Kami Kumpulkan</h2>
            <p className="mt-2">
              Saat Anda mendaftar atau menggunakan layanan <strong>Ray AI by Ratechs</strong>, kami hanya mengumpulkan data yang diperlukan untuk mengoperasikan akun dan kuota API Anda:
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li><strong>Informasi Akun:</strong> Nama lengkap, alamat email, dan metode login (password ter-hash PBKDF2, Google OAuth, atau verifikasi kode OTP email).</li>
              <li><strong>Data Transaksi Ray-Point (RP):</strong> Nominal pembayaran QRIS, nama pengirim/referensi transfer, serta riwayat persetujuan saldo.</li>
              <li><strong>Metadata Pemakaian API:</strong> Waktu permintaan, endpoint, nama model, status HTTP, latensi, serta jumlah token masuk/keluar untuk menghitung kuota secara akurat.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-slate-900">2. Kerahasiaan Prompt &amp; Respons API</h2>
            <p className="mt-2">
              Kami <strong>tidak menyimpan</strong> isi percakapan, prompt, kode sumber, maupun respons AI yang Anda kirimkan melalui endpoint <code className="font-mono text-xs">/v1/*</code> di database pencatatan kami. Database hanya mencatat metrik agregat jumlah request dan jumlah token.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-slate-900">3. Keamanan API Key &amp; Sesi</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>API key pembeli (<code className="font-mono text-xs">ray-...</code>) disimpan di database dalam bentuk hash SHA-256 satu arah sehingga tidak dapat dibaca kembali dalam bentuk teks asli setelah dibuat.</li>
              <li>Sesi login dilindungi menggunakan cookie <code className="font-mono text-xs">HttpOnly</code> bertanda tangan HMAC-SHA256 serta enkripsi transport HTTPS/TLS.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-slate-900">4. Penggunaan Data Google OAuth &amp; SMTP</h2>
            <p className="mt-2">
              Jika Anda memilih masuk dengan Google, kami hanya meminta akses profil dasar (<code className="font-mono text-xs">openid</code>, <code className="font-mono text-xs">email</code>, <code className="font-mono text-xs">profile</code>) untuk membuat atau mencocokkan akun Ray AI Anda. Kami tidak mengakses Gmail, Google Drive, atau data Google lainnya. Email SMTP hanya digunakan untuk mengirimkan kode OTP login Anda.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-slate-900">5. Hak Pengguna &amp; Penghapusan Data</h2>
            <p className="mt-2">
              Anda dapat menonaktifkan atau menghapus API key kapan saja melalui dashboard akun Anda. Untuk permintaan penghapusan akun permanen atau pertanyaan terkait kebijakan privasi ini, silakan hubungi tim dukungan Ray AI by Ratechs.
            </p>
          </section>
        </div>

        <div className="mt-10 border-t border-slate-200 pt-6">
          <Link href="/" className="text-sm font-semibold text-blue-600 hover:text-blue-700">
            ← Kembali ke Beranda Ray AI
          </Link>
        </div>
      </main>
    </div>
  );
}
