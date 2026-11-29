#!/usr/bin/env node
/**
 * ACCESS-CP — Instagram ve Facebook paylaşımlarını otomatik çeker.
 *
 * Meta Graph API'den hesabın son paylaşımlarını okur; daha önce alınmamış
 * her paylaşım için content/posts/ içine bir JSON, content/media/ içine
 * görselini yazar. Var olan dosyalara asla dokunmaz; sonradan elle yapılan
 * düzeltmeler (çeviri, başlık) korunur.
 *
 * Gerekli ortam değişkenleri:
 *   META_PAGE_TOKEN   Facebook Sayfası erişim anahtarı (süresiz olan)
 *   FB_PAGE_ID        Facebook Sayfa kimliği            (isteğe bağlı)
 *   IG_USER_ID        Sayfaya bağlı Instagram hesap kimliği (isteğe bağlı)
 *
 * İsteğe bağlı:
 *   SOCIAL_FETCH_LIMIT   Hesap başına bakılacak son paylaşım sayısı (varsayılan 25)
 *   SOCIAL_FETCH_SINCE   Bu tarihten eski paylaşımları alma (örnek: 2026-01-01)
 *
 * LinkedIn ve X bu betikle çekilmez; onlar için JSON dosyası elle eklenir.
 */
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CONTENT_DIR = path.resolve(process.env.CONTENT_DIR || path.join(ROOT, "content"));
const POSTS_DIR = path.join(CONTENT_DIR, "posts");
const MEDIA_DIR = path.join(CONTENT_DIR, "media");

const TOKEN = (process.env.META_PAGE_TOKEN || "").trim();
const FB_PAGE_ID = (process.env.FB_PAGE_ID || "").trim();
const IG_USER_ID = (process.env.IG_USER_ID || "").trim();
const GRAPH_BASE = (process.env.GRAPH_BASE || "https://graph.facebook.com").replace(/\/+$/, "");
const LIMIT = Math.max(1, Math.min(100, Number(process.env.SOCIAL_FETCH_LIMIT) || 25));
const SINCE = process.env.SOCIAL_FETCH_SINCE ? new Date(process.env.SOCIAL_FETCH_SINCE) : null;

const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
const IMAGE_TYPES = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif"
};

const inActions = process.env.GITHUB_ACTIONS === "true";
const redact = (text) => (TOKEN ? String(text).split(TOKEN).join("***") : String(text));

function warn(message) {
  console.warn(inActions ? `::warning::${redact(message)}` : `UYARI  ${redact(message)}`);
}

async function graph(resource, params) {
  const url = new URL(`${GRAPH_BASE}/${resource}`);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  url.searchParams.set("access_token", TOKEN);

  const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  const body = await response.json().catch(() => ({}));
  if (!response.ok || body.error) {
    const detail = body.error?.message || `HTTP ${response.status}`;
    throw new Error(redact(detail));
  }
  return Array.isArray(body.data) ? body.data : [];
}

async function fetchInstagram() {
  const items = await graph(`${IG_USER_ID}/media`, {
    fields:
      "id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,children{media_type,media_url,thumbnail_url}",
    limit: String(LIMIT)
  });

  return items.map((item) => {
    const firstChild = item.children?.data?.[0] || {};
    const isVideo = item.media_type === "VIDEO";
    const imageUrl = isVideo
      ? item.thumbnail_url
      : item.media_url || firstChild.thumbnail_url || firstChild.media_url || item.thumbnail_url;
    return {
      platform: "instagram",
      id: String(item.id),
      text: item.caption || "",
      timestamp: item.timestamp,
      url: item.permalink,
      imageUrl: imageUrl || ""
    };
  });
}

async function fetchFacebook() {
  const items = await graph(`${FB_PAGE_ID}/posts`, {
    fields: "id,message,created_time,permalink_url,full_picture",
    limit: String(LIMIT)
  });

  return items.map((item) => ({
    platform: "facebook",
    id: String(item.id),
    text: item.message || "",
    timestamp: item.created_time,
    url: item.permalink_url,
    imageUrl: item.full_picture || ""
  }));
}

/** Meta "+0000" biçiminde saat dilimi döndürür; standart ISO'ya çevirir. */
function toIsoDate(value) {
  const fixed = String(value || "").replace(/([+-]\d{2})(\d{2})$/, "$1:$2");
  const date = new Date(fixed);
  return Number.isNaN(date.getTime()) ? null : date;
}

async function readKnownPosts() {
  const sourceIds = new Set();
  const urls = new Set();
  let files = [];
  try {
    files = (await readdir(POSTS_DIR)).filter((f) => f.toLowerCase().endsWith(".json"));
  } catch {
    return { sourceIds, urls };
  }
  for (const file of files) {
    try {
      const post = JSON.parse(await readFile(path.join(POSTS_DIR, file), "utf8"));
      if (post.sourceId) sourceIds.add(String(post.sourceId));
      if (post.url) urls.add(String(post.url).replace(/\/+$/, ""));
    } catch {
      // Bozuk dosyayı derleme betiği raporlar; burada yalnızca atlanır.
    }
  }
  return { sourceIds, urls };
}

async function downloadImage(imageUrl, baseName) {
  const parsed = new URL(imageUrl);
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error("görsel bağlantısı http(s) değil");
  }
  const response = await fetch(parsed, { signal: AbortSignal.timeout(60_000) });
  if (!response.ok) throw new Error(`görsel indirilemedi (HTTP ${response.status})`);

  const type = (response.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  const ext = IMAGE_TYPES[type];
  if (!ext) throw new Error(`desteklenmeyen görsel türü: ${type || "bilinmiyor"}`);

  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length > MAX_IMAGE_BYTES) throw new Error("görsel 15 MB sınırını aşıyor");

  const fileName = `${baseName}${ext}`;
  await writeFile(path.join(MEDIA_DIR, fileName), bytes);
  return fileName;
}

async function savePost(item, known) {
  const sourceId = `${item.platform}:${item.id}`;
  if (known.sourceIds.has(sourceId)) return "known";
  if (item.url && known.urls.has(String(item.url).replace(/\/+$/, ""))) return "known";

  const date = toIsoDate(item.timestamp);
  if (!date || !item.url) return "skipped";
  if (SINCE && date < SINCE) return "skipped";
  if (!item.text.trim() && !item.imageUrl) return "skipped";

  const shortId = item.id.replace(/[^a-zA-Z0-9]/g, "").slice(-10);
  const baseName = `${date.toISOString().slice(0, 10)}-${item.platform}-${shortId}`;

  const post = {
    platform: item.platform,
    date: date.toISOString(),
    url: item.url
  };

  if (item.imageUrl) {
    try {
      post.image = await downloadImage(item.imageUrl, baseName);
    } catch (err) {
      warn(`${baseName}: ${err.message}; paylaşım görselsiz eklendi.`);
    }
  }

  if (item.text.trim()) post.caption = item.text.trim();
  if (!post.caption && !post.image) return "skipped";
  post.sourceId = sourceId;

  await writeFile(path.join(POSTS_DIR, `${baseName}.json`), `${JSON.stringify(post, null, 2)}\n`, "utf8");
  known.sourceIds.add(sourceId);
  return "added";
}

async function main() {
  if (!TOKEN) {
    console.log("META_PAGE_TOKEN tanımlı değil; otomatik çekme atlandı.");
    return;
  }

  const sources = [];
  if (IG_USER_ID) sources.push(["Instagram", fetchInstagram]);
  if (FB_PAGE_ID) sources.push(["Facebook", fetchFacebook]);
  if (!sources.length) {
    console.log("IG_USER_ID ve FB_PAGE_ID tanımlı değil; otomatik çekme atlandı.");
    return;
  }

  await mkdir(POSTS_DIR, { recursive: true });
  await mkdir(MEDIA_DIR, { recursive: true });
  const known = await readKnownPosts();

  let failed = false;
  for (const [name, fetcher] of sources) {
    try {
      const items = await fetcher();
      const counts = { added: 0, known: 0, skipped: 0 };
      // Eskiden yeniye: dosyalar kronolojik sırayla oluşur.
      for (const item of items.reverse()) counts[await savePost(item, known)] += 1;
      console.log(`${name}: ${counts.added} yeni, ${counts.known} zaten kayıtlı, ${counts.skipped} atlandı.`);
    } catch (err) {
      failed = true;
      warn(`${name} paylaşımları alınamadı: ${err.message}`);
    }
  }

  if (failed) process.exit(1);
}

main().catch((err) => {
  console.error(`Beklenmeyen hata: ${redact(err.stack || err.message)}`);
  process.exit(1);
});
