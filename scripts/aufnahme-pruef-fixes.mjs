// Sichtprüfung der kleinen Fixes (Prüf-Durchgang 16.12.) per HARNESS: flock /tmp/oly-aufnahme.lock node scripts/aufnahme-pruef-fixes.mjs <ordner> [1920x1080,2560x1440]
// Je Größe: Abgabe-Rückfrage (leer / gesetzt, Abbrechen mit Escape) und die Wertungsart-Marke mit Hover.
import { build } from "esbuild";
import { chromium } from "playwright";
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const W = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.resolve(process.argv[2] || "/tmp/pruef-fixes");
const VPS = (process.argv[3] || "1920x1080,2560x1440").split(",").map((v) => v.split("x").map(Number));
mkdirSync(OUT, { recursive: true });
const dist = path.join(OUT, "_harness");
mkdirSync(dist, { recursive: true });
await build({
  entryPoints: [path.join(W, "scripts/pruef-fixes-harness.tsx")],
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
const html = `<!doctype html><html lang="de"><head><meta charset="utf-8"><title>harness</title><style>${fonts}</style><link rel="stylesheet" href="/_harness/pruef-fixes-harness.css"></head><body><div id="wurzel"></div><script type="module" src="/_harness/pruef-fixes-harness.js"></script></body></html>`;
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
    const page = await ctx.newPage();
    const fehler = [];
    page.on("pageerror", (e) => fehler.push(String(e)));
    // Kein Browser-Fenster erlaubt: ein confirm/alert würde hier einen Fehler melden.
    page.on("dialog", (d) => { fehler.push(`NATIVER DIALOG: ${d.message()}`); void d.dismiss(); });
    for (const [name, query, schritt] of [
      ["abgabe-leer", "?ansicht=abgabe", "dialog"],
      ["abgabe-gesetzt", "?ansicht=abgabe&modus=gesetzt", "dialog"],
      ["wertungsart-hover", "?ansicht=marke", "hover"],
    ]) {
      await page.goto(`http://localhost:${port}/${query}`);
      await page.waitForFunction(() => document.title === "harness-bereit", null, { timeout: 30000 });
      await page.waitForTimeout(500);
      if (schritt === "dialog") {
        await page.click("[data-testid=harness-abgeben]");
        await page.waitForSelector("[data-testid=abgabe-frage]");
        await page.waitForTimeout(300);
        await page.screenshot({ path: path.join(OUT, `${name}-${w}.png`) });
        if (name === "abgabe-leer") {
          await page.keyboard.press("Escape");
          await page.waitForTimeout(200);
          console.log(w, "Escape ->", await page.textContent("[data-testid=harness-antwort]"), "Dialog weg:", (await page.$("[data-testid=abgabe-frage]")) === null);
        } else {
          await page.click("[data-testid=abgabe-frage-ja]");
          await page.waitForTimeout(200);
          console.log(w, "Abgeben ->", await page.textContent("[data-testid=harness-antwort]"));
        }
      } else {
        await page.hover("[data-testid=elm-wertungsart]");
        await page.waitForTimeout(300);
        await page.screenshot({ path: path.join(OUT, `${name}-${w}.png`) });
      }
    }
    console.log(w, "Fehler:", fehler.slice(0, 3));
    await ctx.close();
  }
} finally {
  await browser.close();
  server.close();
}
