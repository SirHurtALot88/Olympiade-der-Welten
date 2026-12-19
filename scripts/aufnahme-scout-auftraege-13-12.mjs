// Sichtprüfung Scouting-Aufträge (13.12.) per HARNESS (kein Dev-Server nötig):
//   OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite ... npx tsx scripts/scout-auftraege-vorbereiten.ts <ordner>/daten
//   flock /tmp/oly-aufnahme.lock node scripts/aufnahme-scout-auftraege-13-12.mjs <ordner> [1920x1080,2560x1440]
// Je Größe: Fundliste (echt und Büro 3), Neuer Auftrag, Auftrag ändern; dazu eine Prüfung auf Seitenscroll, Überlappung und gekappten Text.
import { build } from "esbuild";
import { chromium } from "playwright";
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const W = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.resolve(process.argv[2] || "/tmp/scout-auftraege");
const VPS = (process.argv[3] || "1920x1080,2560x1440").split(",").map((v) => v.split("x").map(Number));
mkdirSync(OUT, { recursive: true });
const dist = path.join(OUT, "_harness");
mkdirSync(dist, { recursive: true });
await build({
  entryPoints: [path.join(W, "scripts/scout-auftraege-harness.tsx")],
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
const html = `<!doctype html><html lang="de"><head><meta charset="utf-8"><title>harness</title><style>${fonts}</style><link rel="stylesheet" href="/_harness/scout-auftraege-harness.css"></head><body><div id="wurzel"></div><script type="module" src="/_harness/scout-auftraege-harness.js"></script></body></html>`;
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
const pruefe = async (page, name, w, h) => {
  const r = await page.evaluate(() => {
    const wurzel = document.querySelector(".sau");
    const f = { seitenscroll: document.documentElement.scrollHeight > innerHeight + 1 || document.documentElement.scrollWidth > innerWidth + 1, gekappt: [], ueberlauf: [] };
    for (const el of wurzel.querySelectorAll("*")) {
      const s = getComputedStyle(el);
      if (el.scrollWidth > el.clientWidth + 2 && s.overflow === "visible" && el.children.length === 0 && el.clientWidth > 0 && s.display !== "inline") f.ueberlauf.push((el.className || el.tagName) + ": " + (el.textContent || "").slice(0, 40));
      if (s.textOverflow === "ellipsis" && el.scrollWidth > el.clientWidth + 1) f.gekappt.push((el.className || el.tagName) + ": " + (el.textContent || "").slice(0, 40));
    }
    const pan = [...wurzel.querySelectorAll(".scm-pan")];
    f.panelHoehen = pan.map((p) => Math.round(p.getBoundingClientRect().height));
    f.panelScroll = pan.map((p) => [...p.querySelectorAll(".scm-pb")].some((b) => b.scrollHeight > b.clientHeight + 2));
    return f;
  });
  bericht.push({ name, w, h, ...r });
};
try {
  for (const [w, h] of VPS) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, colorScheme: "dark" });
    for (const daten of ["echt", "buero3"]) {
      const page = await ctx.newPage();
      const fehler = [];
      page.on("pageerror", (e) => fehler.push(String(e)));
      page.on("console", (m) => { if (m.type() === "error") fehler.push(m.text()); });
      await page.goto(`http://localhost:${port}/?daten=${daten}`);
      await page.waitForFunction(() => document.title === "harness-bereit", null, { timeout: 90000 });
      await page.waitForTimeout(900);
      const kopie = (n) => path.join(OUT, `${daten}-${n}-${w}.png`);
      await page.screenshot({ path: kopie("funde") }); await pruefe(page, `${daten}-funde`, w, h);
      // Zweiter Fund gewählt, Kurzbericht ändert sich.
      const funde = page.locator('[data-testid="sau-fund"]');
      if ((await funde.count()) > 2) { await funde.nth(2).click(); await page.waitForTimeout(300); await page.screenshot({ path: kopie("bericht") }); }
      // Neuer Auftrag
      const neu = page.locator('[data-testid="sau-neu"]');
      if (await neu.isEnabled()) {
        await neu.click(); await page.waitForTimeout(300);
        await page.screenshot({ path: kopie("neu") }); await pruefe(page, `${daten}-neu`, w, h);
        // Kombinierter Suchbereich (19.12.): Achse, Klasse, Rasse und Disziplin zugleich.
        await page.locator('[data-testid="sau-achse-spe"]').click();
        for (const id of ["sau-klasse-Sprinter", "sau-klasse-Charger", "sau-disziplin-staffel", "sau-disziplin-tdm"]) { const el = page.locator(`[data-testid="${id}"]`); if (await el.count()) await el.click(); }
        await page.waitForTimeout(200);
        await page.screenshot({ path: kopie("neu-kombi") }); await pruefe(page, `${daten}-neu-kombi`, w, h);
        await page.locator('[data-testid="sau-abbrechen"]').click();
      }
      // Ändern
      const aendern = page.locator('[data-testid="sau-aendern"]').first();
      if (await aendern.count()) { await aendern.click(); await page.waitForTimeout(300); await page.screenshot({ path: kopie("aendern") }); await pruefe(page, `${daten}-aendern`, w, h); }
      bericht.push({ name: `${daten}-konsole`, w, h, fehler });
      await page.close();
    }
    await ctx.close();
  }
} finally {
  writeFileSync(path.join(OUT, "bericht.json"), JSON.stringify(bericht, null, 1));
  await browser.close();
  server.close();
}
console.log(JSON.stringify(bericht, null, 1));
