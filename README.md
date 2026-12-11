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
- Sayfayı güncellemek için bu dosyaları düzenlemek, eklemek veya silmek yeterlidir. Dört platform (Instagram, Facebook, X, LinkedIn) aynı şekilde eklenir.
- `scripts/build.mjs` bu klasörü doğrular ve yayınlanacak siteyi `dist/` içine üretir.
- Depoya her gönderimde (push) GitHub Actions siteyi kendiliğinden derleyip yayınlar.

Instagram ve Facebook paylaşımlarının kendiliğinden çekilmesi isteğe bağlıdır ve kapalı gelir; bkz. en alttaki "İsteğe bağlı" bölümü.

---

## Sayfayı güncelleme

**Yeni paylaşım eklemek**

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

3. `onizle.cmd` dosyasına çift tıklayıp sonucu tarayıcıda görün. Pencere açık kaldıkça, dosyalarda yaptığınız her değişiklik tarayıcıda sayfayı yenileyince (F5) görünür. Bir dosyada hata varsa sayfa hangi dosyada ne olduğunu gösterir.
4. Beğendiyseniz `yayinla.cmd` dosyasına çift tıklayın.

**Var olan paylaşımı düzeltmek:** ilgili JSON dosyasını açıp metni, bağlantıyı veya görsel adını değiştirin; sonra yine `onizle.cmd` ve `yayinla.cmd`.

**Paylaşımı kaldırmak:** JSON dosyasını silin ya da içine `"draft": true` yazın.

**Hesap bağlantılarını değiştirmek:** `content/site.json` dosyasını düzenleyin.

**Paylaşım bağlantıları:** Her kartta bir "Paylaş" düğmesi vardır; yalnızca o paylaşımın adresini (`<site>/p/<dosya-adı>/`) paylaşır. Bu adres sosyal medyada o paylaşımın görseli ve başlığıyla önizlenir, açan kişiyi sitede doğrudan o karta götürür. Önizlemelerin doğru çalışması için `content/site.json` içindeki `siteUrl` sitenin gerçek adresi olmalıdır.

**Bilgisayar olmadan (GitHub sitesi üzerinden):** depoda `content/media/` içine görseli yükleyin (Add file → Upload files), `content/posts/` içinde yeni dosya oluşturun veya var olanı kalem simgesiyle düzenleyin ve "Commit changes" deyin. Site birkaç dakika içinde kendiliğinden güncellenir.

| Alan | Zorunlu | Açıklama |
|---|---|---|
| `platform` | Evet | `instagram`, `facebook`, `x` veya `linkedin` |
| `date` | Evet | `2026-01-15` biçiminde tarih |
| `url` | Evet | Gönderinin kendi bağlantısı (profil değil) |
| `caption` | Görsel yoksa | Tek metin veya `{ "tr": "...", "en": "..." }` |
| `image` | Metin yoksa | `content/media/` içindeki dosyanın adı |
| `images` | Hayır | Birden çok görsel: `["a.jpg", "b.jpg"]`. Sitede oklu/noktalı kaydırmalı galeri (karusel) olarak gösterilir; ilki kapak olur |
| `title` | Hayır | Yazılmazsa metnin ilk satırı kullanılır |
| `tags` | Hayır | Yazılmazsa metindeki `#etiketler` kullanılır |
| `draft` | Hayır | `true` ise paylaşım sitede gösterilmez |

Adı `_` ile başlayan dosyalar yok sayılır. Hatalı bir dosya varsa derleme durur, hangi dosyada ne olduğunu söyler ve yayındaki site değişmez.

---

## Komutlar

| Komut | Ne yapar |
|---|---|
| `onizle.cmd` (çift tık) | Derler, tarayıcıda açar, her yenilemede (F5) yeniden derler; hiçbir şey yayınlamaz |
| `yayinla.cmd` (çift tık) | Doğrular, kaydeder, GitHub'a gönderir |
| `npm run check` | Yalnızca içeriği doğrular |
| `npm run build` | Siteyi `dist/` içine derler |
| `npm run fetch` | Instagram/Facebook'u şimdi kontrol eder (anahtar gerekir) |

Kök klasördeki `index.html` kaynak dosyadır; paylaşım verisi derleme sırasında eklendiği için tek başına açıldığında akış boş görünür. Önizleme için her zaman `onizle.cmd` kullanın.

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

### 2. İsteğe bağlı: Instagram ve Facebook otomatik çekme

Bu bölüm kapalı gelir; site JSON dosyalarıyla eksiksiz çalışır. Yalnızca paylaşımların kendiliğinden gelmesini isterseniz uygulayın.

Ön koşul: Instagram hesabı **Profesyonel** (İşletme veya İçerik Üretici) olmalı ve Facebook Sayfasına **bağlı** olmalı. Kişisel Instagram hesaplarında Meta anahtarı alınamaz.

1. [developers.facebook.com](https://developers.facebook.com) üzerinde bir uygulama oluşturun.
2. Graph API Explorer'da şu izinlerle bir kullanıcı anahtarı üretin: `pages_show_list`, `pages_read_engagement`, `pages_read_user_content`, `instagram_basic`.
3. Bu anahtarı uzun ömürlü kullanıcı anahtarına çevirin (`oauth/access_token?grant_type=fb_exchange_token`).
4. Uzun ömürlü anahtarla `me/accounts` çağrısı yapın. Yanıttaki sayfa `id` değeri **FB_PAGE_ID**, `access_token` değeri **META_PAGE_TOKEN** olur. Uzun ömürlü kullanıcı anahtarından türetilen sayfa anahtarının süresi dolmaz.
5. `{FB_PAGE_ID}?fields=instagram_business_account` çağrısındaki `id` değeri **IG_USER_ID** olur.
6. Depoda **Settings → Secrets and variables → Actions** altına üç gizli değeri ekleyin: `META_PAGE_TOKEN`, `FB_PAGE_ID`, `IG_USER_ID`.
7. `.github/workflows/yayinla.yml` dosyasında `schedule:` ve `- cron:` satırlarının başındaki `#` işaretlerini kaldırın. Böylece akış 3 saatte bir yeni paylaşımları kontrol eder.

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
  preview.mjs          Yerel önizleme sunucusu (onizle.cmd bunu çalıştırır)
  fetch-social.mjs     Instagram + Facebook → content/ (isteğe bağlı)
  publish.mjs          Doğrula + kaydet + gönder
.github/workflows/
  yayinla.yml          Derleme ve yayın (isteğe bağlı zamanlanmış çekme)
onizle.cmd             Derleyip tarayıcıda açan çift tıklanabilir kısayol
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
