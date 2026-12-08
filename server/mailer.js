// server/mailer.js  — 100% free email verification
//  1) MX lookup (Node built-in DNS)             -> domain really receives mail
//  2) Kickbox OPEN disposable-domain API (no key) -> blocks throwaway inboxes
//  3) 6-digit OTP sent through Gmail SMTP (free app-password) -> proves the user owns the inbox
const nodemailer = require('nodemailer');
const dns = require('dns').promises;
const crypto = require('crypto');

const mailReady = !!(process.env.MAIL_USER && process.env.MAIL_APP_PASSWORD);
const transporter = mailReady
  ? nodemailer.createTransport({ service: 'gmail', auth: { user: process.env.MAIL_USER, pass: process.env.MAIL_APP_PASSWORD } })
  : null;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

async function checkEmailDeliverable(email) {
  if (!EMAIL_RE.test(email)) return { ok: false, reason: 'Enter a valid email address.' };
  const domain = email.split('@')[1].toLowerCase();
  try {
    const mx = await dns.resolveMx(domain);
    if (!mx || mx.length === 0) return { ok: false, reason: 'This email domain cannot receive mail.' };
  } catch {
    return { ok: false, reason: 'This email domain does not exist.' };
  }
  try {
    const r = await fetch(`https://open.kickbox.com/v1/disposable/${encodeURIComponent(domain)}`, { signal: AbortSignal.timeout(4000) });
    if (r.ok) { const j = await r.json(); if (j.disposable) return { ok: false, reason: 'Disposable email addresses are not allowed.' }; }
  } catch { /* API unreachable -> do not block the user */ }
  return { ok: true };
}

const generateOtp = () => String(crypto.randomInt(0, 1000000)).padStart(6, '0');
const hashOtp = (otp, userId) => crypto.createHash('sha256').update(`${otp}:${userId}:${process.env.JWT_SECRET}`).digest('hex');

async function sendOtpMail(to, name, otp) {
  if (!transporter) {
    console.warn(`[mailer] MAIL_USER / MAIL_APP_PASSWORD missing -> DEV MODE. OTP for ${to}: ${otp}`);
    return { dev: true };
  }
  try {
    await transporter.sendMail({
      from: `"IntelliHire AI" <${process.env.MAIL_USER}>`,
      to,
      subject: `${otp} is your IntelliHire AI verification code`,
      text: `Hi ${name},\n\nYour verification code is ${otp}. It expires in 10 minutes.\n\nIf you did not create this account, ignore this email.`,
      html: `<div style="font-family:Arial,sans-serif;max-width:420px;margin:auto;border:1px solid #141414;padding:24px;background:#F2F0E9">
        <p style="font:12px monospace;letter-spacing:2px;color:#FF3B00;margin:0 0 12px">INTELLIHIRE AI / VERIFY</p>
        <p>Hi ${name}, your verification code is</p>
        <p style="font:700 34px monospace;letter-spacing:10px;margin:8px 0">${otp}</p>
        <p style="color:#555">It expires in 10 minutes. If this wasn't you, ignore this email.</p></div>`
    });
    return { dev: false };
  } catch (error) {
    // SMTP failed (e.g. revoked Gmail app password) -> still let the user test locally.
    console.error(`[mailer] Email send failed (${error.code || error.message}). Falling back to DEV MODE.`);
    console.warn(`[mailer] OTP for ${to}: ${otp}`);
    return { dev: true, error: error.message };
  }
}

module.exports = { checkEmailDeliverable, generateOtp, hashOtp, sendOtpMail };