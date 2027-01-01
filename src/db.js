import { DatabaseSync } from 'node:sqlite';
import { scryptSync, randomBytes, timingSafeEqual } from 'node:crypto';
import { mkdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
export const KOK = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const VERCELDE = !!(process.env.VERCEL || KOK.startsWith('/var/task')); // VERCEL değişkeni çalışma anında kapalı olabilir
export const BULUT = VERCELDE || !!process.env.BULUT; if (BULUT) process.env.TZ = 'Europe/Istanbul';
export const VERI = process.env.VERI || (BULUT ? '/tmp/staj-veri' : path.join(KOK, 'veri'));
for (const d of ['belge', 'giden']) mkdirSync(path.join(VERI, d), { recursive: true });
const DOSYA = path.join(VERI, 'staj.db'); if (BULUT && !existsSync(DOSYA) && existsSync(path.join(KOK, 'veri/staj.db'))) writeFileSync(DOSYA, readFileSync(path.join(KOK, 'veri/staj.db'))) /* kopyalama salt okunur iznini de taşır */;
export let db = new DatabaseSync(DOSYA);
db.exec(`PRAGMA journal_mode=${BULUT ? 'DELETE' : 'WAL'}; PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS kullanici(id INTEGER PRIMARY KEY, rol TEXT, ad TEXT, no TEXT UNIQUE, eposta TEXT UNIQUE, sifre TEXT, bolum TEXT, danisman_id INTEGER, tc TEXT, dogum TEXT, telefon TEXT);
CREATE TABLE IF NOT EXISTS oturum(token TEXT PRIMARY KEY, kullanici_id INTEGER, tarih TEXT);
CREATE TABLE IF NOT EXISTS basvuru(id INTEGER PRIMARY KEY, ogrenci_id INTEGER REFERENCES kullanici(id), tur TEXT, donem TEXT, durum TEXT DEFAULT 'taslak', baslangic TEXT, bitis TEXT, gunler TEXT, firma TEXT DEFAULT '{}', ucret INTEGER DEFAULT 0, elle INTEGER DEFAULT 0, ogrenci_notu TEXT DEFAULT '', adim INTEGER DEFAULT 0, buro_tarih TEXT, sigorta_tarih TEXT, sicil_tarih TEXT, sicil_alan TEXT, sicil_not TEXT, sonuc_tarih TEXT, not_tarih TEXT, notu TEXT, vlog TEXT, tarih TEXT, guncel TEXT);
CREATE TABLE IF NOT EXISTS belge(id INTEGER PRIMARY KEY, basvuru_id INTEGER REFERENCES basvuru(id), tur TEXT, surum INTEGER, dosya TEXT, ad TEXT, durum TEXT DEFAULT 'yuklendi', kontrol TEXT, gerekce TEXT, sayfalar TEXT, tarih TEXT);
CREATE TABLE IF NOT EXISTS islem(id INTEGER PRIMARY KEY, basvuru_id INTEGER, belge_id INTEGER, kullanici_id INTEGER, islem TEXT, ayrinti TEXT, tarih TEXT);
CREATE TABLE IF NOT EXISTS bildirim(id INTEGER PRIMARY KEY, kullanici_id INTEGER, metin TEXT, link TEXT, okundu INTEGER DEFAULT 0, tarih TEXT);
CREATE TABLE IF NOT EXISTS soru(id INTEGER PRIMARY KEY, kullanici_id INTEGER, soru TEXT, yanit TEXT, kaynak TEXT, durum TEXT, tarih TEXT);
CREATE TABLE IF NOT EXISTS talep(id INTEGER PRIMARY KEY, basvuru_id INTEGER REFERENCES basvuru(id), tur TEXT, sebep TEXT, durum TEXT DEFAULT 'bekliyor', yanit TEXT DEFAULT '', tarih TEXT, karar_tarih TEXT);
CREATE TABLE IF NOT EXISTS rapor(id INTEGER PRIMARY KEY, basvuru_id INTEGER REFERENCES basvuru(id), belge_id INTEGER, bas TEXT, bit TEXT, gun INTEGER DEFAULT 0, durum TEXT DEFAULT 'bekliyor', yanit TEXT DEFAULT '', tarih TEXT, karar_tarih TEXT);
CREATE TABLE IF NOT EXISTS baglanti(ozet TEXT PRIMARY KEY, tur TEXT, no TEXT, eposta TEXT, rol TEXT, ad TEXT, tarih TEXT);
CREATE TABLE IF NOT EXISTS hatirlatma(basvuru_id INTEGER, kod TEXT, PRIMARY KEY(basvuru_id, kod));
CREATE TABLE IF NOT EXISTS ayar(anahtar TEXT PRIMARY KEY, deger TEXT);
CREATE TABLE IF NOT EXISTS tatil(tarih TEXT PRIMARY KEY, ad TEXT);
CREATE TABLE IF NOT EXISTS posta(id INTEGER PRIMARY KEY, kime TEXT, konu TEXT, govde TEXT, ek TEXT, durum TEXT, tarih TEXT);`);
// Eski sürümden kalan veritabanına eksik alanları ekler.
const alan = (t, L) => { const v = new Set(db.prepare(`PRAGMA table_info(${t})`).all().map(x => x.name)); for (const [a, d] of Object.entries(L)) if (!v.has(a)) db.exec(`ALTER TABLE ${t} ADD COLUMN ${a} ${d}`); };
alan('basvuru', { gun: 'INTEGER DEFAULT 20', gerekce: "TEXT DEFAULT ''", gonderim: 'TEXT', ders_durum: 'TEXT', dersler: "TEXT DEFAULT '[]'", inceleyen: 'TEXT', asil_tarih: 'TEXT', eski_staj: 'INTEGER DEFAULT 0', eski_gun: 'INTEGER', ana_id: 'INTEGER', sonuc: 'TEXT', kabul_gun: 'INTEGER', sonuc_not: "TEXT DEFAULT ''", hizli: 'INTEGER DEFAULT 0', obs_tarih: 'TEXT' });
alan('kullanici', { giris: 'TEXT' }); alan('belge', { ozet: 'TEXT' }); alan('soru', { sss: 'INTEGER DEFAULT 0' });
const hazir = new Map(), H = q => { if (!hazir.has(q)) hazir.set(q, db.prepare(q)); return hazir.get(q); };
/** Kalıcı depodan gelen veritabanını yerine koyar ve geri verir. */
export const vtYukle = b => { db.close(); hazir.clear(); writeFileSync(DOSYA, b); db = new DatabaseSync(DOSYA); db.exec('PRAGMA foreign_keys=ON'); }, vtAl = () => readFileSync(DOSYA);
export const tek = (q, ...a) => H(q).get(...a), hepsi = (q, ...a) => H(q).all(...a), calis = (q, ...a) => H(q).run(...a);
export const simdi = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 19); };
export const bugun = () => simdi().slice(0, 10);
export const sifrele = s => { const t = randomBytes(16).toString('hex'); return t + ':' + scryptSync(s, t, 32).toString('hex'); };
export const sifreDogru = (s, k) => { const [t, h] = k.split(':'); return timingSafeEqual(scryptSync(s, t, 32), Buffer.from(h, 'hex')); };
export const ayarAl = k => { const r = tek('SELECT deger FROM ayar WHERE anahtar=?', k); return r && JSON.parse(r.deger); };
export const ayarYaz = (k, v) => calis('INSERT INTO ayar VALUES(?,?) ON CONFLICT(anahtar) DO UPDATE SET deger=excluded.deger', k, JSON.stringify(v));
/** 2026-2027 akademik takvimi ve bölümün staj kuralları. Komisyon Ayarlar ekranından değiştirir. */
export const ILK_KURAL = { gun: 20, enGec: 10, donemGun: 10, teslimGun: 30, itirazGun: 5, yaz: { bas: '2027-06-01', bit: '2027-07-16' }, takvim: { baharBut: '2027-07-02', guzBas: '' }, sinavlar: [
  { ad: 'Güz yarıyıl sonu sınavları', bas: '2027-01-04', bit: '2027-01-15', tur: 'sinav' }, { ad: 'Güz bütünleme sınavları', bas: '2027-01-25', bit: '2027-01-29', tur: 'but' }, { ad: 'Bahar ara sınavları', bas: '2027-04-05', bit: '2027-04-13', tur: 'sinav' },
  { ad: 'Bahar yarıyıl sonu sınavları', bas: '2027-06-10', bit: '2027-06-18', tur: 'sinav' }, { ad: 'Bahar bütünleme sınavları', bas: '2027-06-28', bit: '2027-07-02', tur: 'but' }] };
{ const k = ayarAl('kural'); if (k && !k.takvim) { ayarYaz('kural', ILK_KURAL); calis("DELETE FROM tatil WHERE ad LIKE '%arife%' OR ad LIKE '%yarım gün%'"); } const g = ayarAl('genel'); if (g && !g.ogrAlan) ayarYaz('genel', { ...g, ogrAlan: 'ogr.balikesir.edu.tr' }); }
export const kurallar = () => ({ ...ayarAl('kural'), tatil: Object.fromEntries(hepsi('SELECT * FROM tatil').map(t => [t.tarih, t.ad])) });
export const kayit = (bid, uid, islem, ayrinti = '', belge = null) => calis('INSERT INTO islem(basvuru_id,belge_id,kullanici_id,islem,ayrinti,tarih) VALUES(?,?,?,?,?,?)', bid, belge, uid, islem, ayrinti, simdi());
