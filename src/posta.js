// SMTP bilgisi verilmişse gerçekten gönderir, verilmemişse iletiyi veri/giden klasörüne .eml olarak yazar.
import nodemailer from 'nodemailer'; import { writeFileSync } from 'node:fs'; import path from 'node:path';
import { VERI, BULUT, calis, simdi } from './db.js';
export const smtpVar = () => !!process.env.SMTP_HOST;
export async function gonder({ kime, konu, govde, ek }) {
  const m = { from: process.env.SMTP_FROM || 'staj@localhost', to: kime, subject: konu, text: govde, attachments: ek ? [{ filename: ek.ad, content: ek.veri }] : [] }; let durum, hata;
  try {
    if (smtpVar()) { await nodemailer.createTransport({ host: process.env.SMTP_HOST, port: +(process.env.SMTP_PORT || 587), secure: process.env.SMTP_PORT === '465', auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined }).sendMail(m); durum = 'gonderildi'; }
    else { const r = await nodemailer.createTransport({ streamTransport: true, buffer: true }).sendMail(m); if (!BULUT) writeFileSync(path.join(VERI, 'giden', `${Date.now()}-${Math.random().toString(36).slice(2, 6)}.eml`), r.message); durum = 'dosyada'; }
  } catch (e) { durum = 'hata'; hata = e.message; }
  const { lastInsertRowid } = calis('INSERT INTO posta(kime,konu,govde,ek,durum,tarih) VALUES(?,?,?,?,?,?)', kime, konu, govde, ek?.ad || '', durum, simdi()); return { id: Number(lastInsertRowid), durum, hata };
}
