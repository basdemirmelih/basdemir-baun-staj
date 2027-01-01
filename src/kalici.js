// Vercel gibi kalıcı diski olmayan yerlerde veritabanını ve belgeleri Postgres'te saklar.
// Her istekten önce son sürüm alınır, yazan istekten sonra yeni sürüm kaydedilir. Kendi bilgisayarında devre dışıdır.
import path from 'node:path'; import { existsSync, readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { KOK, VERI, BULUT, tek, vtYukle, vtAl, ayarAl } from './db.js';
const url = process.env.DATABASE_URL || process.env.POSTGRES_URL || ''; export const KALICI = BULUT && !!url;
let havuz, hazir, surum = 0, sonDegisim = 0, sonBakis = 0, kuyruk = Promise.resolve(), yazan = 0; const gitti = new Map(), paket = path.join(KOK, 'veri');
const sor = (q, a) => havuz.query(q, a), degisim = () => tek('SELECT total_changes() n').n;
const kur = () => hazir ||= (async () => {
  const { default: pg } = await import('pg'); havuz = new pg.Pool({ connectionString: url, max: 3, idleTimeoutMillis: 10000, ssl: /localhost|127\.0\.0\.1/.test(url) ? false : { rejectUnauthorized: true } }); havuz.on('error', e => console.error('Veritabanı bağlantısı koptu:', e.message));
  for (const t of ['durum(id int primary key, surum int not null, tohum text, veri bytea not null)', 'dosya(ad text primary key, veri bytea not null)', 'parca(kim text, n int, kullanici int, veri bytea not null, zaman timestamptz default now(), primary key(kim, n))']) await sor('CREATE TABLE IF NOT EXISTS ' + t).catch(e => { if (!/already exists|duplicate key/.test(e.message)) throw e; });
  // Yeni örnek veriyle yayınlandıysa baştan başlat.
  const th = ayarAl('tohum') || '', v = vtAl(); await sor("INSERT INTO durum VALUES(1,1,$1,$2) ON CONFLICT(id) DO UPDATE SET surum=durum.surum+1,tohum=$1,veri=$2 WHERE COALESCE(durum.tohum,'')<$1", [th, v]); sonDegisim = degisim();
})().catch(e => { hazir = null; throw e; });
export async function tazele(hemen, tembel) {
  if (!KALICI) return; await kur(); if (tembel && Date.now() - sonBakis < 1000) return;
  const r = (await sor('SELECT surum FROM durum WHERE id=1')).rows[0]; sonBakis = Date.now(); if (r.surum === surum || (!hemen && yazan)) return;
  const d = (await sor('SELECT surum,veri FROM durum WHERE id=1')).rows[0]; if (!hemen && yazan) return; vtYukle(d.veri); surum = d.surum; sonDegisim = degisim();
}
async function dosyalariYolla() { const k = path.join(VERI, 'belge'); for (const ad of readdirSync(k)) { const m = statSync(path.join(k, ad)).mtimeMs; if (gitti.get(ad) === m) continue; await sor('INSERT INTO dosya VALUES($1,$2) ON CONFLICT(ad) DO UPDATE SET veri=$2', [ad, readFileSync(path.join(k, ad))]); gitti.set(ad, m); } }
/** Değişiklik varsa kaydeder. Bu arada başka bir sunucu yazdıysa false döner. */
async function isle() { if (degisim() === sonDegisim) return true; await dosyalariYolla(); const r = await sor('UPDATE durum SET veri=$1,surum=surum+1 WHERE id=1 AND surum=$2', [vtAl(), surum]); if (!r.rowCount) return false; surum++; sonDegisim = degisim(); return true; }
/** Yazan işleri sıraya koyar; çakışmada son sürümü alıp yeniden dener. */
export function yazarak(f) {
  if (!KALICI) return f(); const is = kuyruk.then(async () => { yazan++; try { for (let i = 0; ; i++) { await tazele(true); let r; try { r = await f(); } catch (e) { surum = 0; throw e; } if (await isle()) return r; surum = 0; if (i < 6) await new Promise(r => setTimeout(r, 40 * i + Math.random() * 120)); else throw Object.assign(new Error('Aynı anda başka bir işlem yapıldı. Yeniden dene.'), { kod: 409 }); } } finally { yazan--; } }); kuyruk = is.catch(() => {}); return is;
}
/** Belgenin yolunu verir, gerekirse veritabanından veya paketten getirir. Yoksa null. */
export async function getir(ad, guncel) {
  const y = path.join(VERI, 'belge', ad), p = path.join(paket, 'belge', ad); if (!guncel && existsSync(y)) return y;
  if (KALICI) { await kur(); const r = (await sor('SELECT veri FROM dosya WHERE ad=$1', [ad])).rows[0]; if (r) { writeFileSync(y, r.veri); gitti.set(ad, statSync(y).mtimeMs); return y; } } return existsSync(y) ? y : existsSync(p) ? p : null;
}
/** Vercel tek istekte 4,5 MB kabul eder; büyük dosyalar parça parça gelir. */
export const parcaYaz = async (kim, n, kul, veri) => { await kur(); await sor("DELETE FROM parca WHERE zaman<now()-interval '1 hour'"); await sor('INSERT INTO parca(kim,n,kullanici,veri) VALUES($1,$2,$3,$4) ON CONFLICT(kim,n) DO NOTHING', [kim, n, kul, veri]); };
export const parcaAl = async (kim, kul) => { await kur(); return Buffer.concat((await sor('SELECT veri FROM parca WHERE kim=$1 AND kullanici=$2 ORDER BY n', [kim, kul])).rows.map(r => r.veri)); };
