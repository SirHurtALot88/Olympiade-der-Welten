// Sichtprüfung Verhandlungsfenster (21.12.) per HARNESS (drei Spalten):
//   flock /tmp/oly-aufnahme.lock node scripts/aufnahme-verhandlungsfenster.mjs <ordner> [1920x1080,2560x1440]
import { build } from "esbuild";
import { chromium } from "playwright";
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const W = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.resolve(process.argv[2] || "/tmp/verhandlungsfenster");
const VPS = (process.argv[3] || "1920x1080,2560x1440").split(",").map((v) => v.split("x").map(Number));
mkdirSync(OUT, { recursive: true });
const dist = path.join(OUT, "_harness");
mkdirSync(dist, { recursive: true });
await build({
  entryPoints: [path.join(W, "scripts/verhandlungsfenster-harness.tsx")],
  bundle: true, outdir: dist, format: "esm", target: "es2022", jsx: "automatic",
  tsconfig: path.join(W, "tsconfig.json"),
  define: { "process.env.NODE_ENV": '"development"' },
  banner: { js: "globalThis.process = globalThis.process || { env: {} };" },
  loader: { ".png": "dataurl", ".jpg": "dataurl", ".svg": "dataurl" },
  external: ["/fonts/*", "/sprites/*", "/portraits/*", "/discipline-icons/*", "/class-icons/*"],
  logLevel: "error",
});
const fonts = `@font-face{font-family:"RaniraSeason";src:url("/fonts/ranira-bold-italic.otf") format("opentype");font-style:italic;font-weight:700}
@font-face{font-family:"Barlow Condensed";src:url("/fonts/barlow-condensed-latin-500-normal.woff2") format("woff2");font-weight:500}
@font-face{font-family:"Barlow Condensed";src:url("/fonts/barlow-condensed-latin-600-normal.woff2") format("woff2");font-weight:600}
@font-face{font-family:"Barlow Condensed";src:url("/fonts/barlow-condensed-latin-700-normal.woff2") format("woff2");font-weight:700}
:root{--schrift-haus:"RaniraSeason";--schrift-zahl:"Barlow Condensed";--stufe-blau:#4da3ff;--stufe-gruen:#62d394;--stufe-gelb:#f2d544;--stufe-orange:#f2a03d;--stufe-rot:#ff6058}.sf-blau{--sf-farbe:var(--stufe-blau)}.sf-gruen{--sf-farbe:var(--stufe-gruen)}.sf-gelb{--sf-farbe:var(--stufe-gelb)}.sf-orange{--sf-farbe:var(--stufe-orange)}.sf-rot{--sf-farbe:var(--stufe-rot)}.sf-blau,.sf-gruen,.sf-gelb,.sf-orange,.sf-rot{color:var(--sf-farbe)!important}.sf-kante{border-color:color-mix(in srgb,var(--sf-farbe) 55%,transparent)!important}html,body{margin:0;height:100%;background:#020305}.sau.scm{height:calc(100vh - 16px)!important}button{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer}`;
const html = `<!doctype html><html lang="de"><head><meta charset="utf-8"><title>harness</title><style>${fonts}</style><link rel="stylesheet" href="/_harness/verhandlungsfenster-harness.css"></head><body><div id="wurzel"></div><script type="module" src="/_harness/verhandlungsfenster-harness.js"></script></body></html>`;
const typen = { ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".jpg": "image/jpeg", ".png": "image/png", ".otf": "font/otf", ".woff2": "font/woff2", ".svg": "image/svg+xml", ".html": "text/html" };
const server = createServer((req, res) => {
  const url = new URL(req.url, "http://x");
  let datei;
  if (url.pathname === "/" || url.pathname === "/index.html") { res.setHeader("content-type", "text/html"); res.end(html); return; }
  if (url.pathname.startsWith("/_harness/")) datei = path.join(OUT, url.pathname);
  else if (url.pathname.startsWith("/_daten/")) datei = path.join(OUT, "daten", url.pathname.slice(8));
  else datei = path.join(W, "public", decodeURIComponent(url.pathname));
  if (!existsSync(datei)) { res.statusCode = 404; res.end(); return; }
  res.setHeader("content-type", typen[path.extname(datei)] || "application/octet-stream");
  res.end(readFileSync(datei));
});
await new Promise((r) => server.listen(0, r));
const port = server.address().port;
const fest = ["/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell", "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome"].find(existsSync);
const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu"] });
const bericht = [];
try {
  for (const [w, h] of VPS) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, colorScheme: "dark" });
    const page = await ctx.newPage();
    const fehler = [];
    page.on("pageerror", (e) => fehler.push(String(e.stack || e).split("\n").slice(0, 4).join(" | ")));
    page.on("console", (m) => { if (m.type() === "error") fehler.push(m.text()); });
    const oeffne = async (abfrage) => { await page.goto(`http://localhost:${port}/?${abfrage}`); await page.waitForFunction(() => document.title === "harness-bereit", null, { timeout: 90000 }); await page.waitForTimeout(700); };
    const knipse = async (name) => { await page.waitForTimeout(300); await page.screenshot({ path: path.join(OUT, `${name}-${w}.png`) }); };
    const masse = async (name) => bericht.push({ w, h, name, ...(await page.evaluate(() => {
      const r = document.querySelector(".vf-raster"); const links = document.querySelector(".vf-ub"); const mitte = document.querySelector(".vf-mitte .vf-scroll"); const rechts = document.querySelector(".vf-rechts");
      const ueber = (el) => (el ? el.scrollHeight - el.clientHeight : null);
      return { seiteScrollt: document.documentElement.scrollHeight > innerHeight + 1, linksUeber: ueber(links), mitteUeber: ueber(mitte), rechtsUeber: ueber(rechts), raster: r ? r.getBoundingClientRect().height : null };
    })) });
    await oeffne("nebel=1");
    await knipse("01-nebel-fremder");
    await masse("nebel");
    await oeffne("nebel=0");
    await knipse("02-genau");
    await oeffne("nebel=1&modus=gebot");
    await knipse("03-gegenforderung-verlauf");
    await oeffne("nebel=0&nula=1");
    await knipse("04-unverkaeuflich");
    await masse("unverkaeuflich");
    bericht.push({ w, h, fehler });
    await ctx.close();
  }
} finally {
  writeFileSync(path.join(OUT, "bericht.json"), JSON.stringify(bericht, null, 1));
  await browser.close();
  server.close();
}
console.log(JSON.stringify(bericht));
