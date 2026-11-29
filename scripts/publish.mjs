#!/usr/bin/env node
/**
 * ACCESS-CP — tek komutla yayınlama.
 *
 * 1. content/ klasörünü doğrular (hata varsa hiçbir şey göndermez),
 * 2. tüm değişiklikleri kaydeder (commit),
 * 3. GitHub'a gönderir (push). Gönderim, sitenin otomatik derlenip
 *    yayınlanmasını tetikler (.github/workflows/yayinla.yml).
 *
 *   node scripts/publish.mjs
 *   node scripts/publish.mjs "LinkedIn paylaşımı eklendi"
 */
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function run(command, args, { quiet = false } = {}) {
  return spawnSync(command, args, {
    cwd: ROOT,
    encoding: "utf8",
    stdio: quiet ? "pipe" : "inherit"
  });
}

function stop(message) {
  console.error(`\n${message}`);
  process.exit(1);
}

console.log("1/3  İçerik doğrulanıyor…");
if (run(process.execPath, [path.join("scripts", "build.mjs"), "--check"]).status !== 0) {
  stop("Yayınlama iptal edildi: önce yukarıdaki hataları düzeltin.");
}

if (run("git", ["rev-parse", "--is-inside-work-tree"], { quiet: true }).status !== 0) {
  stop("Bu klasör henüz bir git deposu değil. README.md içindeki 'İlk kurulum' adımlarını uygulayın.");
}
if (run("git", ["remote", "get-url", "origin"], { quiet: true }).status !== 0) {
  stop("GitHub deposu bağlanmamış (origin yok). README.md içindeki 'İlk kurulum' adımlarını uygulayın.");
}

console.log("2/3  Değişiklikler kaydediliyor…");
run("git", ["add", "-A"]);
const nothingStaged = run("git", ["diff", "--cached", "--quiet"], { quiet: true }).status === 0;

if (nothingStaged) {
  console.log("     Yeni değişiklik yok.");
} else {
  const stamp = new Date().toLocaleString("sv-SE", { timeZone: "Europe/Istanbul" }).slice(0, 16);
  const message = process.argv[2] || `icerik: guncelleme ${stamp}`;
  if (run("git", ["commit", "-m", message]).status !== 0) stop("Kayıt (commit) başarısız oldu.");
}

console.log("3/3  GitHub'a gönderiliyor…");
// Otomatik çekme robotunun eklediği paylaşımlar varsa önce onları al.
if (run("git", ["pull", "--rebase", "--autostash"]).status !== 0) {
  stop("GitHub'daki değişiklikler alınamadı. Çakışmayı çözüp yeniden deneyin.");
}
if (run("git", ["push"]).status !== 0) stop("Gönderim (push) başarısız oldu.");

console.log("\nTamam. Site birkaç dakika içinde kendiliğinden güncellenir.");
console.log("İlerlemeyi GitHub deposunun 'Actions' sekmesinden izleyebilirsiniz.");
