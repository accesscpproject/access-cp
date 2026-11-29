# Antigravity için kurulum promptu

Aşağıdaki metnin tamamını kopyalayıp Antigravity'ye yapıştırın. İlk satırdaki klasör yolunu kendi bilgisayarınızdaki yolla değiştirin.

---

Proje klasörü: `[KLASÖR YOLUNU BURAYA YAZIN]`

Bu klasörde ACCESS-CP adlı Erasmus+ projesinin statik web sitesi var. Site başka bir bilgisayarda hazırlandı ve test edildi; bu bilgisayarda yapılacak tek iş onu GitHub'a yükleyip GitHub Pages üzerinden yayına almak. Site kodunda değişiklik yapman gerekmiyor.

## Bilmen gerekenler

- Site bağımlılıksız çalışır: `npm install` gerekmez, yalnızca Node.js 18+ yeterlidir.
- `node scripts/build.mjs` komutu `content/` klasöründeki paylaşımları okuyup yayınlanacak siteyi `dist/` içine üretir. `dist/` depoya girmez (`.gitignore` içinde).
- Paylaşımlar `content/posts/` içindeki JSON dosyalarından ve `content/media/` içindeki görsellerden gelir; sayfa bu dosyalar düzenlenerek güncellenir.
- `.github/workflows/yayinla.yml` her gönderimde (push) siteyi derleyip GitHub Pages'e yayınlar. Bu dosya hazırdır, değiştirme.
- Ayrıntılı açıklama `README.md` içinde. Takıldığın yerde önce onu oku.
- Bu bilgisayarda Git kurulu ama büyük olasılıkla GitHub'a giriş yapılmamış.

## Yapılacaklar

1. **Klasörü doğrula.** `index.html`, `content/`, `scripts/build.mjs` ve `.github/workflows/yayinla.yml` yerinde mi bak. Eksik varsa dur ve bana söyle.
2. **Araçları kontrol et.** `node --version` (18 veya üstü olmalı), `git --version` ve `gh --version` çalıştır. GitHub CLI (`gh`) yoksa kurmak için benden onay iste (`winget install GitHub.cli`). Node.js yoksa aynı şekilde sor.
3. **Derlemeyi dene.** `node scripts/build.mjs` çalıştır. "Site derlendi" yazmalı. "UYARI" satırları normaldir (bazı paylaşım bağlantıları henüz profile gidiyor); "HATA" çıkarsa dur ve çıktıyı bana göster.
4. **GitHub'a giriş.** `gh auth status` ile bak. Giriş yoksa `gh auth login --hostname github.com --git-protocol https --web` çalıştır; tarayıcıdaki onayı ben vereceğim, bitince haber veririm. Sonra `gh auth setup-git` çalıştır.
5. **Git kimliği.** `git config user.name` ve `git config user.email` boşsa hangi ad ve e-postayı kullanacağını bana sor; tahmin etme.
6. **Depoyu hazırla.** Klasör henüz git deposu değilse `git init -b main`, ardından `git add -A` ve `git commit -m "ilk surum"`. Commit'ten önce `git status` çıktısında `dist/` veya `node_modules/` görünmediğini doğrula.
7. **GitHub deposunu oluştur.** Depo adını bana sor (önerin: `access-cp`). Depo **public** olmalı, çünkü ücretsiz hesaplarda GitHub Pages yalnızca public depolarda çalışır. Henüz push etme: `gh repo create <ad> --public --source . --remote origin`
8. **Pages'i aç.** Kaynağı "GitHub Actions" olacak şekilde etkinleştir: `gh api --method POST repos/<kullanıcı>/<ad>/pages -f build_type=workflow`. Bu komut hata verirse dur ve bana şunu yaptır: depoda Settings → Pages → Build and deployment → Source: **GitHub Actions**.
9. **Gönder ve yayını izle.** `git push -u origin main`, ardından `gh run watch` ile "Siteyi derle ve yayınla" akışının bitmesini bekle. Akış Pages daha açılmadan başladığı için hata verdiyse, Pages'i açtıktan sonra `gh workflow run yayinla.yml` ile bir kez daha çalıştır.
10. **Sonucu doğrula.** `gh api repos/<kullanıcı>/<ad>/pages --jq .html_url` ile site adresini al, adresi aç ve sayfada "ACCESS-CP" başlığının ve paylaşım kartlarının göründüğünü kontrol et.

## Instagram ve Facebook otomatik çekme (isteğe bağlı, en sonda)

Sitenin yayına girmesi için bu adım gerekli değil ve şu an kapalı; paylaşımları JSON dosyalarıyla elle ekliyoruz. Ben açıkça istemedikçe bu bölümü uygulama ve sorma. İstersem:

- Ön koşul: Instagram hesabı Profesyonel olmalı ve Facebook Sayfasına bağlı olmalı; kişisel hesapla anahtar alınamaz.
- Anahtarın nasıl alınacağı `README.md` içindeki "İsteğe bağlı: Instagram ve Facebook otomatik çekme" bölümünde yazıyor; bana o adımları sırayla anlat.
- Üç gizli değeri ben kendi terminalimde gireceğim: `gh secret set META_PAGE_TOKEN`, `gh secret set FB_PAGE_ID`, `gh secret set IG_USER_ID`. Bu komutlar değeri gizli olarak sorar.
- Anahtarın değerini benden sohbete yazmamı isteme, bir dosyaya kaydetme, komut satırına açık yazma ve hiçbir çıktıda gösterme.
- Değerler girildikten sonra `.github/workflows/yayinla.yml` içindeki `schedule:` ve `- cron:` satırlarının başındaki `#` işaretlerini kaldır (bu, o dosyada izin verdiğim tek değişiklik), gönder, `gh workflow run yayinla.yml` ile akışı çalıştır ve çekme adımının çıktısını bana özetle.

## Sınırlar

- `index.html`, `css/`, `js/`, `content/`, `scripts/` ve `.github/` içindeki dosyaları değiştirme. Bir şeyin bozuk olduğunu düşünürsen düzeltmeye çalışmadan önce bana göster.
- `git push --force` kullanma; depo ayarlarında, dal korumalarında veya güvenlik ayarlarında benim istemediğim bir değişiklik yapma.
- Bir adım hata verirse başka bir yol denemeden önce dur, hatayı aynen göster ve ne önerdiğini söyle.
- Benim adıma hesap açma, yazılım kurma ve herkese açık bir şey yayınlama adımlarında (2, 4, 7 ve 9. adımlar) önce onayımı al.

## Bitince bana ver

- Sitenin adresi ve deponun adresi.
- Hangi adımların tamamlandığı, hangilerinin beni beklediği.
- Günlük kullanım için kısa not: paylaşım eklemek için görsel `content/media/` içine konur, `content/posts/_sablon.json` kopyalanıp doldurulur; `onizle.cmd` ile sonuç tarayıcıda görülür, `yayinla.cmd` ile yayınlanır.
