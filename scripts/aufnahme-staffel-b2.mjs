// Aufnahme B2 (18.12., Grosse Staffel, halbe Punkte) per HARNESS: SeasonStandingsModern (Matrix) und HomeModern mit Spielstand-KOPIE + synthetischem Staffel-Rennen.
//   OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite npx tsx scripts/b2-staffel-daten.ts <ordner>/daten.json
//   flock /tmp/oly-aufnahme.lock node scripts/aufnahme-staffel-b2.mjs <ordner> [1920x1080] <praefix>
import { build } from "esbuild";
import { chromium } from "playwright";
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const W = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.resolve(process.argv[2] || "/tmp/b2");
const PRAEFIX = process.argv[4] || "nachher";
const VPS = (process.argv[3] || "1920x1080").split(",").map((v) => v.split("x").map(Number));
mkdirSync(OUT, { recursive: true });
const dist = path.join(OUT, "_harness");
mkdirSync(dist, { recursive: true });
await build({
  entryPoints: [path.join(W, "scripts/b2-staffel-harness.tsx")],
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
:root{--schrift-haus:"RaniraSeason";--schrift-zahl:"Barlow Condensed"}html,body{margin:0;height:100%;background:#020305;overflow:hidden}#wurzel{height:100%;display:flex;flex-direction:column}`;
const sfCss = readFileSync(path.join(W, "app/globals.css"), "utf8").split("\n").filter((z) => z.startsWith(".sf-")).join("\n");
const html = `<!doctype html><html lang="de"><head><meta charset="utf-8"><title>harness</title><style>${fonts}${sfCss}</style><link rel="stylesheet" href="/_harness/b2-staffel-harness.css"></head><body><div id="wurzel"></div><script type="module" src="/_harness/b2-staffel-harness.js"></script></body></html>`;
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
    for (const bild of ["matrix", "home"]) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, colorScheme: "dark" });
      const page = await ctx.newPage();
      const fehler = [];
      page.on("pageerror", (e) => fehler.push(String(e)));
      page.on("console", (m) => { if (m.type() === "error") fehler.push(m.text()); });
      await page.goto(`http://localhost:${port}/?bild=${bild}`);
      await page.waitForFunction(() => document.title === "harness-bereit", null, { timeout: 90000 }).catch(() => console.log("Harness nicht bereit", fehler.slice(0, 3)));
      await page.waitForTimeout(1200);
      await page.evaluate(() => { const e = document.createElement("div"); e.textContent = "Testdaten Staffel: Staffel-Rennen (16 Teams, Spieltag 9) synthetisch, Rest Spielstand-Kopie"; e.style.cssText = "position:fixed;right:10px;bottom:2px;z-index:99999;font:600 11px 'Barlow Condensed',sans-serif;letter-spacing:.06em;color:#f0c35a;background:rgba(0,0,0,.7);padding:1px 6px;border-radius:3px;pointer-events:none"; document.body.appendChild(e); });
      if (bild === "matrix") {
        await page.getByRole("button", { name: "Disziplin-Matrix" }).first().click().catch(() => page.getByText("Disziplin-Matrix").first().click());
        await page.waitForSelector("[data-testid=ssm-matrix]", { timeout: 15000 });
        await page.waitForTimeout(800);
        await page.screenshot({ path: path.join(OUT, `${PRAEFIX}-matrix-${w}.png`) });
        // Hover auf die Staffel-Zelle des eigenen Teams: Spalte per Kopf-Ikon finden
        const spalte = await page.evaluate(() => {
          const kopf = [...document.querySelectorAll("table.ssm-matrix thead tr:nth-child(2) th")];
          const i = kopf.findIndex((th) => /(^|\\s)STA$/i.test((th.textContent || "").trim()));
          return i;
        });
        const zeile = page.locator("table.ssm-matrix tbody tr.is-eigene").first();
        const zellen = zeile.locator("th, td");
        // Kopfzeile 2 hat dieselbe Spaltenzahl wie die Koerperzeile (Team-th, Luecken, Zellen)
        const zelle = zellen.nth(spalte);
        console.log("Staffel-Spalte", spalte, "Zelltext:", (await zelle.innerText()).replace(/\s+/g, " "), "Tooltip:", JSON.stringify(await zelle.getAttribute("data-bc-tip")));
        await zelle.scrollIntoViewIfNeeded();
        await zelle.hover();
        await page.waitForTimeout(500);
        await page.screenshot({ path: path.join(OUT, `${PRAEFIX}-matrix-tooltip-${w}.png`) });
        await page.mouse.move(5, 5);
        await page.evaluate(() => { const w = document.querySelector(".ssm-matrix-wrap"); if (w) w.scrollTop = w.scrollHeight; for (const e of document.querySelectorAll("*")) if (e.scrollHeight > e.clientHeight + 20 && /auto|scroll/.test(getComputedStyle(e).overflowY) && e.querySelector("table.ssm-matrix")) e.scrollTop = e.scrollHeight; });
        await page.waitForTimeout(400);
        await page.screenshot({ path: path.join(OUT, `${PRAEFIX}-matrix-unten-${w}.png`) });
        const alle = await page.evaluate((i) => [...document.querySelectorAll("table.ssm-matrix tbody tr")].map((tr) => (tr.children[i]?.textContent || "").trim()), spalte);
        console.log("Staffel-Zellen:", alle.join(" | "));
        console.log("Legende:", await page.locator(".ssm-matrix-legende").first().innerText());
      } else {
        await page.waitForSelector("[data-testid=hm-band]", { timeout: 15000 });
        await page.waitForTimeout(800);
        await page.screenshot({ path: path.join(OUT, `${PRAEFIX}-home-${w}.png`) });
        console.log("Band:", (await page.locator("[data-testid=hm-band]").innerText()).replace(/\s+/g, " "));
        console.log("Kopfkacheln:", (await page.locator(".hm-bk").allInnerTexts()).map((t) => t.replace(/\s+/g, " ")).join(" || "));
        await page.locator("[data-testid=hm-band]").screenshot({ path: path.join(OUT, `${PRAEFIX}-home-band-${w}.png`) });
      }
      console.log(`${bild} ${w}x${h}`, fehler.length ? "FEHLER " + fehler.slice(0, 3).join(" | ") : "keine Konsolenfehler", "Seitenscroll:", await page.evaluate(() => document.documentElement.scrollHeight > innerHeight + 1));
      await ctx.close();
    }
  }
} finally {
  await browser.close();
  server.close();
}
