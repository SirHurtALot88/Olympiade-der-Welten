// Sichtprüfung Spieltagswertung (13.12.) per HARNESS: die echte Komponente mit den gebuchten Ergebnissen einer Spielstand-KOPIE
// (scripts/spieltagswertung-daten-extrahieren.ts). Kein Dev-Server nötig (der volle Dev-Server der App
// braucht mehr als 12 GB Arbeitsspeicher und wird in der Sandbox beendet).
//   OLY_APP_SQLITE_PATH=<kopie> npx tsx scripts/spieltagswertung-daten-extrahieren.ts <saveId> D-P matchday-6 <ordner>/daten.json
//   flock /tmp/oly-aufnahme.lock node scripts/aufnahme-spieltagswertung-13-12.mjs <ordner> [1920x1080,2560x1440]
import { build } from "esbuild";
import { chromium } from "playwright";
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const W = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.resolve(process.argv[2] || "/tmp/spieltagswertung");
const VPS = (process.argv[3] || "1920x1080,2560x1440").split(",").map((v) => v.split("x").map(Number));
mkdirSync(OUT, { recursive: true });
const dist = path.join(OUT, "_harness");
mkdirSync(dist, { recursive: true });
await build({
  entryPoints: [path.join(W, "scripts/spieltagswertung-harness.tsx")],
  bundle: true,
  outdir: dist,
  format: "esm",
  target: "es2022",
  jsx: "automatic",
  tsconfig: path.join(W, "tsconfig.json"),
  define: { "process.env.NODE_ENV": '"development"' },
  banner: { js: "globalThis.process = globalThis.process || { env: {} };" },
  loader: { ".png": "dataurl", ".jpg": "dataurl", ".svg": "dataurl" },
  logLevel: "error",
});
const fonts = `@font-face{font-family:"RaniraSeason";src:url("/fonts/ranira-bold-italic.otf") format("opentype");font-style:italic;font-weight:700}
@font-face{font-family:"Barlow Condensed";src:url("/fonts/barlow-condensed-latin-500-normal.woff2") format("woff2");font-weight:500}
@font-face{font-family:"Barlow Condensed";src:url("/fonts/barlow-condensed-latin-600-normal.woff2") format("woff2");font-weight:600}
@font-face{font-family:"Barlow Condensed";src:url("/fonts/barlow-condensed-latin-700-normal.woff2") format("woff2");font-weight:700}
:root{--schrift-haus:"RaniraSeason";--schrift-zahl:"Barlow Condensed"}html,body{margin:0;height:100%;background:#020305;overflow:hidden}`;
const html = `<!doctype html><html lang="de"><head><meta charset="utf-8"><title>harness</title><style>${fonts}</style><link rel="stylesheet" href="/_harness/spieltagswertung-harness.css"></head><body><div id="wurzel"></div><script type="module" src="/_harness/spieltagswertung-harness.js"></script></body></html>`;
const typen = { ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".jpg": "image/jpeg", ".png": "image/png", ".otf": "font/otf", ".woff2": "font/woff2", ".svg": "image/svg+xml", ".html": "text/html" };
const server = createServer((req, res) => {
  const url = new URL(req.url, "http://x");
  let datei;
  if (url.pathname === "/" || url.pathname === "/index.html") { res.setHeader("content-type", "text/html"); res.end(html); return; }
  if (url.pathname === "/daten.json") datei = path.join(OUT, "daten.json");
  else if (url.pathname.startsWith("/_harness/")) datei = path.join(OUT, url.pathname);
  else datei = path.join(W, "public", decodeURIComponent(url.pathname));
  if (!existsSync(datei)) { res.statusCode = 404; res.end(); return; }
  res.setHeader("content-type", typen[path.extname(datei)] || "application/octet-stream");
  res.end(readFileSync(datei));
});
await new Promise((r) => server.listen(0, r));
const port = server.address().port;
const fest = ["/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell", "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome"].find(existsSync);
const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu"] });
const faelle = [["tabelle", "a=wertung"], ["begegnungen", "a=begegnungen"]];
try {
  for (const [w, h] of VPS) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, colorScheme: "dark" });
    for (const [name, query] of faelle) {
      const page = await ctx.newPage();
      const fehler = [];
      page.on("pageerror", (e) => fehler.push(String(e)));
      page.on("console", (m) => { if (m.type() === "error") fehler.push(m.text()); });
      await page.goto(`http://localhost:${port}/?${query}`);
      await page.waitForFunction(() => document.title === "harness-bereit", null, { timeout: 30000 }).catch(() => console.log(name, "Harness nicht bereit", fehler.slice(0, 2)));
      await page.waitForTimeout(1200);
      await page.screenshot({ path: path.join(OUT, `${name}-${w}.png`) });
      const m = await page.evaluate(() => {
        const abgeschnitten = [];
        for (const e of document.querySelectorAll(".swm .tab .dz, .swm .tab .tm b, .swm .tab .zr > span")) {
          if (e.scrollWidth > e.clientWidth + 1) abgeschnitten.push((e.textContent || "").slice(0, 30));
        }
        const of = [...document.querySelectorAll('[data-testid="spieltagswertung-offiziell"]')].map((e) => e.textContent);
        const dp = [...document.querySelectorAll('[data-testid="spieltagswertung-zeile-D-P"] .dz')].map((e) => e.textContent);
        return { seitenscroll: document.documentElement.scrollHeight > innerHeight + 1, abgeschnitten, offiziellAnzahl: of.length, offiziellBeispiel: of.slice(0, 6), deathPeaches: dp };
      });
      console.log(`${name} ${w}x${h}`, JSON.stringify(m), fehler.length ? "FEHLER " + fehler.slice(0, 2).join(" | ") : "");
      await page.close();
    }
    await ctx.close();
  }
} finally {
  await browser.close();
  server.close();
}
