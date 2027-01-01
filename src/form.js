// Kabul formunu başvuru bilgisinden doldurur; onaylı kopyayı mühürler.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { PDFDocument, rgb } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import { KOK } from './db.js'; import { goster } from '../public/kurallar.js';
const tr = s => s ? s.split('-').reverse().join('.') : '';
async function belge(P) { P.registerFontkit(fontkit); const f = n => readFile(path.join(KOK, 'node_modules/dejavu-fonts-ttf/ttf', n)); return [await P.embedFont(await f('DejaVuSerif.ttf'), { subset: true }), await P.embedFont(await f('DejaVuSerif-Bold.ttf'), { subset: true })]; }
export async function formUret(b, o, kod) {
  const P = await PDFDocument.create(), [F, K] = await belge(P), p = P.addPage([595, 842]), f = b.firma, gri = rgb(.86, .86, .86), si = rgb(0, 0, 0);
  const yz = (t, x, y, s = 8.5, k = F) => p.drawText(String(t ?? ''), { x, y: 842 - y, size: s, font: k });
  const orta = (t, x0, x1, y, s = 9, k = K) => yz(t, (x0 + x1 - k.widthOfTextAtSize(t, s)) / 2, y, s, k);
  const kt = (x, y, w, h, d) => p.drawRectangle({ x, y: 842 - y - h, width: w, height: h, borderWidth: .7, borderColor: si, ...(d ? { color: gri } : {}) });
  const sat = (x, y, a, w, h, t, v, s = 8.2) => { kt(x, y, a, h, 1); kt(x + a, y, w - a, h); yz(t, x + 4, y + h / 2 + 3, s); let z = s + .3; v = String(v ?? ''); while (z > 5.5 && F.widthOfTextAtSize(v, z) > w - a - 8) z -= .3; yz(v, x + a + 4, y + h / 2 + 3, z); };
  const sg = (t, x, y, w, s, ara, k = F) => { let c = ''; for (const kl of t.split(' ')) { if (F.widthOfTextAtSize(c + kl, s) > w) { yz(c, x, y, s, k); y += ara; c = ''; } c += kl + ' '; } yz(c, x, y, s, k); return y + ara; };
  kt(34, 18, 527, 82); const lg = await P.embedPng(await readFile(path.join(KOK, 'public/logo.png'))); p.drawImage(lg, { x: 48, y: 842 - 81, width: 46, height: 46 });
  ['T.C.', 'BALIKESİR ÜNİVERSİTESİ', 'MÜHENDİSLİK FAKÜLTESİ', `ZORUNLU STAJ KABUL FORMU (${b.donem === 'yaz' ? 'Yaz stajı' : 'Dönem içi'})`].forEach((t, i) => orta(t, 106, 396, 40 + i * 14, 8.8));
  [['Doküman No', kod], ['İlk Yayın Tarihi', '19.03.2025'], ['Revizyon Tarihi', ''], ['Revizyon No', '00'], ['Sayfa No', '1/1']].forEach((r, i) => { kt(396, 18 + i * 16.4, 72, 16.4); kt(468, 18 + i * 16.4, 93, 16.4); yz(r[0], 400, 29 + i * 16.4, 7, K); yz(r[1], 472, 29 + i * 16.4, 7.5, K); });
  yz(b.donem === 'yaz' ? 'EK-1' : 'EK-1A', 512, 118, 10, K); orta('İLGİLİ MAKAMA', 34, 561, 140);
  let y = sg(`${o.bolum} Bölümünde öğrenim gören aşağıda kimlik bilgileri verilen öğrencimizin mezun olabilmesi için staj yapma zorunluluğu vardır. İş kazası ve meslek hastalığı risklerine karşı 6111 ve 5510 sayılı yasa gereğince öğrencimizin staj yapacağı gün sayısı kadar SGK primleri Fakültemizce yatırılacaktır. Öğrencimize göstereceğiniz ilgi için teşekkür eder, çalışmalarınızda başarılar dileriz.`, 50, 154, 495, 8, 11.5);
  orta('ÖĞRENCİNİN', 34, 561, y + 8); y += 13;
  [['T.C. Kimlik No', o.tc], ['Adı Soyadı', o.ad], ['Doğum Tarihi', tr(o.dogum)], ['Öğrenci Numarası', o.no]].forEach((r, i) => sat(36, y + i * 17, 100, 250, 17, ...r));
  [['Kabul edilen stajlar', b.onceki || 'Yok'], ['E-posta', o.eposta], ['Telefon No', o.telefon], ['Bölümü', o.bolum]].forEach((r, i) => sat(286, y + i * 17, 100, 273, 17, ...r)); y += 72;
  orta('STAJ YAPILAN YERİN', 34, 561, y + 8); y += 13; const gn = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
  [['Adı', f.ad], ['Faaliyet Alanı', f.alan], ['Telefon No', f.telefon], ['Adresi', f.adres], ['E-Posta Adresi', f.eposta], ['Çalışan Sayısı', f.calisan], ['Mühendis Sayısı', f.muhendis]].forEach((r, i) => sat(36, y + i * 17, 100, 250, 17, ...r));
  [['Yurtdışı Stajı mı?', f.yurtdisi ? 'E' : 'H'], ['Staj Başlama Tarihi', tr(b.baslangic)], ['Staj Bitiş Tarihi', tr(b.bitis)], ['Staj Türü ve Gün Sayısı', `${b.tur}, ${b.gun || 20} iş günü`], ['Çalışılan Günler', b.gunler.map(g => gn[g]).join(', ')], ['Cumartesi Çalışılıyor mu?', b.gunler.includes(6) ? 'E' : 'H'], ['Ücret Alıyor mu?', b.ucret ? 'E' : 'H']].forEach((r, i) => sat(286, y + i * 17, 126, 273, 17, ...r)); y += 123;
  orta('İŞVEREN VEYA YETKİLİNİN', 34, 561, y + 8); y += 13;
  [['Adı Soyadı', f.yetkili], ['Görev Unvanı', f.unvan], ['E-Posta Adresi', f.yetkiliEposta], ['Telefon No', f.telefon]].forEach((r, i) => sat(36, y + i * 17, 84, 348, 17, ...r)); kt(384, y, 175, 68); yz('İmza / Kaşe', 388, y + 37, 8.5); y += 82;
  kt(34, y, 258, 16, 1); kt(292, y, 252, 16, 1); yz('ÖĞRENCİNİN ONAYI', 40, y + 11.5, 8.5, K); yz('BÖLÜM STAJ KOMİSYON YETKİLİSİ ONAYI', 298, y + 11.5, 8.5, K); kt(34, y + 16, 258, 118); kt(292, y + 16, 252, 118);
  sg('Stajımın tarihlerinin değişmesi veya stajdan vazgeçmem halinde en az 5 gün önceden dilekçe ile mfstaj@balikesir.edu.tr adresine bilgi vereceğimi taahhüt ederim. Belgedeki bilgilerin doğru olduğunu, iş yeri kurallarına uyacağımı bildiririm.', 40, y + 30, 246, 7.8, 11);
  yz('Tarih:', 40, y + 126, 8.5); yz('İmza:', 148, y + 126, 8.5); yz('Adı Soyadı:', 298, y + 34, 8.5); yz('Tarih:', 298, y + 126, 8.5); yz('İmza:', 408, y + 126, 8.5); y += 148;
  y = sg('NOT: 1- Öğrenci formu iş yerindeki yetkiliye onaylattıktan sonra tarayıp staj sistemine yükler. 2- Öğrenci bu formda belirttiği gün sayısından fazla staj yapamaz. 3- Her staj türü için ayrı form düzenlenir.', 50, y, 495, 7.5, 10.5);
  yz(`Staj sisteminde dolduruldu, başvuru no ${b.id}`, 50, y + 4, 7); return Buffer.from(await P.save());
}
export async function onayliKopya(dosya, kisi, gun, no) {
  const b = await readFile(dosya); let P;
  if (b.subarray(0, 5).toString() === '%PDF-') P = await PDFDocument.load(b, { ignoreEncryption: true });
  else { P = await PDFDocument.create(); const im = b[0] === 0x89 ? await P.embedPng(b) : await P.embedJpg(b); P.addPage([595, 595 * im.height / im.width]).drawImage(im, { x: 0, y: 0, width: 595, height: 595 * im.height / im.width }); }
  const [F, K] = await belge(P), p = P.getPages()[0], { width: w, height: h } = p.getSize(), c = rgb(0, .376, .365), s = w / 595, x = w * .74, y = h * .325;
  p.drawCircle({ x, y, size: 27 * s, borderColor: c, borderWidth: 2 * s, opacity: 0 }); p.drawCircle({ x, y, size: 23 * s, borderColor: c, borderWidth: .7 * s, opacity: 0 });
  p.drawLine({ start: { x: x - 10 * s, y: y + 1 * s }, end: { x: x - 3 * s, y: y - 7 * s }, thickness: 3.4 * s, color: c }); p.drawLine({ start: { x: x - 3 * s, y: y - 7 * s }, end: { x: x + 11 * s, y: y + 9 * s }, thickness: 3.4 * s, color: c });
  const T = (t, dy, f, z) => p.drawText(t, { x: x - f.widthOfTextAtSize(t, z * s) / 2, y: y - dy * s, size: z * s, font: f, color: c });
  T('Staj Komisyonu onayı', 38, K, 7); T(`${kisi}, ${tr(gun)}`, 47, F, 6.5); T('Belge no ' + no, 55, F, 6); return Buffer.from(await P.save());
}

const sarili = (p, F, t, x, y, w, s, ara) => { for (const pr of String(t).split('\n')) { let c = ''; for (const k of pr.split(/\s+/)) { if (c && F.widthOfTextAtSize(c + k, s) > w) { p.drawText(c.trim(), { x, y, size: s, font: F }); y -= ara; c = ''; } c += k + ' '; } p.drawText(c.trim(), { x, y, size: s, font: F }); y -= ara; } return y; };
/** EK-2 bilgi formu. IBAN ve SGK sicil no sistemde tutulmaz, elle yazılır. */
export async function ek2Uret(b, o) {
  const P = await PDFDocument.create(), [F, K] = await belge(P), p = P.addPage([595, 842]), f = b.firma, g = rgb(.86, .86, .86), si = rgb(0, 0, 0); let y = 790;
  const orta = (t, s, k = K) => { p.drawText(t, { x: (595 - k.widthOfTextAtSize(t, s)) / 2, y, size: s, font: k }); y -= s + 6; };
  p.drawText('EK-2', { x: 515, y: 800, size: 10, font: K }); p.drawText('KDYS.FR.0298', { x: 50, y: 800, size: 8, font: F }); for (const t of ['T.C.', 'BALIKESİR ÜNİVERSİTESİ', 'MÜHENDİSLİK FAKÜLTESİ']) orta(t, 9.5); orta('STAJ ÜCRETLERİNE İŞSİZLİK FONU KATKISI', 11); orta('ÖĞRENCİ VE İŞVEREN BİLGİ FORMU', 11); y -= 6;
  const bol = (t, L) => { p.drawRectangle({ x: 50, y: y - 6, width: 495, height: 20, color: g, borderColor: si, borderWidth: .7 }); p.drawText(t, { x: 56, y, size: 9.5, font: K }); y -= 26; for (let [a, v] of L) { p.drawRectangle({ x: 50, y: y - 6, width: 170, height: 20, borderColor: si, borderWidth: .7 }); p.drawRectangle({ x: 220, y: y - 6, width: 325, height: 20, borderColor: si, borderWidth: .7 }); p.drawText(a, { x: 56, y, size: 8.5, font: F }); let z = 9; v = String(v ?? ''); while (z > 5.5 && F.widthOfTextAtSize(v, z) > 313) z -= .3; p.drawText(v, { x: 226, y, size: z, font: F }); y -= 20; } y -= 14; };
  bol('ÖĞRENCİNİN', [['Adı Soyadı', o.ad], ['T.C. Kimlik No', o.tc], ['Öğrenci Numarası', o.no], ['Bölümü', o.bolum], ['Telefon No', o.telefon], ['E-posta', o.eposta]]);
  bol('STAJ BİLGİLERİ', [['Staj Türü', b.tur], ['Başlama ve Bitiş Tarihi', `${tr(b.baslangic)} – ${tr(b.bitis)}`], ['Staj Gün Sayısı', `${b.gun || 20} iş günü`]]);
  bol('İŞVERENİN', [['İşyeri Adı', f.ad], ['Adresi', f.adres], ['Telefon No', f.telefon], ['E-posta', f.eposta], ['Çalışan Sayısı', f.calisan], ['Yetkilinin Adı ve Görevi', [f.yetkili, f.unvan].filter(Boolean).join(', ')], ['SGK İşyeri Sicil No', ''], ['İşveren IBAN No', ''], ['Ödenen Aylık Ücret', '']]);
  y = sarili(p, F, 'Boş bırakılan alanları işveren elle doldurur. Staj bitince bu form, ücretin ödendiğini gösteren banka dekontuyla birlikte mfstaj@balikesir.edu.tr adresine gönderilir. Dekont gönderilmezse işyerine ödeme yapılmaz. Kamu kurumları bu formu doldurmaz.', 50, y, 495, 8, 11.5) - 10;
  for (const [t, x] of [['Öğrencinin imzası', 50], ['İşveren veya yetkilinin imzası ve kaşesi', 300]]) { p.drawRectangle({ x, y: y - 70, width: 245, height: 78, borderColor: si, borderWidth: .7 }); p.drawText(t, { x: x + 6, y: y - 6, size: 8.5, font: F }); } return Buffer.from(await P.save());
}
/** Değişiklik, iptal ve itiraz dilekçeleri. */
export async function dilekceUret({ makam, o, metin, bos = 0, son }) {
  const P = await PDFDocument.create(), [F, K] = await belge(P), p = P.addPage([595, 842]); let y = 742; const bugunT = goster(new Date().toLocaleDateString('sv-SE')); p.drawText(bugunT, { x: 525 - F.widthOfTextAtSize(bugunT, 11), y, size: 11, font: F }); y -= 46; for (const t of ['BALIKESİR ÜNİVERSİTESİ', makam]) { p.drawText(t, { x: (595 - K.widthOfTextAtSize(t, 11)) / 2, y, size: 11, font: K }); y -= 17; } y -= 24;
  y = sarili(p, F, metin, 70, y, 455, 11, 18); for (let i = 0; i < bos; i++) { y -= 6; p.drawLine({ start: { x: 70, y }, end: { x: 525, y }, thickness: .5 }); y -= 18; } y = sarili(p, F, son, 70, y - 8, 455, 11, 18) - 34;
  for (const t of [o.ad, 'İmza:']) { p.drawText(t, { x: 380, y, size: 11, font: F }); y -= 30; } y -= 16; for (const t of [`T.C. Kimlik No: ${o.tc || ''}`, `Öğrenci No: ${o.no}`, `Telefon: ${o.telefon || ''}`, `E-posta: ${o.eposta}`]) { p.drawText(t, { x: 70, y, size: 10, font: F }); y -= 16; } return Buffer.from(await P.save());
}
