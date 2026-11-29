# ACCESS-CP Web Sitesi

> **Motto:** CONNECT • INCLUDE • EMPOWER
> **Program:** Erasmus+ KA210-SCH · **Ortaklar:** Türkiye, Yunanistan, Portekiz

Serebral palsili öğrencilerin sınıf içi dijital katılımını hedefleyen ACCESS-CP projesinin statik tanıtım sitesi. Proje bilgilerinin yanında Instagram, Facebook, X ve LinkedIn paylaşımlarını tek bir kronolojik akışta gösterir.

---

## Nasıl çalışır

```text
content/posts/*.json  ─┐
content/media/*       ─┼─►  scripts/build.mjs  ─►  dist/  ─►  GitHub Pages
content/site.json     ─┘
```

- Her paylaşım `content/posts/` içinde **bir JSON dosyasıdır**; görseli `content/media/` içindedir.
- `scripts/build.mjs` bu klasörü doğrular ve yayınlanacak siteyi `dist/` içine üretir.
- Depoya her gönderimde (push) GitHub Actions siteyi kendiliğinden derleyip yayınlar.
- Aynı iş akışı 3 saatte bir Instagram ve Facebook'u kontrol eder; yeni paylaşım varsa JSON'unu ve görselini kendisi ekler.

| Platform | Siteye nasıl gelir |
|---|---|
| Instagram | Otomatik (Meta anahtarı tanımlandıktan sonra) |
| Facebook | Otomatik (Meta anahtarı tanımlandıktan sonra) |
| LinkedIn | Elle: klasöre bir JSON bırakılır |
| X | Elle: klasöre bir JSON bırakılır |

LinkedIn, şirket sayfası paylaşımlarını okumak için başvuru ve inceleme gerektiren bir API kullanır; X'te okuma ücretlidir. Bu yüzden ikisi elle eklenir.

---

## Elle paylaşım ekleme (LinkedIn, X veya herhangi biri)

1. Görseli `content/media/` klasörüne koyun.
2. `content/posts/_sablon.json` dosyasını kopyalayın, adını `2026-01-15-linkedin-kisa-ad.json` gibi verin ve doldurun:

```json
{
  "platform": "linkedin",
  "date": "2026-01-15",
  "url": "https://www.linkedin.com/posts/...",
  "image": "toplanti.jpg",
  "caption": {
    "tr": "Türkçe metin #Etiket",
    "en": "English text #Tag"
  }
}
```

3. `yayinla.cmd` dosyasına çift tıklayın.

| Alan | Zorunlu | Açıklama |
|---|---|---|
| `platform` | Evet | `instagram`, `facebook`, `x` veya `linkedin` |
| `date` | Evet | `2026-01-15` biçiminde tarih |
| `url` | Evet | Gönderinin kendi bağlantısı (profil değil) |
| `caption` | Görsel yoksa | Tek metin veya `{ "tr": "...", "en": "..." }` |
| `image` | Metin yoksa | `content/media/` içindeki dosyanın adı |
| `title` | Hayır | Yazılmazsa metnin ilk satırı kullanılır |
| `tags` | Hayır | Yazılmazsa metindeki `#etiketler` kullanılır |
| `draft` | Hayır | `true` ise paylaşım sitede gösterilmez |

Adı `_` ile başlayan dosyalar yok sayılır. Hatalı bir dosya varsa derleme durur, hangi dosyada ne olduğunu söyler ve yayındaki site değişmez.

---

## Komutlar

| Komut | Ne yapar |
|---|---|
| `yayinla.cmd` (çift tık) | Doğrular, kaydeder, GitHub'a gönderir |
| `npm run check` | Yalnızca içeriği doğrular |
| `npm run build` | Siteyi `dist/` içine derler |
| `npm run fetch` | Instagram/Facebook'u şimdi kontrol eder (anahtar gerekir) |

Yerelde önizleme için `npm run build` sonrası `dist/index.html` dosyasını açın. Kök klasördeki `index.html` kaynak dosyadır; paylaşım verisi derleme sırasında eklendiği için tek başına açıldığında akış boş görünür.

Gereken tek araç Node.js 18 veya üstüdür; kurulacak paket yoktur.

---

## İlk kurulum (bir kez)

### 1. GitHub deposu ve Pages

1. GitHub'da boş bir depo oluşturun.
2. Bu klasörde:

```powershell
git init -b main
git add -A
git commit -m "ilk surum"
git remote add origin https://github.com/KULLANICI/DEPO.git
git push -u origin main
```

3. Depoda **Settings → Pages → Build and deployment → Source: GitHub Actions** seçin.
4. **Actions** sekmesinden "Siteyi derle ve yayınla" akışını bir kez elle çalıştırın. Site adresi akışın özetinde görünür.

### 2. Instagram ve Facebook otomatik çekme

Ön koşul: Instagram hesabı **Profesyonel** (İşletme veya İçerik Üretici) olmalı ve Facebook Sayfasına **bağlı** olmalı.

1. [developers.facebook.com](https://developers.facebook.com) üzerinde bir uygulama oluşturun.
2. Graph API Explorer'da şu izinlerle bir kullanıcı anahtarı üretin: `pages_show_list`, `pages_read_engagement`, `pages_read_user_content`, `instagram_basic`.
3. Bu anahtarı uzun ömürlü kullanıcı anahtarına çevirin (`oauth/access_token?grant_type=fb_exchange_token`).
4. Uzun ömürlü anahtarla `me/accounts` çağrısı yapın. Yanıttaki sayfa `id` değeri **FB_PAGE_ID**, `access_token` değeri **META_PAGE_TOKEN** olur. Uzun ömürlü kullanıcı anahtarından türetilen sayfa anahtarının süresi dolmaz.
5. `{FB_PAGE_ID}?fields=instagram_business_account` çağrısındaki `id` değeri **IG_USER_ID** olur.
6. Depoda **Settings → Secrets and variables → Actions** altına üç gizli değeri ekleyin: `META_PAGE_TOKEN`, `FB_PAGE_ID`, `IG_USER_ID`.

Anahtarı hiçbir dosyaya yazmayın; yalnızca GitHub gizli değeri olarak saklayın. İzin adları ve adımlar Meta tarafında değişebildiği için [resmî belgeyi](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-facebook-login/get-started) esas alın.

Bilinmesi gerekenler:

- Otomatik eklenen paylaşımın metni tek dildedir. Çeviri eklemek için oluşan JSON'da `caption` alanını `{ "tr": "...", "en": "..." }` biçimine çevirin. Betik var olan dosyalara dokunmaz, düzeltmeniz korunur.
- Bir paylaşımı sitede istemiyorsanız dosyasını silmeyin (bir sonraki kontrolde yeniden eklenir); `"draft": true` yazın.
- Elle eklenmiş bir paylaşımın `url` alanı gönderinin gerçek bağlantısıysa otomatik çekme onu tekrar eklemez.
- Her kontrolde hesap başına son 25 paylaşıma bakılır.
- GitHub, 60 gün boyunca hiç hareket olmayan depolarda zamanlanmış akışları durdurur; böyle bir durumda Actions sekmesinden yeniden etkinleştirin.

---

## Dosya yapısı

```text
content/
  site.json            Sosyal medya hesap bağlantıları
  posts/               Her paylaşım için bir JSON (+ _sablon.json)
  media/               Paylaşım görselleri
index.html             Sayfa
css/style.css          Stil
js/main.js             Akış, filtre, arama, dil ve erişilebilirlik ayarları
assets/images/         Logo ve sabit görseller
scripts/
  build.mjs            content/ → dist/
  fetch-social.mjs     Instagram + Facebook → content/
  publish.mjs          Doğrula + kaydet + gönder
.github/workflows/
  yayinla.yml          Zamanlanmış çekme, derleme ve yayın
yayinla.cmd            publish.mjs için çift tıklanabilir kısayol
dist/                  Derleme çıktısı (depoya girmez)
```

---

## Erişilebilirlik

- Yüksek karşıtlık modu ve üç kademeli yazı boyutu (tercih tarayıcıda saklanır)
- Türkçe / İngilizce dil geçişi (ekran okuyucu etiketleri dahil)
- Tüm metinlerde en az 4.5:1 karşıtlık, görünür klavye odağı, en az 44 px dokunma hedefleri
- Görsel büyütme penceresi klavyeyle açılıp kapanır
- Hareket azaltma tercihine (`prefers-reduced-motion`) uyum
- Yazı tipi: az gören okurlar için tasarlanmış Atkinson Hyperlegible Next. Dosyaları `assets/fonts/` içindedir (SIL OFL 1.1; lisans metni `OFL.txt`)
- Dış kütüphane veya CDN bağımlılığı yok
