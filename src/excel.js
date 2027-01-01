import ExcelJS from 'exceljs';
const tr = s => s ? s.slice(0, 10).split('-').reverse().join('.') : '', gn = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
export const SUTUN = {
  tc: ['T.C. Kimlik No', b => b.o.tc], ad: ['Adı', b => b.o.ad.split(' ').slice(0, -1).join(' ')], soyad: ['Soyadı', b => b.o.ad.split(' ').at(-1)], no: ['Öğrenci No', b => b.o.no], dogum: ['Doğum Tarihi', b => tr(b.o.dogum)],
  telefon: ['Telefon', b => b.o.telefon], eposta: ['E-posta', b => b.o.eposta], bolum: ['Bölüm', b => b.o.bolum], tur: ['Staj Türü', b => b.tur], bas: ['Başlangıç', b => tr(b.baslangic)], bit: ['Bitiş', b => tr(b.bitis)], gun: ['İş Günü', b => b.kabul_gun ?? b.gun],
  gunler: ['Çalışılan Günler', b => b.gunler.map(g => gn[g]).join(', ')], firma: ['İşyeri', b => b.firma.ad], adres: ['İşyeri Adresi', b => b.firma.adres], ftel: ['İşyeri Telefonu', b => b.firma.telefon], ucret: ['Ücret Alıyor mu', b => b.ucret ? 'Evet' : 'Hayır']
};
export async function tablo(ad, sutun, satir) {
  const W = new ExcelJS.Workbook(), s = W.addWorksheet(ad, { views: [{ state: 'frozen', ySplit: 1 }] }), S = sutun.map(k => SUTUN[k]).filter(Boolean);
  s.columns = S.map(([h]) => ({ header: h, width: Math.max(12, h.length + 3) })); satir.forEach(b => s.addRow(S.map(([, f]) => f(b) ?? '')));
  s.getRow(1).eachCell(c => { c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF00605D' } }; });
  s.columns.forEach(c => { let m = c.width; c.eachCell(x => m = Math.max(m, String(x.value ?? '').length + 2)); c.width = Math.min(44, m); }); if (satir.length) s.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: S.length } };
  return Buffer.from(await W.xlsx.writeBuffer());
}
