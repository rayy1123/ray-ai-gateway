import { NextResponse } from 'next/server';
import nodemailer from 'nodemailer';
import { getAdminConfig, getSmtpConfig } from '@/lib/env';
import { hashApiKey } from '@/lib/crypto';
import { getSupabaseAdmin } from '@/lib/supabase';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function generateSixDigitOtp(): string {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return String(100000 + (buf[0] % 900000));
}

export async function POST(request: Request): Promise<Response> {
  let body: { email?: unknown };
  try {
    body = (await request.json()) as { email?: unknown };
  } catch {
    return NextResponse.json({ error: 'Payload JSON tidak valid.' }, { status: 400 });
  }

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (!EMAIL_REGEX.test(email)) {
    return NextResponse.json({ error: 'Masukkan alamat email yang valid.' }, { status: 400 });
  }

  try {
    const adminCfg = getAdminConfig();
    if (email === adminCfg.email) {
      return NextResponse.json(
        { error: 'Silakan masuk menggunakan password untuk akun ini.' },
        { status: 403 }
      );
    }
  } catch {
    // Ignore if admin env missing
  }

  const smtp = getSmtpConfig();
  if (!smtp) {
    return NextResponse.json(
      { error: 'Layanan OTP email (SMTP) belum dikonfigurasi di server.' },
      { status: 503 }
    );
  }

  try {
    const code = generateSixDigitOtp();
    const codeHash = await hashApiKey(`otp:${email}:${code}`);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

    const supabase = getSupabaseAdmin();
    const { error: dbErr } = await supabase.from('email_otps').insert({
      email,
      code_hash: codeHash,
      expires_at: expiresAt,
    });

    if (dbErr) {
      return NextResponse.json(
        { error: 'Gagal menyimpan kode OTP. Pastikan schema database sudah terbaru.' },
        { status: 500 }
      );
    }

    const transporter = nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.secure,
      auth: {
        user: smtp.user,
        pass: smtp.pass,
      },
    });

    await transporter.sendMail({
      from: smtp.from,
      to: email,
      subject: `Kode Login Ray AI: ${code}`,
      text: `Kode verifikasi login Ray AI by Ratechs Anda adalah: ${code}\n\nKode ini berlaku selama 10 menit. Jangan bagikan kode ini kepada siapa pun.`,
      html: `<div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
        <h2 style="margin:0 0 8px;color:#0f172a;">Ray AI by Ratechs</h2>
        <p style="color:#475569;font-size:14px;">Gunakan kode OTP di bawah ini untuk masuk ke akun Ray AI Anda:</p>
        <div style="margin:20px 0;padding:16px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;text-align:center;font-family:monospace;font-size:28px;font-weight:700;letter-spacing:6px;color:#2563eb;">${code}</div>
        <p style="color:#64748b;font-size:12px;">Kode berlaku selama 10 menit. Abaikan email ini jika Anda tidak merasa meminta login.</p>
      </div>`,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('SMTP send error:', err);
    return NextResponse.json(
      { error: 'Gagal mengirim email OTP. Periksa konfigurasi SMTP server.' },
      { status: 500 }
    );
  }
}
