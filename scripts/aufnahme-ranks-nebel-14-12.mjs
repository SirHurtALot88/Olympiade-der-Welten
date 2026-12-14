// Sichtpruefung Ranks (14.12., Nebel-Stufenfarbe) per HARNESS, wie aufnahme-training-korridor-13-12.mjs.
//   OLY_APP_SQLITE_PATH=<kopie> npx tsx scripts/ranks-nebel-daten.ts <saveId> <ordner>/daten.json
//   flock /tmp/oly-aufnahme.lock node scripts/aufnahme-ranks-nebel-14-12.mjs <ordner> [1920x1080] <praefix>
import { build } from "esbuild";
import { chromium } from "playwright";
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const W = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.resolve(process.argv[2] || "/tmp/ranks-nebel");
const PRAEFIX = process.argv[4] || "nachher";
const VPS = (process.argv[3] || "1920x1080").split(",").map((v) => v.split("x").map(Number));
mkdirSync(OUT, { recursive: true });
const dist = path.join(OUT, "_harness");
mkdirSync(dist, { recursive: true });
await build({
  entryPoints: [path.join(W, "scripts/ranks-nebel-harness.tsx")],
  bundle: true,
  outdir: dist,
  format: "esm",
  target: "es2022",
  jsx: "automatic",
  tsconfig: path.join(W, "tsconfig.json"),
  define: { "process.env.NODE_ENV": '"development"' },
  banner: { js: "globalThis.process = globalThis.process || { env: {} };" },
  loader: { ".png": "dataurl", ".jpg": "dataurl", ".svg": "dataurl" },
  external: ["/fonts/*", "/sprites/*", "/portraits/*", "/images/*", "/logos/*", "/icons/*"],
  logLevel: "error",
});
const fonts = `@font-face{font-family:"RaniraSeason";src:url("/fonts/ranira-bold-italic.otf") format("opentype");font-style:italic;font-weight:700}
@font-face{font-family:"Barlow Condensed";src:url("/fonts/barlow-condensed-latin-500-normal.woff2") format("woff2");font-weight:500}
@font-face{font-family:"Barlow Condensed";src:url("/fonts/barlow-condensed-latin-600-normal.woff2") format("woff2");font-weight:600}
@font-face{font-family:"Barlow Condensed";src:url("/fonts/barlow-condensed-latin-700-normal.woff2") format("woff2");font-weight:700}
:root{--schrift-haus:"RaniraSeason";--schrift-zahl:"Barlow Condensed"}html,body{margin:0;height:100%;background:#020305;overflow:hidden}`;
const sfCss = readFileSync(path.join(W, "app/globals.css"), "utf8").split("\n").filter((z) => z.startsWith(".sf-")).join("\n");
const html = `<!doctype html><html lang="de"><head><meta charset="utf-8"><title>harness</title><style>${fonts}${sfCss}</style><link rel="stylesheet" href="/_harness/ranks-nebel-harness.css"></head><body><div id="wurzel"></div><script type="module" src="/_harness/ranks-nebel-harness.js"></script></body></html>`;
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
try {
  for (const [w, h] of VPS) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, colorScheme: "dark" });
    const page = await ctx.newPage();
    const fehler = [];
    page.on("pageerror", (e) => fehler.push(String(e)));
    page.on("console", (m) => { if (m.type() === "error") fehler.push(m.text()); });
    await page.goto(`http://localhost:${port}/`);
    await page.waitForFunction(() => document.title === "harness-bereit", null, { timeout: 90000 }).catch(() => console.log("Harness nicht bereit", fehler.slice(0, 3)));
    await page.waitForTimeout(1500);
    await page.locator(".rk-seg button", { hasText: /^Wert/ }).first().click();
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(OUT, `${PRAEFIX}-teams-${w}.png`) });
    const spielerReiter = page.locator(".bc-reiter", { hasText: "Spieler" }).first();
    if (await spielerReiter.count()) { await spielerReiter.click(); await page.waitForTimeout(1200); await page.screenshot({ path: path.join(OUT, `${PRAEFIX}-spieler-${w}.png`) }); }
    console.log(`${w}x${h}`, fehler.length ? "FEHLER " + fehler.slice(0, 3).join(" | ") : "keine Konsolenfehler", "Seitenscroll:", await page.evaluate(() => document.documentElement.scrollHeight > innerHeight + 1));
    await ctx.close();
  }
} finally {
  await browser.close();
  server.close();
}
