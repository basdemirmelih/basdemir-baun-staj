// Sağ alttaki staj asistanı. Hem ana sayfada hem panelde kullanılır.
document.body.insertAdjacentHTML('beforeend', `<button id="ask" aria-label="Staj asistanını aç" aria-expanded="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="M4 5h16v11h-8l-5 4v-4H4ZM8 9h8M8 12h5"/></svg></button><div id="chat" class="g" hidden role="region" aria-label="Staj asistanı"><div><h3>Staj asistanı</h3><small>Kaynağını gösterir, bilmediğini komisyona iletir.</small></div><div id="log" aria-live="polite"></div><div class="sug all" id="sug"></div><form id="cf"><input id="msg" aria-label="Sorun" placeholder="Stajla ilgili sor" autocomplete="off" maxlength="500"><button class="b p">Sor</button></form></div>`);
const $ = i => document.getElementById(i), DR = { otomatik: 'Otomatik yanıt', incelendi: 'Yetkili inceledi', duzeltildi: 'Yetkili düzeltti', yanitlandi: 'Yetkili yanıtladı', bekliyor: 'Komisyondan yanıt bekliyor' };
const yaz = (t, c, alt) => { const d = document.createElement('div'); d.className = c + ' pop'; d.textContent = t; if (alt) { const s = document.createElement('small'); s.textContent = alt; d.append(s); } $('log').append(d); $('log').scrollTop = 1e6; return d; };
async function sor(t) {
  $('sug').classList.remove('all'); yaz(t, 'me'); const b = yaz('Kaynaklara bakılıyor', 'yk');
  try { const r = await (await fetch('/api/sor', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ soru: t }) })).json(); b.remove(); yaz(r.yanit || r.hata, '', r.kaynak ? 'Kaynak: ' + r.kaynak : ''); } catch { b.remove(); yaz('Bağlantı kurulamadı. Yeniden dene.', ''); }
}
let ilk = 1; export async function ac(o = $('chat').hidden) {
  $('chat').hidden = !o; $('ask').setAttribute('aria-expanded', o); if (!o || !ilk) return; ilk = 0; yaz('Merhaba, stajla ilgili sorularını kaynağını göstererek yanıtlarım.', '');
  const r = await fetch('/api/sorularim'); if (r.ok) for (const s of (await r.json()).slice(-6)) { yaz(s.soru, 'me'); yaz(s.yanit || 'Sorun komisyona iletildi.', '', [DR[s.durum], s.kaynak && 'Kaynak: ' + s.kaynak].filter(Boolean).join('. ')); }
}
$('ask').onclick = () => ac(); $('sug').innerHTML = ['Ne zaman başvurmalıyım?', '18 Ocak’ta başlarsam ne zaman biter?', 'Ücret alırsam ne değişir?', 'Sigortamı nereden görürüm?'].map(t => `<button>${t}</button>`).join(''); $('sug').onclick = e => e.target.tagName === 'BUTTON' && sor(e.target.textContent);
$('cf').onsubmit = e => { e.preventDefault(); const t = $('msg').value.trim(); if (t) { $('msg').value = ''; sor(t); } }; addEventListener('keydown', e => { if (e.key === 'Escape') ac(false); });
