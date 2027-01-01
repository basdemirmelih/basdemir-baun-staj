// Vercel giriş noktası. PDF işleyicisi, derleyicinin pakete alması için burada anılır.
let uygulama, hata;
try { await import('pdfjs-dist/legacy/build/pdf.worker.mjs'); uygulama = (await import('../sunucu.js')).default; } catch (e) { hata = e; console.error('Sunucu açılamadı:', e); }
export default (q, s) => { if (uygulama) return uygulama(q, s); s.statusCode = 500; s.setHeader('content-type', 'application/json; charset=utf-8'); s.end(JSON.stringify({ hata: 'Sunucu açılamadı.', ayrinti: String(hata?.stack || hata).slice(0, 900) })); };
