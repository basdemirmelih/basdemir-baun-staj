# BAÜN Staj Başvuru ve Takip Sistemi

İleri İnternet Programlama dersi projesi.

## Çalıştırma

1. Node.js LTS kur (22.13 veya üstü): https://nodejs.org
2. Windows'ta `baslat.bat` dosyasına çift tıkla. Diğer sistemlerde `npm install` ve `npm start`.
3. Tarayıcıda http://localhost:3000 açılır.

İlk kurulum internet ister. Sonrasında belge okuma ve asistan internetsiz çalışır (yalnızca yazı tipi Google Fonts'tan gelir).

Örnek veriyi başa almak için sunucuyu kapatıp `npm run sifirla` yaz. 1-2 dakika sürer, girilen her şeyi siler.

## İnternette yayınlama (Vercel)

Repo Vercel'e bağlıdır: `main` dalına gönderilen her değişiklik siteyi yeniden yayınlar. Örnek veriler yayın sırasında o günün tarihine göre kurulur (`vercel.json`).

- Vercel'de kalıcı disk yoktur. Veritabanı ve belgeler Neon'da (Postgres) saklanır: `src/kalici.js`. `DATABASE_URL` yoksa site açılır ama kayıtlar bir süre sonra silinir.
- Her yeni yayın örnek verileri başa alır ve sitede girilen kayıtları siler.
- E-posta göndermek ve üyeliği açmak için Vercel'de `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` değişkenlerini tanımla. Tanımlı değilse yalnızca örnek hesaplarla girilir.

## Örnek hesaplar (şifre: `staj2026`)

| Rol | E-posta |
|---|---|
| Öğrenci, stajı sürüyor | ogrenci@ornek.test |
| Öğrenci, düzeltme bekliyor | ogrenci5@ornek.test |
| Komisyon | komisyon@ornek.test |
| Danışman | danisman@ornek.test, danisman2@ornek.test |

## Sunumda gösterilecek akışlar

Örnek veriler kurulduğu güne göre hazırlanır. Sunumdan bir gün önce `npm run sifirla` çalıştırırsan tarihler güncellenir. Elif'in gireceği bilgiler `ornekler/OKU.txt` dosyasında yazar.

**1. Başvuru.** Elif (`ogrenci@ornek.test`) ile Staj-II başvurusu aç. Ders programına devam zorunlu bir dersi staj gününe koy, sistem engeller. Dersi düzelt, `6 ders programi.pdf` ve `2 imzasiz form.pdf` yükle, sistem imza kutusunu işaretler. `1 temiz form.pdf` yükleyip gönder.

**2. Komisyon.** Başvurular ekranında incelemeye al, onayla, büroya toplu gönder. "Talep ve rapor" listesinde Aslı'nın raporunu ve Cem'in tarih değişikliğini karara bağla.

**3. Staj sonu.** Elif'in Staj-I kaydına `5 staj defteri.pdf` yükle. Defterler ekranında özeti ve boş 12. sayfayı göster, sicil zarfını teslim al, 19 günü kabul et. Elif'in panelinde "Eksik 1 günü tamamla" çıkar.

**4. Açık sayfa ve asistan.** `/bilgi` sayfasında kurallarda ara. Asistana "1 Şubat'ta başlarsam ne zaman biter?" sor.

**5. Üyelik.** "Üye ol" ile yeni bir numara gir. E-posta sunucusu tanımlı değilse doğrulama bağlantısı, site bu bilgisayarda açıkken ekranda gösterilir.

## Uygulanan kurallar

Kurallar hocanın örnek sistemindeki açık bilgi sayfasından, sınav tarihleri BAÜN 2026-2027 akademik takviminden alındı. Komisyon bunları Ayarlar ekranından değiştirir: `public/kurallar.js` ve `src/db.js`.

- Başvuru başlangıçtan en az 10 gün önce; geç kalınırsa veya ayın 10'u geçtiyse gerekçe zorunlu. Yaz başvurusu yalnızca 1 Haziran – 16 Temmuz arasında gönderilebilir.
- Haftada en az 3 gün, devam zorunlu derse ve bütünlemeye denk gelemez. Yalnızca stajı kalan öğrenci yıl boyunca yapabilir.
- Arife ve 28 Ekim tam iş günü. Pazartesi dışında başlangıç gerekçe ister.
- Defter gelmeden sicil fişi alınmaz. Onaylı rapor günleri sayılmaz. Kısmi kabulde eksik gün için yeni başvuru açılır.

## Teknolojiler

| Teknoloji | Hangi ihtiyacı karşılıyor | Çıktısı nerede görülüyor |
|---|---|---|
| Node.js, Express | Sunucu ve REST API | Bütün ekranlar, `sunucu.js` |
| SQLite (`node:sqlite`) | Başvuru, belge sürümü ve işlem kaydı | Arşiv ekranı, `veri/staj.db` |
| HTML, CSS, JavaScript modülleri | Arayüz, çerçeve kullanmadan | `public/` |
| pdf.js | PDF sayfasını okuma ve görüntüye çevirme | Komisyondaki belge önizlemesi |
| Tesseract.js (yapay sinir ağı, Türkçe) | Taranmış belgeyi metne çevirme | Form kontrolü, defter özeti |
| Görüntü işleme (Canvas) | İmza ve kaşe kutusundaki mürekkebi ölçme | Belgede işaretlenen kutular |
| Çıkarımsal özetleme | 20 sayfalık defterden önemli cümleleri seçme | Defterler ekranı, sayfa numarasıyla |
| BM25 ile kaynak arama | Yanıtı kaynağa dayandırma, uydurmama | Staj asistanı |
| pdf-lib | Formu doldurma, onaylı kopyayı mühürleme | "Formu aç", "Onaylı kabul belgesi" |
| ExcelJS | Büro ve danışman listeleri | Toplu gönderim, Excel indirme |
| Vercel, Neon Postgres | İnternette yayın, kalıcı kayıt | Canlı site |
| Nodemailer | E-posta | Ayarlar, giden e-postalar |
| jsQR | Defterdeki vlog karekodunu okuma | Defter kontrolü |

## Bilinen sınırlar

- İmza kontrolü kutuda mürekkep olup olmadığına bakar. İmzanın kime ait olduğunu veya ıslak olduğunu doğrulamaz, son karar komisyonundur.
- El yazısı defterlerde metin okuma zayıftır. Sayfalar yine görüntülenir, özet eksik kalabilir.
- Asistan ve özet büyük dil modeli kullanmaz. API anahtarı olursa `src/asistan.js` ve `src/belge.js` içine eklenebilir.
- `.env` doldurulmadıkça e-postalar gönderilmez, `veri/giden` klasörüne yazılır.
- Kabul formları ve EK-2 Temmuz 2026'da revize edildi. Yeni dosyalara erişilemediği için sistemin ürettiği formlar resmî son sürümle karşılaştırılmalı.
- EK-3'ün resmî sütunları hocadan alınmalı. Excel sütunları Ayarlar'dan değişir.
- 2027 güz yarıyılının başlangıcı açıklanınca Ayarlar'a girilmeli.
- Gerçek öğrenci verisiyle kullanmadan önce HTTPS, e-posta sunucusu ve KVKK metinleri eklenmeli, örnek hesaplar silinmeli.
