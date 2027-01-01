// Belge okuma: önce PDF metni, metin yoksa OCR. Kesin kurallar yazılımda, belirsizler insana.
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import { createWorker } from 'tesseract.js';
import jsQR from 'jsqr';
import { KOK, VERI } from './db.js';
import { goster, tcGecerli, telGecerli } from '../public/kurallar.js';
const req = createRequire(import.meta.url), kok = path.dirname(req.resolve('pdfjs-dist/package.json'));
const G = 1240; // A4, 150 dpi
let isci; const ocr = () => isci ||= createWorker('tur', 1, { langPath: path.join(KOK, 'node_modules/@tesseract.js-data/tur/4.0.0_best_int'), gzip: true, cachePath: VERI, logger: () => {} });
export const sade = s => (s || '').toLocaleLowerCase('tr').replace(/[ıİ]/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** Dosyayı sayfa sayfa açar. PDF, JPG ve PNG kabul eder. */
export async function ac(dosya) {
  const b = await readFile(dosya);
  if (b.subarray(0, 5).toString() !== '%PDF-') {
    const im = await loadImage(b), c = createCanvas(G, Math.round(G * im.height / im.width)); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    return { adet: 1, sayfa: async () => ({ c, kelime: [], metinli: false }), kapat() {} };
  }
  const d = await pdfjs.getDocument({ data: new Uint8Array(b), standardFontDataUrl: path.join(kok, 'standard_fonts') + '/', cMapUrl: path.join(kok, 'cmaps') + '/', cMapPacked: true, verbosity: 0, isEvalSupported: false }).promise;
  return { adet: d.numPages, kapat: () => d.loadingTask?.destroy?.(), async sayfa(n) {
    const p = await d.getPage(n), s = G / p.getViewport({ scale: 1 }).width, v = p.getViewport({ scale: s }), c = createCanvas(Math.round(v.width), Math.round(v.height)), x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); await p.render({ canvasContext: x, viewport: v, canvas: null }).promise;
    const kelime = [];
    for (const i of (await p.getTextContent()).items) { if (!i.str?.trim()) continue;
      const [, , , , X, Y] = pdfjs.Util.transform(v.transform, i.transform), h = i.height * s, w = i.width * s, br = w / i.str.length; let k = 0;
      for (const t of i.str.split(/(\s+)/)) { if (t.trim()) kelime.push({ t, x: X + k * br, y: Y - h, w: t.length * br, h, g: 100 }); k += t.length; } }
    return { c, kelime, metinli: kelime.map(k => k.t).join('').length > 60 };
  } };
}
/** Tablo çizgilerini ve gri zemini temizler; yoksa OCR hücreleri atlar. */
function cizgiSil(c) {
  const x = c.getContext('2d'), I = x.getImageData(0, 0, c.width, c.height), d = I.data, w = c.width, h = c.height, m = new Uint8Array(w * h);
  for (let i = 0; i < m.length; i++) m[i] = .3 * d[i * 4] + .59 * d[i * 4 + 1] + .11 * d[i * 4 + 2] < 135 ? 1 : 0;
  const sil = new Uint8Array(m), tara = (n, k, adim, on, uz) => { for (let a = 0; a < n; a++) { let b = 0; for (let e = 0; e <= k; e++) { if (e < k && m[on(a, e)]) b++; else { if (b > uz) for (let z = e - b; z < e; z++) sil[on(a, z)] = 0; b = 0; } } } };
  tara(h, w, 1, (a, e) => a * w + e, 90); tara(w, h, w, (a, e) => e * w + a, 62);
  for (let i = 0; i < m.length; i++) d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = sil[i] ? 0 : 255; x.putImageData(I, 0, 0);
}
export async function oku(s) {
  if (s.metinli) return s;
  const k = s.kat || 1, bu = createCanvas(s.c.width * k, s.c.height * k); bu.getContext('2d').drawImage(s.c, 0, 0, bu.width, bu.height);
  if (s.tablo) cizgiSil(bu); const w0 = await ocr(); await w0.setParameters({ user_defined_dpi: '270', tessedit_pageseg_mode: s.tablo ? '11' : '3' });
  const { data } = await (await ocr()).recognize(bu.toBuffer('image/png'), {}, { blocks: true });
  s.kelime = (data.blocks || []).flatMap(b => b.paragraphs).flatMap(p => p.lines).flatMap(l => l.words).map(w => ({ t: w.text, x: w.bbox.x0 / k, y: w.bbox.y0 / k, w: (w.bbox.x1 - w.bbox.x0) / k, h: (w.bbox.y1 - w.bbox.y0) / k, g: w.confidence }));
  s.guven = data.confidence; return s;
}
/** Bir bölgede yazı ve çizgi dışında kalan mürekkep oranı (yüzde). */
function murekkep(s, [bx, by, bw, bh], maske = []) {
  bx = Math.max(0, bx | 0); by = Math.max(0, by | 0); bw = Math.min(s.c.width - bx, bw | 0); bh = Math.min(s.c.height - by, bh | 0); if (bw < 9 || bh < 9) return { oran: 0, genis: 0 };
  const d = s.c.getContext('2d').getImageData(bx, by, bw, bh).data, m = new Uint8Array(bw * bh);
  for (let i = 0; i < m.length; i++) { const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2], l = .3 * r + .59 * g + .11 * b; m[i] = l < 165 || (Math.max(r, g, b) - Math.min(r, g, b) > 24 && l < 236) ? 1 : 0; }
  for (const k of maske) for (let y = Math.max(0, k.y - by - 3 | 0); y < Math.min(bh, k.y + k.h - by + 3); y++) for (let x = Math.max(0, k.x - bx - 3 | 0); x < Math.min(bw, k.x + k.w - bx + 3); x++) m[y * bw + x] = 0;
  for (let y = 0; y < bh; y++) { let n = 0; for (let x = 0; x < bw; x++) n += m[y * bw + x]; if (n > bw * .6) m.fill(0, y * bw, (y + 1) * bw); }
  for (let x = 0; x < bw; x++) { let n = 0; for (let y = 0; y < bh; y++) n += m[y * bw + x]; if (n > bh * .6) for (let y = 0; y < bh; y++) m[y * bw + x] = 0; }
  let t = 0, sol = bw, sag = 0, kt = 0; for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) if (m[y * bw + x]) { t++; const i = (y * bw + x) * 4; kt += .3 * d[i] + .59 * d[i + 1] + .11 * d[i + 2]; if (x < sol) sol = x; if (x > sag) sag = x; }
  return { oran: t / m.length * 100, genis: Math.max(0, sag - sol) / bw, ton: t ? kt / t : 255 };
}
const uzak = (a, b) => { if (Math.abs(a.length - b.length) > 2) return 9; let o = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { const y = [i]; for (let j = 1; j <= b.length; j++) y[j] = Math.min(o[j] + 1, y[j - 1] + 1, o[j - 1] + (a[i - 1] !== b[j - 1])); o = y; } return o[b.length]; };
export const sayfaKaydet = async (s, ad) => { const f = path.join(VERI, 'belge', ad); await writeFile(f, await s.c.encode('jpeg', 82)); return ad; };

/** Kontrol gerektirmeyen belgelerin (ders programı, EK-2, rapor) sayfa görüntüleri. Açılamazsa boş döner. */
export async function onizle(dosya, kimlik, enCok = 4) { let d; try { d = await ac(dosya); const L = []; for (let i = 1; i <= Math.min(d.adet, enCok); i++) L.push(await sayfaKaydet(await d.sayfa(i), `${kimlik}-${i}.jpg`)); return L; } catch { return []; } finally { d?.kapat(); } }

/** Kabul formu ön kontrolü. Sonuç: { liste, sayfalar } */
export async function formKontrol(dosya, b, o, kimlik) {
  const L = [], ek = (kod, k, t, s = '', kutu = null) => L.push({ kod, k, t, s, kutu }); let d;
  try { d = await ac(dosya); } catch { return { okunamaz: true, liste: [{ kod: 'acilmadi', k: 'bad', t: 'Dosya açılamadı', s: 'PDF, JPG veya PNG olarak yeniden kaydedip yükle.' }], sayfalar: [] }; }
  const s0 = await d.sayfa(1); s0.kat = 1.8; s0.tablo = 1; const s = await oku(s0), W = s.c.width, H = s.c.height, metin = sade(s.kelime.map(k => k.t).join(' ')), bitisik = metin.replace(/[^a-z0-9]/g, '');
  const sayfalar = [await sayfaKaydet(s, `${kimlik}-1.jpg`)]; const oran = ([x, y, w, h]) => [x / W, y / H, w / W, h / H].map(v => +Math.max(0, v).toFixed(4));
  if (d.adet > 1) ek('sayfa', 'uyari', `Belge ${d.adet} sayfa`, 'Form tek sayfa olmalı. Yalnızca ilk sayfa kontrol edildi.');
  const bek = b.donem === 'yaz' ? '0296' : '0297', sur = bitisik.match(/fr0?(2[0-9o]{2})/)?.[1]?.replace(/o/g, '0');
  if (sur && '0' + sur === bek) ek('surum', 'ok', 'Form sürümü güncel', 'KDYS.FR.' + bek);
  else if (sur) ek('surum', 'bad', 'Yanlış form yüklenmiş', `Belgede KDYS.FR.0${sur} yazıyor, gereken KDYS.FR.${bek}.`);
  else if (!/staj/.test(metin)) ek('surum', 'bad', 'Bu belge staj kabul formuna benzemiyor', s.kelime.length < 15 ? 'Sayfada okunabilen yazı çok az.' : '');
  else ek('surum', 'uyari', 'Form sürümü okunamadı', `Eski şablon olabilir. Güncel form KDYS.FR.${bek}.`);
  const no = (o.no || '').replace(/\D/g, ''), sayi = s.kelime.map(k => k.t.replace(/\D/g, '')).filter(Boolean);
  const kel = s.kelime.map(k => sade(k.t).replace(/[^a-z]/g, '')), adlar = sade(o.ad).split(/\s+/), bulunan = adlar.filter(a => kel.some(k => uzak(k, a) <= (a.length > 4 ? 1 : 0)));
  const noVar = no && sayi.some(x => x === no), yakin = !noVar && sayi.find(x => x.length === no.length && uzak(x, no) <= 2);
  if (noVar && bulunan.length === adlar.length) ek('kimlik', 'ok', 'Ad ve öğrenci numarası eşleşiyor');
  else if (!noVar && bulunan.length < adlar.length) ek('kimlik', 'bad', 'Form sana ait görünmüyor', yakin ? `Belgede ${yakin} numarası okunuyor, senin numaran ${no}.` : 'Adın ve numaran formda bulunamadı. Doğru dosyayı seçtiğinden emin ol.');
  else ek('kimlik', 'uyari', noVar ? 'Ad formda net okunamadı' : yakin ? `Öğrenci numarası ${yakin} okunuyor` : 'Öğrenci numarası formda net okunamadı', noVar ? '' : `Senin numaran ${no}. Elle bakılmalı.`);
  const bic = t => { const [y, a, g] = t.split('-'); return [`${g}${a}${y}`, `${+g}${+a}${y}`, `${g}${a}${y.slice(2)}`]; }, dz = s.kelime.map(k => k.t.replace(/\D/g, '')).join(' '), var_ = t => bic(t).some(x => dz.includes(x) || dz.replace(/ /g, '').includes(x));
  // İlk okumada bulunamayan tarihin hücresi büyütülüp yalnızca rakam olarak yeniden okunur.
  const hucre = async et => { const k = s.kelime.find(z => z.x > W * .45 && et.test(sade(z.t))); if (!k) return ''; const bh = W * .0235, y0 = k.y + k.h / 2 - bh / 2, c = createCanvas(W * .25 * 3, bh * 3), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(s.c, W * .697, y0, W * .24, bh, 20, 0, W * .24 * 3, bh * 3); cizgiSil(c); const w = await ocr(); await w.setParameters({ tessedit_pageseg_mode: '7', tessedit_char_whitelist: '0123456789.' }); const { data } = await w.recognize(c.toBuffer('image/png')); await w.setParameters({ tessedit_char_whitelist: '' }); return data.text.match(/\d{2}\.?\d{2}\.?\d{4}/)?.[0].replace(/\./g, '') || ''; };
  const bak = async (t, et) => { if (var_(t)) return { ok: 1 }; if (s.metinli) return {}; const o = await hucre(et); return o === bic(t)[0] ? { ok: 1 } : { o: o && `${o.slice(0, 2)}.${o.slice(2, 4)}.${o.slice(4)}` }; };
  const t1 = await bak(b.baslangic, /^baslama/), t2 = await bak(b.bitis, /^bitis/), bk = `Beklenen: ${goster(b.baslangic)} – ${goster(b.bitis)}.`, ot = [t1, t2].map(t => t.o).filter(Boolean), hangi = t1.ok ? 'Bitiş tarihi' : t2.ok ? 'Başlangıç tarihi' : 'Başlangıç ve bitiş tarihi';
  if (t1.ok && t2.ok) ek('tarih', 'ok', 'Tarihler başvurunla aynı'); else if (ot.length || s.metinli) ek('tarih', 'bad', `${hangi} başvurunla uyuşmuyor`, `${ot.length ? `Formda ${ot.join(' ve ')} okunuyor. ` : ''}${bk}`); else ek('tarih', 'uyari', `${hangi} formda net okunamadı`, bk);
  // işveren imzası ve kaşesi: "İmza / Kaşe" yazısının çevresi
  const im = s.kelime.findIndex((k, i) => /kase/.test(sade(k.t)) && s.kelime.slice(Math.max(0, i - 3), i + 1).some(z => /imza/.test(sade(z.t))));
  const a = im >= 0 ? s.kelime.slice(Math.max(0, im - 3), im + 1).find(z => /imza/.test(sade(z.t))) : null;
  const kutu = a ? [a.x - 6, a.y - H * .035, W * .93 - a.x, H * .078] : [W * .63, H * .565, W * .3, H * .085];
  const mas = s.kelime.filter(k => /^(i?mza|\/|kase|imza\/kase)[:.]?$/.test(sade(k.t)) && k.x >= kutu[0] - 4 && k.y > kutu[1] && k.y < kutu[1] + kutu[3]), I = murekkep(s, kutu, mas);
  if (I.oran < .9) ek('imza', 'bad', 'İşveren imzası ve kaşesi görünmüyor', 'Formdaki "İmza / Kaşe" kutusu boş.', oran(kutu));
  else if (I.oran < 2.2 || I.ton > 150) ek('imza', 'uyari', I.ton > 150 ? 'İmza veya kaşe silik görünüyor' : 'Kutuda tek bir iz var', 'Hem imza hem kaşe gerekiyor. İşaretli alana bak.', oran(kutu));
  else ek('imza', 'ok', 'İşveren imzası ve kaşesi bulundu', '', oran(kutu));
  const og = s.kelime.find(k => /^imza[:.]?$/.test(sade(k.t)) && k.x < W * .5 && k.y > H * .6 && k.y < H * .95), ok2 = og ? [og.x + og.w, og.y - H * .022, W * .49 - og.x - og.w, H * .045] : null;
  if (!ok2) ek('ogrimza', 'uyari', 'Senin imzanın yeri okunamadı'); else if (murekkep(s, ok2).oran < .35) ek('ogrimza', 'bad', 'Senin imzan eksik', 'Öğrencinin onayı bölümünü imzala.', oran(ok2)); else ek('ogrimza', 'ok', 'Öğrenci imzası bulundu', '', oran(ok2));
  if (s.metinli) ek('tarama', 'uyari', 'Bu bir tarama değil, dijital belge', 'İmza ve kaşe ıslak olmalı. Çıktı alıp imzalattıktan sonra tarayarak yükle.');
  else if (s.guven < 55) ek('tarama', 'uyari', 'Tarama kalitesi düşük', 'Daha aydınlık ve düz bir tarama deneyebilirsin.');
  else ek('tarama', 'ok', 'Tarama okunaklı');
  ek('bicim', tcGecerli(o.tc) && telGecerli(o.telefon) ? 'ok' : 'uyari', tcGecerli(o.tc) && telGecerli(o.telefon) ? 'T.C. kimlik ve telefon biçimi doğru' : 'T.C. kimlik veya telefon biçimi hatalı', 'Yalnızca biçime bakılır, kime ait olduğu doğrulanmaz.');
  d.kapat(); return { liste: L, sayfalar };
}

const DUR = new Set('ve ile bir bu da de icin olarak olan gibi daha cok her ne ki en sonra kadar yapildi yapilan edildi tarih staj gun gunu sayfa imza kase onay isyeri firma konu calisma yapilan is ogrenci defteri'.split(' '));
/** Defteri sayfa sayfa okur, çıkarımsal özet çıkarır. ilerle(i, n) her sayfada çağrılır. */
export async function defterIncele(dosya, gun, kimlik, ilerle = () => {}) {
  const d = await ac(dosya), n = Math.min(d.adet, 60), S = [], sayfalar = [], cum = [], frek = {}; let vlog = '';
  for (let i = 1; i <= n; i++) {
    const s = await oku(await d.sayfa(i)), W = s.c.width, H = s.c.height, t = s.kelime.map(k => k.t).join(' ').replace(/\s+/g, ' '), kel = s.kelime.filter(k => k.t.length > 2 && k.y > H * .125 && k.y < H * .8);
    sayfalar.push(await sayfaKaydet(s, `${kimlik}-${i}.jpg`));
    vlog ||= t.match(/(?:https?:\/\/)?(?:www\.)?(?:youtu\.be|youtube\.com|vimeo\.com|drive\.google\.com)\/\S+/i)?.[0] || '';
    if (i > n - 2) { const im = s.c.getContext('2d').getImageData(0, 0, W, H), q = jsQR(im.data, W, H); if (q?.data) vlog = q.data; }
    const alt = [W * .05, H * .82, W * .9, H * .15], iz = murekkep(s, alt, s.kelime.filter(k => k.y > H * .8 && k.g > 60));
    S.push({ no: i, kelime: kel.length, bos: kel.length < 12, tarih: t.match(/\b\d{1,2}[./]\d{1,2}[./]\d{2,4}\b/)?.[0] || '', imza: iz.oran > .3, okunamadi: !s.metinli && kel.length >= 12 && s.guven < 45 });
    const go = s.kelime.filter(k => k.y > H * .125 && k.y < H * .8).map(k => k.t).join(' '); for (const c of go.split(/(?<=[.!?])\s+/)) { const w = sade(c).match(/[a-z]{4,}/g) || []; if (w.length < 5 || w.length > 34 || /imza|kase|onaylayan|ogrenci no/.test(sade(c))) continue; cum.push({ c: c.trim(), w, s: i }); }
    ilerle(i, n);
  }
  for (const c of cum) for (const w of new Set(c.w)) if (!DUR.has(w)) frek[w.slice(0, 6)] = (frek[w.slice(0, 6)] || 0) + 1;
  const puan = c => c.w.reduce((a, w) => a + (frek[w.slice(0, 6)] || 0), 0) / Math.sqrt(c.w.length) / 3 + new Set(c.w).size * .1, sec = [], dolu = new Set();
  for (const c of cum.filter(c => cum.filter(z => sade(z.c).slice(0, 30) === sade(c.c).slice(0, 30)).length < 7 && !/http/.test(c.c)).sort((a, b) => puan(b) - puan(a))) { if (sec.length >= 8) break; const im = sade(c.c).slice(0, 40); if (dolu.has(c.s) || dolu.has(im)) continue; dolu.add(c.s); dolu.add(im); sec.push({ s: c.s, c: c.c }); }
  const ic = S.filter(x => !x.bos), B = [], say = f => S.filter(f).map(x => x.no);
  const bu = (k, t, sy = []) => B.push({ k, t, s: sy });
  bu(ic.length >= gun ? 'ok' : 'bad', `${ic.length} dolu sayfa var, en az ${gun} gerekiyor`);
  if (say(x => x.bos).length) bu('uyari', 'Boş veya çok az yazılı sayfa', say(x => x.bos));
  if (say(x => x.okunamadi).length) bu('uyari', 'Okunamayan sayfa', say(x => x.okunamadi));
  const im = say(x => !x.bos && !x.imza && x.no > 1); bu(im.length ? 'uyari' : 'ok', im.length ? 'Altında imza veya kaşe izi görünmeyen sayfa' : 'Sayfaların altında imza veya kaşe izi var', im);
  bu(vlog ? 'ok' : 'uyari', vlog ? 'Vlog bağlantısı bulundu' : 'Vlog bağlantısı veya karekod bulunamadı');
  d.kapat(); return { sayfa: S, bulgu: B, ozet: sec.sort((a, b) => a.s - b.s), vlog, sayfalar };
}
