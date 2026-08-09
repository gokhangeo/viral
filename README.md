# VİRAL

VİRAL; Türkiye odaklı güncel sosyal medya videolarını, önemli haberleri ve yükselen konu başlıklarını tek hızlı ekranda toplayan bir video keşif uygulamasıdır. Uygulama demo içerik veya uydurma istatistik üretmez.

## Çalıştırma

Gereksinim: Node.js 22.13 veya daha yeni bir sürüm.

```bash
npm install
npm run dev
```

Üretim derlemesi:

```bash
npm run build
npm start
```

## Yapı

- `app/page.tsx`: Ana video akışı, filtreler, arama, modal oynatıcı, dikey akış ve yerel kullanıcı listeleri.
- `app/globals.css`: Responsive, mobile-first koyu arayüz.
- `app/api/feed/route.ts`: Public kaynakları paralel okuyan, normalize eden ve tek API yanıtına dönüştüren edge servisi.
- `public/manifest.json`: PWA tanımı.
- `public/service-worker.js`: Statik dosyalar için network-first cache; canlı API verileri özellikle cache dışındadır.
- `worker/index.ts`: Cloudflare uyumlu Vinext worker giriş noktası.

## Public veri kaynakları

İlk MVP, API anahtarı istemeden YouTube'un public Atom/RSS kanal akışlarını kullanır:

- NTV YouTube RSS
- TRT Haber YouTube RSS
- CNN TÜRK YouTube RSS
- Türkiye gündemi için Google Haberler RSS

YouTube RSS içindeki gerçek `views` alanı varsa gösterilir. Beğeni, yorum ve paylaşım RSS'te bulunmadığından `null` tutulur ve arayüzde “Mevcut değil” yazılır. Viral skor yalnızca gerçek izlenme, yayın zamanı ve saatlik hızdan hesaplanır. Bu alanlar yoksa skor da gösterilmez.

## Platform sınırlamaları

X ve TikTok, anahtarsız ve izinli bir genel “viral video” API'si sunmadığı için uygulama bu platformları agresif biçimde scrape etmez. Servis durumu paneli bunu açıkça “Kısıtlı” olarak gösterir. İleride güvenilir bir public keşif kaynağı veya yetkili API bağlandığında ortak video modeline eklenebilir. Platform video dosyaları hiçbir zaman indirilmez veya yeniden barındırılmaz.

## Cache

Feed route'u worker belleğinde 10 dakika cache tutar ve CDN için `s-maxage=600`, `stale-while-revalidate=300` başlıkları döndürür. Tarayıcı servis çalışanı `/api/*` isteklerini cache'lemez; böylece güncel sosyal medya verisi uzun süre saklanmaz. Otomatik yenileme 10 dakikadır ve kullanıcı “Şimdi Yenile” ile kontrollü yeni istek başlatabilir.

## Video embed sistemi

Kartlar yalnızca thumbnail ve metadata yükler. Sayfa açılışında iframe oluşturulmaz. Kullanıcı “İzle” dediğinde tek bir YouTube Privacy-Enhanced Mode iframe'i modal içine eklenir. Modal kapanınca React bileşeni DOM'dan tamamen kaldırılır. Başka videoya geçildiğinde eski iframe de yok edilir. Embed mümkün değilse kırık iframe yerine orijinal platform bağlantısı gösterilir.

## Yeni kaynak ekleme

1. `app/api/feed/route.ts` içinde kaynağın adapter fonksiyonunu oluşturun.
2. Sonucu ortak `VideoItem` veya `NewsItem` biçimine dönüştürün.
3. Eksik metrikleri `null` bırakın; tahmin etmeyin.
4. İstekleri `Promise.allSettled` akışına ekleyin.
5. Yalnızca izinli domainlere sabit URL üzerinden istek atın; kullanıcı tarafından verilen URL'yi proxy etmeyin.
6. `statuses` listesine kaynak sağlığı ve gerçek içerik sayısını ekleyin.

## Güvenlik

Backend açık proxy değildir; yalnızca kodda tanımlı HTTPS RSS adreslerine erişir. Dış HTML arayüze aktarılmaz, haber özetleri HTML etiketlerinden temizlenir. Embed URL'leri kullanıcı girdisinden değil doğrulanmış YouTube video kimliğinden üretilir. Dış bağlantılar `rel="noreferrer"` ile açılır.

## Production deployment

Proje Cloudflare Worker uyumlu ESM çıktı üretir. `.openai/hosting.json` Sites yayınlama tanımını içerir. `npm run build` sonrasında Sites üzerinden yayımlanabilir. Production'da edge/CDN cache başlıkları kaynaklara gereksiz istek atılmasını önler.

## Davranışlar

- Çoklu platform seçimi, kategori, zaman ve sıralama filtreleri
- Arama ve gündem radarı üzerinden akış filtreleme
- LocalStorage tabanlı favoriler, daha sonra izle, izleme geçmişi ve ilgi alanları
- Lazy image loading ve IntersectionObserver ile kademeli kart oluşturma
- Klavye ile ESC/önceki/sonraki oynatıcı kontrolü
- Responsive masaüstü, tablet ve mobil alt navigasyon
- Dikey, scroll-snap video keşif modu
