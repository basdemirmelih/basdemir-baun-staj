// Kaynaklı soru-cevap: önce ilgili kaynağı bulur (BM25), bulamazsa uydurmaz, görevliye aktarır.
import { readFileSync } from 'node:fs'; import path from 'node:path';
import { KOK, hepsi, tek, kurallar, bugun } from './db.js'; import { sade } from './belge.js';
import { planla, goster, tarihDenetle, durumAdi, tarih, ekle } from '../public/kurallar.js';
const BIL = JSON.parse(readFileSync(path.join(KOK, 'bilgi/bilgi.json'), 'utf8'));
const MUAF = ['durum', 'dersyok', 'pencere', 'ongun', 'pzt'];
const DUR = new Set('ve ile bir bu mi mu ne nasil icin de da ki ben benim olur olarak var yok staj staji stajim stajimi staja stajda stajin yapabilir miyim yapmaliyim gerekir gerekiyor lazim acaba hocam merhaba'.split(' '));
const kok = s => sade(s).split(/[^a-z0-9]+/).filter(w => w.length > 1 && !DUR.has(w)).map(w => w.slice(0, 5));
const kaynaklar = () => [...BIL, ...hepsi("SELECT soru s, yanit y, kaynak k FROM soru WHERE (durum IN ('duzeltildi','yanitlandi') OR sss=1) AND yanit<>''")];
function ara(q) {
  const D = kaynaklar().map(d => ({ ...d, w: [...kok(d.s), ...kok(d.s), ...kok(d.y)] })), Q = [...new Set(kok(q))], ort = D.reduce((a, d) => a + d.w.length, 0) / D.length; if (!Q.length) return [];
  const idf = Object.fromEntries(Q.map(t => { const n = D.filter(d => d.w.includes(t)).length; return [t, n ? Math.log(1 + (D.length - n + .5) / (n + .5)) : 0]; }));
  return D.map(d => ({ d, kap: Q.filter(t => d.w.includes(t)).length / Q.length, p: Q.reduce((a, t) => { const f = d.w.filter(x => x === t).length; return a + idf[t] * f * 2.2 / (f + 1.2 * (.4 + .6 * d.w.length / ort)); }, 0) })).sort((a, b) => b.p - a.p);
}
const AY = ['ocak', 'subat', 'mart', 'nisan', 'mayis', 'haziran', 'temmuz', 'agustos', 'eylul', 'ekim', 'kasim', 'aralik'];
export function yanitla(q, k) {
  const t = sade(q), ay = kurallar(), m = t.match(/(\d{1,2})\s*(ocak|subat|mart|nisan|mayis|haziran|temmuz|agustos|eylul|ekim|kasim|aralik)/) || t.match(/(\d{1,2})[./](\d{1,2})/);
  if (m && /basla|bit|kac|yapabil|olur/.test(t)) {
    const a = isNaN(m[2]) ? AY.indexOf(m[2]) + 1 : +m[2]; let y = +(t.match(/20\d\d/)?.[0] || bugun().slice(0, 4)), s = `${y}-${String(a).padStart(2, '0')}-${m[1].padStart(2, '0')}`; if (s < bugun() && !/20\d\d/.test(t)) s = (y + 1) + s.slice(4);
    if (a >= 1 && a <= 12 && tarih(s).getDate() === +m[1]) {
      const yaz = a >= 6 && a <= 8, g = yaz ? [1, 2, 3, 4, 5] : [1, 2, 3], p = planla(s, g, ay.tatil), u = tarihDenetle({ donem: yaz ? 'yaz' : 'donem', baslangic: s, gunler: g }, ay, bugun()).filter(x => ['uyari', 'engel'].includes(x.k) && (!MUAF.includes(x.kod) || x.kod === 'pzt')), sn = yaz ? [] : (ay.sinavlar || []).filter(x => p.is.some(d => d >= x.bas && d <= x.bit));
      return { durum: 'otomatik', yanit: `${goster(s, { day: 'numeric', month: 'long', year: 'numeric', weekday: 'long' })} günü, ${yaz ? 'haftada 5 gün' : 'haftada 3 gün (pzt, sal, çar)'} çalışarak başlarsan 20 iş günün ${goster(p.bitis, { day: 'numeric', month: 'long', year: 'numeric', weekday: 'long' })} günü biter.${p.atlanan.length ? ` ${p.atlanan.length} tatil günü atlandı.` : ''}${u.length ? ' Dikkat: ' + u.map(x => x.t).join('. ') + '.' : ''}${sn.length ? ` Derslerin sürüyorsa şu dönemlere bak: ${sn.map(x => `${x.ad} (${goster(x.bas, { day: 'numeric', month: 'long' })} – ${goster(x.bit, { day: 'numeric', month: 'long' })})`).join(', ')}.` : ''} Başvurunu en geç ${goster(ekle(s, -ay.enGec), { day: 'numeric', month: 'long' })} günü göndermelisin.`, kaynak: 'Akademik takvim ve resmî tatiller' };
    }
  }
  if (/(basvurum|durumum|stajim|belgem|defterim).*(ne durumda|nerede|onaylandi|asama|durum)|durumum ne/.test(t)) {
    if (!k) return { durum: 'giris', yanit: 'Kişisel başvuru durumunu görmem için giriş yapmalısın.', kaynak: '' };
    const b = tek("SELECT * FROM basvuru WHERE ogrenci_id=? ORDER BY id DESC", k.id); return { durum: 'otomatik', yanit: b ? `${b.tur} başvurunun durumu: ${durumAdi(b, bugun())}.` : 'Henüz bir başvurun yok.', kaynak: 'Başvuru kaydın' };
  }
  const r = ara(q), i = r[0];
  if (i && i.p > 2.6 && i.kap >= .4) return { durum: 'otomatik', yanit: i.d.y, kaynak: i.d.k || 'Komisyon yanıtı' };
  if (!/staj|teknokent|defter|sicil|sigorta|sgk|firma|isyeri|is yeri|komisyon|vlog|belge|form|kase|imza|ek-|obs|basvur/.test(t)) return { durum: 'konudisi', yanit: 'Bu soru stajla ilgili görünmüyor. Yalnızca staj süreciyle ilgili soruları yanıtlıyorum.', kaynak: '' };
  return { durum: 'bekliyor', yanit: k ? 'Kaynaklarda güvenilir bir yanıt bulamadım, sorunu komisyona ilettim. Yanıtlanınca bildirim alacaksın.' : 'Kaynaklarda güvenilir bir yanıt bulamadım. Giriş yaparsan sorunu komisyona iletebilirim.', kaynak: '' };
}
export const benzer = L => { const G = []; for (const s of L) { const w = new Set(kok(s.soru)), g = G.find(g => { const o = [...w].filter(x => g.w.has(x)).length; return o >= 2 && o / Math.min(w.size, g.w.size) >= .6; }); g ? g.l.push(s) : G.push({ w, l: [s] }); } return G.map(g => g.l); };
