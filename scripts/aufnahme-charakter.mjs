// Sichtprüfung Beziehungen B3 (16.12.) per HARNESS (kein Dev-Server): flock /tmp/oly-aufnahme.lock node scripts/aufnahme-beziehungen-b3.mjs <ordner> [1920x1080,2560x1440]
// Je Größe: Akte (voll, leer, verdeckt) und Aufstellung-Kontextblatt.
import { build } from "esbuild";
import { chromium } from "playwright";
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const W = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.resolve(process.argv[2] || "/tmp/charakter");
const VPS = (process.argv[3] || "1920x1080,2560x1440").split(",").map((v) => v.split("x").map(Number));
mkdirSync(OUT, { recursive: true });
const dist = path.join(OUT, "_harness");
mkdirSync(dist, { recursive: true });
const NAMEN = ["Lava Golem", "Krolach", "Umbros", "Tidesprinter", "King Arlen Morgolor", "Johanna"];
const alle = JSON.parse(readFileSync(path.join(W, "data/generated/oly-player-stats.json"), "utf8"));
writeFileSync(path.join(dist, "spieler.json"), JSON.stringify(alle.filter((x) => NAMEN.includes(x.name)).map(({ id, name, className, subclasses, traitsPositive, traitsNegative, alignment, attributeSheetStats }) => ({ id, name, className, subclasses, traitsPositive, traitsNegative, alignment, attributeSheetStats }))));
await build({
  entryPoints: [path.join(W, "scripts/charakter-harness.tsx")],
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
const html = `<!doctype html><html lang="de"><head><meta charset="utf-8"><title>harness</title><style>${fonts}</style><link rel="stylesheet" href="/_harness/charakter-harness.css"></head><body><div id="wurzel"></div><script type="module" src="/_harness/charakter-harness.js"></script></body></html>`;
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
const ANSICHTEN = [
  ["eigen-lava-golem", "spieler=Lava Golem", null],
  ["eigen-lava-golem-hover", "spieler=Lava Golem", "AGG"],
  ["eigen-lava-golem-hover-fuehrung", "spieler=Lava Golem", "FUE"],
  ["eigen-krolach", "spieler=Krolach", null],
  ["fremd-unbekannt", "spieler=Johanna&pct=0", null],
  ["fremd-beobachtet", "spieler=Umbros&pct=50", null],
  ["fremd-gescoutet", "spieler=Umbros&pct=100", null],
  ["eigen-ohne-beziehungen", "spieler=Krolach&bez=0", null],
];
try {
  for (const [w, h] of VPS) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, colorScheme: "dark" });
    for (const [name, abfrage, hover] of ANSICHTEN) {
      const page = await ctx.newPage();
      const fehler = [];
      page.on("pageerror", (e) => fehler.push(String(e)));
      await page.goto(`http://localhost:${port}/?${abfrage}`);
      await page.waitForFunction(() => document.title === "harness-bereit", null, { timeout: 30000 });
      await page.waitForTimeout(700);
      if (hover) {
        await page.hover(`[data-testid="charakter-wert-${hover}"]`);
        await page.waitForTimeout(300);
      }
      await page.screenshot({ path: path.join(OUT, `${name}-${w}.png`) });
      const ueber = await page.evaluate(() => {
        const r = [];
        document.querySelectorAll("#wurzel *").forEach((el) => {
          if (el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).overflowX === "visible" && el.clientWidth > 0) r.push(el.className || el.tagName);
        });
        const abgeschnitten = [...document.querySelectorAll(".spr-pb")].filter((el) => el.scrollHeight > el.clientHeight + 2).map((el) => el.parentElement?.getAttribute("data-testid"));
        return { seitenScroll: document.documentElement.scrollHeight > innerHeight + 1, ueberbreit: r.slice(0, 5), abgeschnitten };
      });
      console.log(w, name, JSON.stringify(ueber), fehler.slice(0, 2));
      await page.close();
    }
    await ctx.close();
  }
} finally {
  await browser.close();
  server.close();
}
