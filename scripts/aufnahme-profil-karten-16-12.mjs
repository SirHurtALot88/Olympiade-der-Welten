// Sichtprüfung Karten und Sperren in der Karriere-Seite der Spielerakte (16.12.) per HARNESS (kein Dev-Server nötig, der braucht >12 GB):
//   flock /tmp/oly-aufnahme.lock node scripts/aufnahme-profil-karten-16-12.mjs <ordner> [1920x1080,2560x1440]
// Je Bildschirmgröße: eine volle Spalte (erste Figur) und je Figur/Pose/Richtung ein Kachelbild. Prüfung ohne Kulisse und Schrift:
// berührt irgendein Figurenpixel den Kachelrand (3 px innen, wegen Rahmen), gilt die Figur als abgeschnitten (unabhängig von der Messung der Hülle).
import { build } from "esbuild";
import { chromium } from "playwright";
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const W = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.resolve(process.argv[2] || "/tmp/profil-figur");
const VPS = (process.argv[3] || "1920x1080,2560x1440").split(",").map((v) => v.split("x").map(Number));
mkdirSync(OUT, { recursive: true });
const dist = path.join(OUT, "_harness");
mkdirSync(dist, { recursive: true });
await build({
  entryPoints: [path.join(W, "scripts/profil-karten-harness.tsx")],
  bundle: true, outdir: dist, format: "esm", target: "es2022", jsx: "automatic",
  tsconfig: path.join(W, "tsconfig.json"),
  define: { "process.env.NODE_ENV": '"development"' },
  banner: { js: "globalThis.process = globalThis.process || { env: {} };" },
  loader: { ".png": "dataurl", ".jpg": "dataurl", ".svg": "dataurl" },
  external: ["/fonts/*", "/sprites/*", "/portraits/*"],
  logLevel: "error",
});
const fonts = `@font-face{font-family:"RaniraSeason";src:url("/fonts/ranira-bold-italic.otf") format("opentype");font-style:italic;font-weight:700}
@font-face{font-family:"Barlow Condensed";src:url("/fonts/barlow-condensed-latin-500-normal.woff2") format("woff2");font-weight:500}
@font-face{font-family:"Barlow Condensed";src:url("/fonts/barlow-condensed-latin-600-normal.woff2") format("woff2");font-weight:600}
@font-face{font-family:"Barlow Condensed";src:url("/fonts/barlow-condensed-latin-700-normal.woff2") format("woff2");font-weight:700}
:root{--schrift-haus:"RaniraSeason";--schrift-zahl:"Barlow Condensed"}html,body{margin:0;height:100%;background:#020305;overflow:hidden}`;
const html = `<!doctype html><html lang="de"><head><meta charset="utf-8"><title>harness</title><style>${fonts}</style><link rel="stylesheet" href="/_harness/profil-karten-harness.css"></head><body><div id="wurzel"></div><script type="module" src="/_harness/profil-karten-harness.js"></script></body></html>`;
const typen = { ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".jpg": "image/jpeg", ".png": "image/png", ".otf": "font/otf", ".woff2": "font/woff2", ".svg": "image/svg+xml", ".html": "text/html" };
const server = createServer((req, res) => {
  const url = new URL(req.url, "http://x");
  let datei;
  if (url.pathname === "/" || url.pathname === "/index.html") { res.setHeader("content-type", "text/html"); res.end(html); return; }
  if (url.pathname.startsWith("/_harness/")) datei = path.join(OUT, url.pathname);
  else datei = path.join(W, "public", decodeURIComponent(url.pathname));
  if (!existsSync(datei)) { res.statusCode = 404; res.end(); return; }
  res.setHeader("content-type", typen[path.extname(datei)] || "application/octet-stream");
  res.end(readFileSync(datei));
});
await new Promise((r) => server.listen(0, r));
const port = server.address().port;
const fest = ["/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell", "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome"].find(existsSync);
const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu"] });
try {
  for (const [w, h] of VPS) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, colorScheme: "dark" });
    for (const variante of ["", "?ohne=1"]) {
      const page = await ctx.newPage();
      const fehler = [];
      page.on("pageerror", (e) => fehler.push(String(e)));
      await page.goto(`http://localhost:${port}/${variante}`);
      await page.waitForFunction(() => document.title === "harness-bereit", null, { timeout: 30000 });
      await page.waitForTimeout(500);
      await page.screenshot({ path: path.join(OUT, `karriere-${variante ? "ohne" : "mit"}-karten-${w}.png`) });
      if (fehler.length) console.log("FEHLER", fehler.slice(0, 2));
      await page.close();
    }
    await ctx.close();
  }
} finally {
  await browser.close();
  server.close();
}
console.log("fertig", OUT);
