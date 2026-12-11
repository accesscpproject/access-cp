#!/usr/bin/env node
/**
 * ACCESS-CP — yerel önizleme.
 *
 * Siteyi derler, bu bilgisayarda küçük bir sunucu açar ve tarayıcıda gösterir.
 * Sayfa her yenilendiğinde (F5) site yeniden derlenir; yani bir JSON dosyasını
 * veya görseli değiştirip tarayıcıyı yenilemek sonucu görmek için yeterlidir.
 * Hiçbir şey yayınlanmaz. Kapatmak için pencereyi kapatın ya da Ctrl+C.
 *
 *   node scripts/preview.mjs
 *   node scripts/preview.mjs --no-open    tarayıcıyı açmadan başlatır
 */
import { spawn, spawnSync } from "node:child_process";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIST = path.join(ROOT, "dist");
const FIRST_PORT = Number(process.env.PORT) || 4321;

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".avif": "image/avif",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8"
};

function build() {
  const result = spawnSync(process.execPath, [path.join(ROOT, "scripts", "build.mjs")], {
    cwd: ROOT,
    encoding: "utf8"
  });
  return { ok: result.status === 0, output: `${result.stdout || ""}${result.stderr || ""}`.trim() };
}

function escapeHtml(text) {
  return text.replace(/[&<>]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[ch]);
}

function errorPage(output) {
  const errors = output.split(/\r?\n/).filter((line) => line.startsWith("HATA") || line.includes("durduruldu"));
  return `<!DOCTYPE html><html lang="tr"><meta charset="utf-8"><title>Derleme hatası</title>
<body style="font-family: system-ui, sans-serif; max-width: 760px; margin: 48px auto; padding: 0 20px; line-height: 1.6;">
<h1 style="color: #a61b1b;">İçerikte hata var</h1>
<p>Aşağıdaki sorunları düzeltip bu sayfayı yenileyin (F5). Yayındaki site etkilenmedi.</p>
<pre style="background: #f5f5f5; padding: 16px; border-radius: 8px; white-space: pre-wrap;">${escapeHtml(errors.join("\n") || output)}</pre>
</body></html>`;
}

const server = http.createServer(async (req, res) => {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
  } catch {
    res.writeHead(400).end();
    return;
  }
  if (pathname === "/") pathname = "/index.html";
  else if (pathname.endsWith("/")) pathname += "index.html";

  // Sayfanın kendisi istendiğinde içerik yeniden derlenir.
  if (pathname === "/index.html") {
    const result = build();
    if (!result.ok) {
      console.log(`\n${result.output}`);
      res.writeHead(500, { "content-type": TYPES[".html"], "cache-control": "no-store" });
      res.end(errorPage(result.output));
      return;
    }
    console.log(`${new Date().toLocaleTimeString("tr-TR")}  yeniden derlendi`);
  }

  const file = path.normalize(path.join(DIST, pathname));
  if (!file.startsWith(DIST + path.sep)) {
    res.writeHead(403).end();
    return;
  }
  try {
    const info = await stat(file);
    if (!info.isFile()) throw new Error("dosya değil");
    res.writeHead(200, {
      "content-type": TYPES[path.extname(file).toLowerCase()] || "application/octet-stream",
      "content-length": info.size,
      "cache-control": "no-store"
    });
    createReadStream(file).pipe(res);
  } catch {
    res.writeHead(404, { "content-type": TYPES[".txt"] }).end("Bulunamadı");
  }
});

function listen(port, attemptsLeft) {
  server.once("error", (err) => {
    if (err.code === "EADDRINUSE" && attemptsLeft > 0) listen(port + 1, attemptsLeft - 1);
    else {
      console.error(`Sunucu başlatılamadı: ${err.message}`);
      process.exit(1);
    }
  });
  server.listen(port, "127.0.0.1", () => {
    const url = `http://localhost:${port}/`;
    console.log(`Önizleme hazır: ${url}`);
    console.log("Bir JSON dosyasını veya görseli değiştirdikten sonra tarayıcıda sayfayı yenileyin (F5).");
    console.log("Kapatmak için bu pencereyi kapatın.\n");
    if (!process.argv.includes("--no-open")) {
      const opener =
        process.platform === "win32"
          ? ["cmd", ["/c", "start", "", url]]
          : process.platform === "darwin"
            ? ["open", [url]]
            : ["xdg-open", [url]];
      spawn(opener[0], opener[1], { stdio: "ignore", detached: true }).unref();
    }
  });
}

const first = build();
console.log(first.output.split(/\r?\n/).filter((line) => !line.startsWith("UYARI")).join("\n"));
listen(FIRST_PORT, 10);
