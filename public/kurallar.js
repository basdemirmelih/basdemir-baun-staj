// Tarih ve başvuru kuralları. Hem sunucu hem tarayıcı aynı dosyayı kullanır.
export const GUNLER = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
const bol = s => s.split('-').map(Number);
export const tarih = s => { const [y, a, g] = bol(s); return new Date(y, a - 1, g, 12); };
export const yaz = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const ekle = (s, n) => { const d = tarih(s); d.setDate(d.getDate() + n); return yaz(d); };
export const fark = (a, b) => Math.round((tarih(b) - tarih(a)) / 864e5);
export const gecerliTarih = s => /^\d{4}-\d\d-\d\d$/.test(s || '') && yaz(tarih(s)) === s;
export const goster = (s, o = { day: 'numeric', month: 'long', year: 'numeric' }) => s ? tarih(s.slice(0, 10)).toLocaleDateString('tr-TR', o) : '';
const ga = s => goster(s, { day: 'numeric', month: 'long' });

/** Seçilen günlerde, tatilleri atlayarak iş günlerini dizer. */
export function planla(baslangic, gunler, tatil = {}, adet = 20) {
  const is = [], atlanan = [];
  let s = baslangic;
  for (let i = 0; i < 500 && is.length < adet; i++, s = ekle(s, 1)) {
    if (!gunler.includes(tarih(s).getDay())) continue;
    (tatil[s] ? atlanan : is).push(s);
  }
  return { is, atlanan, bitis: is.at(-1) };
}
/** Pazartesi-cuma sayarak n iş günü sonrası (itiraz süresi). */
export const isGunuSonra = (s, n, tatil = {}) => { let d = s.slice(0, 10); while (n > 0) { d = ekle(d, 1); const g = tarih(d).getDay(); if (g && g < 6 && !tatil[d]) n--; } return d; };

export const DERS_DURUM = { ders: 'Derslerim sürüyor', mezun: 'Yalnızca stajım kaldı', ff: 'Devamsız FF dersim kaldı' };
/** Ücretin bir kısmını devletten isteyen özel işyeri için EK-2 gerekir. */
export const ek2Gerek = b => !!(b.ucret && b.firma?.katki && !b.firma?.kamu);

/**
 * Başvuru tarihlerini denetler. Satır: kod, k (ok | uyari | engel | bilgi), t metin, s ayrıntı, g gerekçe isteniyor.
 * b: donem, baslangic, gunler, gun, ders_durum, dersler, giris (eğitime başlanan yıl), gonderim
 */
export function tarihDenetle(b, ayar, bugun) {
  const { donem, baslangic, gunler, ders_durum: dd } = b, L = [], ek = (kod, k, t, s = '', g = 0) => L.push({ kod, k, t, s, g });
  if (!baslangic) { ek('bos', 'engel', 'Başlangıç günü seçilmedi'); return L; }
  const p = planla(baslangic, gunler, ayar.tatil, b.gun || ayar.gun), T = ayar.takvim || {}, ref = (b.gonderim || bugun).slice(0, 10), sonGun = ekle(baslangic, -ayar.enGec), yazMi = donem === 'yaz';
  if (gunler.includes(0)) ek('pazar', 'engel', 'Pazar günü iş günü sayılmaz');
  if (gunler.length < 3) ek('ucgun', 'engel', 'Haftada en az 3 gün seçmelisin');
  if (!p.bitis) return L;
  if (!gunler.includes(tarih(baslangic).getDay()) || ayar.tatil[baslangic]) ek('ilk', 'engel', 'Başlangıç günü çalışılan bir gün değil', ayar.tatil[baslangic] || 'Seçtiğin staj günlerinden birinde başlamalısın.');
  if (bugun >= baslangic && !b.gonderim) ek('gecmis', 'engel', 'Başlangıç günü geçmiş', 'İleri bir tarih seç.');
  if (b.giris && T.baharBut) { const ilk = `${+b.giris + 1}${T.baharBut.slice(4)}`; if (baslangic <= ilk) ek('ilkyil', 'engel', 'Staj için erken', `İlk staj, eğitime başladığın yılın bahar sınavları bittikten sonra yapılabilir (${goster(ilk)}).`); }
  if (yazMi) {
    const y = ayar.yaz;
    if (baslangic.slice(0, 4) !== y.bas.slice(0, 4)) ek('yazyil', 'engel', `${baslangic.slice(0, 4)} yaz takvimi henüz açıklanmadı`, `Sistemde ${y.bas.slice(0, 4)} yazının takvimi var.`);
    else {
      if (T.baharBut && baslangic <= T.baharBut) ek('yazbas', 'engel', 'Yaz stajı bütünleme sınavlarından sonra başlar', `Bütünlemeler ${goster(T.baharBut)} günü bitiyor.`);
      if (T.guzBas && p.bitis >= T.guzBas) ek('yazbit', 'engel', 'Yaz stajı güz yarıyılı başlamadan bitmeli', `Güz yarıyılı ${goster(T.guzBas)} günü başlıyor.`);
      else if (!T.guzBas && p.bitis >= `${baslangic.slice(0, 4)}-09-01`) ek('guzyok', 'uyari', 'Staj eylüle sarkıyor', 'Güz yarıyılının başlangıcı henüz girilmedi. Staj o günden önce bitmeli.');
      if (ref < y.bas) ek('pencere', 'engel', `Yaz başvuruları ${ga(y.bas)} günü açılıyor`, 'Taslağın kayıtlı kalır, o gün gönderebilirsin.');
      else if (ref > y.bit) ek('pencere', 'engel', 'Yaz stajı başvuruları kapandı', `Son gün ${goster(y.bit)} idi.`);
      else ek('pencere', 'bilgi', `Yaz başvurusunun son günü ${ga(y.bit)}`);
    }
  } else {
    if (!DERS_DURUM[dd]) ek('durum', 'engel', 'Ders durumunu seç', 'Dönem içi stajda hangi günlerin uygun olduğu buna göre belirlenir.');
    if (dd === 'ders') {
      const D = (b.dersler || []).filter(d => d.ad?.trim()), c = D.filter(d => d.zorunlu && gunler.includes(+d.gun));
      if (!D.length) ek('dersyok', 'engel', 'Ders programını ekle', 'Derslerini günleriyle yaz, devam zorunlu olanları işaretle.');
      else if (c.length) ek('cakisma', 'engel', 'Staj günlerinde devam zorunluluğu olan dersin var', c.map(d => `${GUNLER[d.gun]}: ${d.ad.trim()}`).join(', '));
      else ek('cakisma', 'ok', 'Staj günlerinde devam zorunluluğu olan dersin yok');
    }
    if (dd !== 'mezun' && T.baharBut && baslangic > T.baharBut && baslangic < (T.guzBas || `${T.baharBut.slice(0, 4)}-09-01`)) ek('yazsec', 'engel', 'Bu tarih yaz dönemine denk geliyor', 'Dönem olarak Yaz’ı seç.');
    const ka = (ayar.sinavlar || []).map(x => ({ ...x, n: p.is.filter(g => g >= x.bas && g <= x.bit).length })).filter(x => x.n), yz = x => `${x.ad}: ${ga(x.bas)} – ${ga(x.bit)}`;
    const but = ka.filter(x => x.tur === 'but'), sn = ka.filter(x => x.tur !== 'but');
    if (dd === 'ders' && but.length) ek('but', 'engel', 'Bütünleme döneminde staj yapılamaz', but.map(yz).join(', '));
    if (dd === 'ders' && sn.length) ek('sinav', 'uyari', 'Staj sınav haftalarına denk geliyor', sn.map(yz).join(', ') + '. Sınavın olan günde staj yapamazsın.');
    if (dd === 'ff' && ka.length) ek('sinav', 'engel', 'Sınav dönemlerinde staj yapılamaz', ka.map(yz).join(', '));
    if (dd && !ka.length) ek('sinav', 'ok', 'Sınav dönemleriyle çakışmıyor');
    if (+ref.slice(8) > ayar.donemGun) ek('pencere', 'uyari', `Bu ayın başvuru günü geçti`, `Dönem içi başvurular her ayın ${ayar.donemGun}. gününe kadar yapılır.`, 1);
    else ek('pencere', 'bilgi', `Dönem içi başvuru ayın ${ayar.donemGun}. gününe kadar açık`);
  }
  if (tarih(baslangic).getDay() !== 1) ek('pzt', 'uyari', 'Staj pazartesi başlamıyor', 'Pazartesi dışında başlamak için geçerli bir gerekçe yazmalısın.', 1);
  const adlar = [...new Set(p.atlanan.map(x => ayar.tatil[x]))];
  ek('tatil', 'ok', p.atlanan.length ? `${p.atlanan.length} tatil günü hesaptan çıkarıldı` : 'Bu aralıkta resmî tatile denk gelen gün yok', adlar.join(', '));
  if (ref > sonGun && !(bugun >= baslangic && !b.gonderim)) ek('ongun', 'uyari', `Başlangıca ${ayar.enGec} günden az kaldı`, `Son başvuru günü ${ga(sonGun)} idi. Geç gönderilen başvuruda staj geçersiz sayılabilir.`, 1);
  else if (ref <= sonGun) ek('ongun', 'bilgi', `En geç ${ga(sonGun)} günü gönder`, `Başvuru, başlangıçtan en az ${ayar.enGec} gün önce yapılır.`);
  return L;
}
/** Belgelerin son teslim günü. Yaz stajında güz başlangıcı girilmemişse boş döner. */
export const teslimGunu = (b, ayar) => { if (!b.bitis) return null; const n = ayar.teslimGun || 30, T = ayar.takvim || {}; if (b.donem !== 'yaz') return ekle(b.bitis, n); return T.guzBas && T.guzBas > b.bitis ? ekle(T.guzBas, n) : null; };

export function tcGecerli(t) {
  if (!/^[1-9]\d{10}$/.test(t || '')) return false;
  const d = [...t].map(Number), tek = d[0] + d[2] + d[4] + d[6] + d[8], cift = d[1] + d[3] + d[5] + d[7];
  return ((tek * 7 - cift) % 10 + 10) % 10 === d[9] && d.slice(0, 10).reduce((a, b) => a + b) % 10 === d[10];
}
export const telGecerli = t => /^0?\d{10}$/.test((t || '').replace(/\D/g, ''));

export const DURUM = {
  taslak: 'Taslak', inceleme: 'İnceleme bekliyor', duzeltme: 'Düzeltme bekliyor', onay: 'Büroya hazır', buroda: 'Büroya iletildi', sigortali: 'Staja hazır', teslim: 'Defter incelemede',
  defter_duzeltme: 'Defter düzeltmede', kismi: 'Kısmen kabul edildi', tamam: 'Not girişi bekliyor', notlandi: 'Tamamlandı', red: 'Reddedildi', iptal: 'İptal edildi'
};
export const durumAdi = (b, bugun) => b.durum === 'inceleme' && b.inceleyen ? 'Komisyon inceliyor' : b.durum === 'sigortali' && bugun >= b.baslangic ? bugun <= b.bitis ? 'Staj sürüyor' : 'Defter bekleniyor' : DURUM[b.durum];
export const TUR_AD = { form: 'Kabul formu', ek2: 'EK-2 formu', ders: 'Ders programı veya transkript', defter: 'Staj defteri', sicil: 'Sicil fişi', rapor: 'Sağlık raporu' };
/** Formdaki bilgilerin özeti. Form yüklendikten sonra bilgi değişirse yeni form istenir. */
export const ozetle = b => [b.tur, b.donem, b.baslangic, b.bitis, b.gun || 20, b.gunler.join(''), b.firma.ad].join('|');
