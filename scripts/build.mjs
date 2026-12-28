#!/usr/bin/env node
/**
 * ACCESS-CP derleme betiği
 *
 * content/ klasöründeki paylaşım JSON'larını ve görselleri okur,
 * yayınlanmaya hazır siteyi dist/ klasörüne üretir.
 *
 *   node scripts/build.mjs           dist/ klasörünü üretir
 *   node scripts/build.mjs --check   yalnızca doğrular, dosya yazmaz
 *
 * Dış bağımlılığı yoktur; Node.js 18+ yeterlidir.
 */
import { createHash } from "node:crypto";
import { cp, mkdir, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CONTENT_DIR = path.resolve(process.env.CONTENT_DIR || path.join(ROOT, "content"));
const POSTS_DIR = path.join(CONTENT_DIR, "posts");
const MEDIA_DIR = path.join(CONTENT_DIR, "media");
const DIST_DIR = path.resolve(process.env.DIST_DIR || path.join(ROOT, "dist"));

/** Siteye olduğu gibi kopyalanan kaynak dosya ve klasörler. */
const STATIC_ENTRIES = ["index.html", "css", "js", "assets"];
const PLATFORMS = ["instagram", "facebook", "x", "linkedin"];
const IMAGE_EXTENSIONS = [".png", ".jpg", ".jpeg", ".webp", ".gif", ".avif"];
const VIDEO_EXTENSIONS = [".mp4", ".webm"];
const TITLE_MAX = 90;

const checkOnly = process.argv.includes("--check");

async function exists(p) {
  try {
    await stat(p);
    return true;
  } catch {
    return false;
  }
}

/** "metin" veya { tr, en } biçimini her zaman { tr, en } nesnesine çevirir. */
function bilingual(value) {
  if (typeof value === "string") {
    const text = value.trim();
    return text ? { tr: text, en: text } : null;
  }
  if (value && typeof value === "object") {
    const tr = typeof value.tr === "string" ? value.tr.trim() : "";
    const en = typeof value.en === "string" ? value.en.trim() : "";
    if (!tr && !en) return null;
    return { tr: tr || en, en: en || tr };
  }
  return null;
}

function firstLine(text) {
  const line = text.split(/\r?\n/).find((l) => l.trim()) || "";
  const clean = line.trim();
  return clean.length > TITLE_MAX ? `${clean.slice(0, TITLE_MAX - 1).trimEnd()}…` : clean;
}

function extractTags(text) {
  const found = text.match(/#[\p{L}\p{N}_]+/gu) || [];
  return [...new Set(found)];
}

function formatDate(date, locale) {
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Europe/Istanbul"
  }).format(date);
}

function normalizeUrl(url) {
  return url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/+$/, "").toLowerCase();
}

async function loadSite(errors) {
  const file = path.join(CONTENT_DIR, "site.json");
  try {
    const site = JSON.parse(await readFile(file, "utf8"));
    if (!site.profiles || typeof site.profiles !== "object") {
      errors.push(`site.json: "profiles" alanı eksik.`);
      return { profiles: {} };
    }
    return site;
  } catch (err) {
    errors.push(`site.json okunamadı: ${err.message}`);
    return { profiles: {} };
  }
}

async function loadPosts(site, errors, warnings) {
  if (!(await exists(POSTS_DIR))) {
    errors.push(`Paylaşım klasörü bulunamadı: ${POSTS_DIR}`);
    return [];
  }

  const files = (await readdir(POSTS_DIR))
    .filter((f) => f.toLowerCase().endsWith(".json") && !f.startsWith("_"))
    .sort();

  const posts = [];

  for (const file of files) {
    const fail = (message) => errors.push(`${file}: ${message}`);
    const warn = (message) => warnings.push(`${file}: ${message}`);

    let raw;
    try {
      raw = JSON.parse(await readFile(path.join(POSTS_DIR, file), "utf8"));
    } catch (err) {
      fail(`geçerli bir JSON değil (${err.message}).`);
      continue;
    }

    if (raw.draft === true) continue;

    const before = errors.length;

    const platform = String(raw.platform || "").toLowerCase();
    if (!PLATFORMS.includes(platform)) {
      fail(`"platform" şunlardan biri olmalı: ${PLATFORMS.join(", ")}.`);
    }

    const date = new Date(raw.date);
    if (!raw.date || Number.isNaN(date.getTime())) {
      fail(`"date" geçerli bir tarih olmalı (örnek: 2026-01-15).`);
    }

    let url = "";
    try {
      const parsed = new URL(String(raw.url || ""));
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") throw new Error();
      url = parsed.href;
    } catch {
      fail(`"url" https:// ile başlayan geçerli bir bağlantı olmalı.`);
    }

    // "image": tek görsel; "images": birden çok görsel (sitede kaydırmalı galeri olur).
    const imageList = [];
    if (raw.image) imageList.push(String(raw.image));
    if (raw.images !== undefined) {
      if (!Array.isArray(raw.images)) {
        fail(`"images" bir liste olmalı (örnek: ["gorsel-1.jpg", "gorsel-2.jpg"]).`);
      } else {
        for (const item of raw.images) {
          const name = String(item);
          if (!imageList.includes(name)) imageList.push(name);
        }
      }
    }
    for (const name of imageList) {
      const ext = path.extname(name).toLowerCase();
      if (name !== path.basename(name)) {
        fail(`"${name}" yalnızca dosya adı olmalı; dosyayı content/media klasörüne koyun.`);
      } else if (!IMAGE_EXTENSIONS.includes(ext)) {
        fail(`"${name}" uzantısı desteklenmiyor (${IMAGE_EXTENSIONS.join(" ")}).`);
      } else if (!(await exists(path.join(MEDIA_DIR, name)))) {
        fail(`görsel bulunamadı: content/media/${name}`);
      }
    }
    const image = imageList[0] || "";

    let videoFile = "";
    if (typeof raw.video === "string" && raw.video.trim()) {
      videoFile = raw.video.trim();
      const ext = path.extname(videoFile).toLowerCase();
      if (videoFile !== path.basename(videoFile)) {
        fail(`"video" yalnızca dosya adı olmalı; dosyayı content/media klasörüne koyun.`);
      } else if (!VIDEO_EXTENSIONS.includes(ext)) {
        fail(`"video" uzantısı desteklenmiyor (${VIDEO_EXTENSIONS.join(" ")}).`);
      } else if (!(await exists(path.join(MEDIA_DIR, videoFile)))) {
        fail(`video bulunamadı: content/media/${videoFile}`);
      } else if (!image) {
        fail(`video için kapak görseli gerekli: "image" alanına bir görsel yazın.`);
      }
    } else if (raw.video !== undefined && raw.video !== true && raw.video !== false) {
      fail(`"video" bir dosya adı ("video.mp4") ya da true olmalı.`);
    }

    const caption = bilingual(raw.caption);
    if (!caption && !image) {
      fail(`en az bir "caption" (metin) veya "image" (görsel) gerekli.`);
    }

    if (errors.length > before) continue;

    const profile = site.profiles[platform] || {};
    const platformName = profile.name || platform;
    const title =
      bilingual(raw.title) ||
      (caption
        ? { tr: firstLine(caption.tr), en: firstLine(caption.en) }
        : { tr: `${platformName} paylaşımı`, en: `${platformName} post` });

    const tags =
      Array.isArray(raw.tags) && raw.tags.length
        ? raw.tags.map(String)
        : extractTags(caption ? `${caption.tr}\n${caption.en}` : "");

    if (profile.url && normalizeUrl(url) === normalizeUrl(profile.url)) {
      warn(`"url" gönderiye değil profile gidiyor; gönderinin kendi bağlantısını yazın.`);
    }

    posts.push({
      id: path.basename(file, path.extname(file)),
      platform,
      author: raw.author || profile.handle || "ACCESS-CP",
      date: String(raw.date),
      publishedAt: raw.publishedAt ? String(raw.publishedAt) : String(raw.date),
      dateFormatted: { tr: formatDate(date, "tr-TR"), en: formatDate(date, "en-US") },
      title,
      caption: caption || { tr: "", en: "" },
      media: image ? `media/${image}` : "",
      gallery: imageList.map((name) => `media/${name}`),
      // "video": "dosya.mp4" → sitede oynatılır (kapak: "image").
      // "video": true → kapak görseli gösterilir, tıklanınca video kendi sitesinde açılır.
      isVideo: raw.video === true || Boolean(videoFile),
      videoSrc: videoFile ? `media/${videoFile}` : "",
      directUrl: url,
      tags
    });
  }

  posts.sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt) || a.id.localeCompare(b.id));
  return posts;
}

function renderDataFile(site, posts) {
  return [
    "/* BU DOSYA OTOMATİK ÜRETİLİR — elle düzenlemeyin.",
    "   Kaynak: content/site.json ve content/posts/*.json  (scripts/build.mjs) */",
    `const SOCIAL_PROFILES = ${JSON.stringify(site.profiles, null, 2)};`,
    "",
    `const POSTS_DATA = ${JSON.stringify(posts, null, 2)};`,
    ""
  ].join("\n");
}

async function writeDist(site, posts) {
  await rm(DIST_DIR, { recursive: true, force: true });
  await mkdir(DIST_DIR, { recursive: true });

  for (const entry of STATIC_ENTRIES) {
    const from = path.join(ROOT, entry);
    if (await exists(from)) {
      await cp(from, path.join(DIST_DIR, entry), { recursive: true });
    }
  }

  // Yalnızca bir paylaşımın kullandığı görseller yayınlanır.
  const used = [...new Set(posts.flatMap((p) => [...p.gallery, p.videoSrc]).filter(Boolean))];
  if (used.length) await mkdir(path.join(DIST_DIR, "media"), { recursive: true });
  for (const media of used) {
    await cp(path.join(MEDIA_DIR, path.basename(media)), path.join(DIST_DIR, media));
  }

  await mkdir(path.join(DIST_DIR, "js"), { recursive: true });
  await writeFile(path.join(DIST_DIR, "js", "posts-data.js"), renderDataFile(site, posts), "utf8");

  await writeSharePages(site, posts);

  await stampAssetVersions();
}

function escapeAttr(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
}

function summarize(text, max = 200) {
  const clean = String(text || "")
    .replace(/#[\p{L}\p{N}_-]+/gu, "")
    .replace(/\s+/g, " ")
    .trim();
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean;
}

/**
 * Her paylaşım için dist/p/<id>/index.html üretir. Bu sayfa, sosyal medyada
 * paylaşıldığında önizlemede o paylaşımın görselini ve başlığını gösterir;
 * açan kişiyi sitede o paylaşıma götürür.
 */
async function writeSharePages(site, posts) {
  const base = typeof site.siteUrl === "string" && /^https?:\/\//.test(site.siteUrl)
    ? site.siteUrl.replace(/\/*$/, "/")
    : "";

  for (const post of posts) {
    const dir = path.join(DIST_DIR, "p", post.id);
    await mkdir(dir, { recursive: true });

    const target = `../../#post-${encodeURIComponent(post.id)}`;
    const pageUrl = base ? `${base}p/${encodeURIComponent(post.id)}/` : "";
    const cover = post.gallery[0] || "assets/images/access-cp-logo-card.png";
    const image = base ? `${base}${cover}` : `../../${cover}`;
    const title = `${post.title.tr} | ACCESS-CP`;
    const description = summarize(post.caption.tr) || "ACCESS-CP – Erasmus+ KA210-SCH";

    const html = `<!DOCTYPE html>
<html lang="tr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeAttr(title)}</title>
  <meta name="description" content="${escapeAttr(description)}" />
  <meta property="og:type" content="article" />
  <meta property="og:site_name" content="ACCESS-CP" />
  <meta property="og:title" content="${escapeAttr(post.title.tr)}" />
  <meta property="og:description" content="${escapeAttr(description)}" />
  <meta property="og:image" content="${escapeAttr(image)}" />
  ${pageUrl ? `<meta property="og:url" content="${escapeAttr(pageUrl)}" />\n  <link rel="canonical" href="${escapeAttr(pageUrl)}" />` : ""}
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeAttr(post.title.tr)}" />
  <meta name="twitter:description" content="${escapeAttr(description)}" />
  <meta name="twitter:image" content="${escapeAttr(image)}" />
  <meta http-equiv="refresh" content="0; url=${escapeAttr(target)}" />
  <link rel="icon" type="image/png" href="../../assets/images/logo.png" />
</head>
<body style="font-family: system-ui, sans-serif; text-align: center; padding: 48px 20px;">
  <p>Paylaşıma yönlendiriliyorsunuz… <a href="${escapeAttr(target)}">Açılmazsa buraya tıklayın.</a></p>
  <script>location.replace(${JSON.stringify(target)});</script>
</body>
</html>
`;
    await writeFile(path.join(dir, "index.html"), html, "utf8");
  }
}

/**
 * index.html içindeki stil ve betik bağlantılarına dosya içeriğinden türetilen
 * bir sürüm eki ekler (style.css?v=ab12cd34). Dosya değiştiğinde adres de
 * değişir; ziyaretçinin tarayıcısı eski kopyayı göstermeye devam etmez.
 */
async function stampAssetVersions() {
  const indexPath = path.join(DIST_DIR, "index.html");
  if (!(await exists(indexPath))) return;

  let html = await readFile(indexPath, "utf8");
  for (const asset of ["css/style.css", "js/posts-data.js", "js/main.js"]) {
    const file = path.join(DIST_DIR, asset);
    if (!(await exists(file))) continue;
    const version = createHash("sha1").update(await readFile(file)).digest("hex").slice(0, 8);
    html = html.split(`"${asset}"`).join(`"${asset}?v=${version}"`);
  }
  await writeFile(indexPath, html, "utf8");
}

async function main() {
  const errors = [];
  const warnings = [];

  const site = await loadSite(errors);
  const posts = await loadPosts(site, errors, warnings);

  for (const w of warnings) console.warn(`UYARI  ${w}`);

  if (errors.length) {
    for (const e of errors) console.error(`HATA   ${e}`);
    console.error(`\nDerleme durduruldu: ${errors.length} hata. Site değiştirilmedi.`);
    process.exit(1);
  }

  const byPlatform = PLATFORMS.map((p) => `${p}: ${posts.filter((x) => x.platform === p).length}`).join(", ");

  if (checkOnly) {
    console.log(`Doğrulama başarılı: ${posts.length} paylaşım (${byPlatform}).`);
    return;
  }

  await writeDist(site, posts);
  console.log(`Site derlendi: ${posts.length} paylaşım (${byPlatform}).`);
  console.log(`Çıktı: ${DIST_DIR}`);
}

main().catch((err) => {
  console.error(`Beklenmeyen hata: ${err.stack || err.message}`);
  process.exit(1);
});
