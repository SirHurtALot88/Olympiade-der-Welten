// Sichtprüfung Figur in der Pixel-Kachel des Spielerprofils (13.12.) per HARNESS (kein Dev-Server nötig, der braucht >12 GB):
//   flock /tmp/oly-aufnahme.lock node scripts/aufnahme-profil-figur-13-12.mjs <ordner> [figur1,figur2,...] [1920x1080,2560x1440]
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
const FIGUREN = (process.argv[3] || "camille").split(",");
const VPS = (process.argv[4] || "1920x1080,2560x1440").split(",").map((v) => v.split("x").map(Number));
mkdirSync(OUT, { recursive: true });
const dist = path.join(OUT, "_harness");
mkdirSync(dist, { recursive: true });
await build({
  entryPoints: [path.join(W, "scripts/profil-figur-harness.tsx")],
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
const html = `<!doctype html><html lang="de"><head><meta charset="utf-8"><title>harness</title><style>${fonts}</style><link rel="stylesheet" href="/_harness/profil-figur-harness.css"></head><body><div id="wurzel"></div><script type="module" src="/_harness/profil-figur-harness.js"></script></body></html>`;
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
const POSEN = ["Stand", "Lauf", "Angriff", "Treffer"];
const bericht = [];
try {
  for (const [w, h] of VPS) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, colorScheme: "dark" });
    for (const [nr, figur] of FIGUREN.entries()) {
      const page = await ctx.newPage();
      const fehler = [];
      page.on("pageerror", (e) => fehler.push(String(e)));
      await page.goto(`http://localhost:${port}/?figuren=${figur}`);
      await page.waitForFunction(() => document.title === "harness-bereit", null, { timeout: 30000 });
      const kachel = page.locator('[data-testid="spielerprofil-figur-klein"]');
      if ((await kachel.count()) === 0) { console.log(figur, "keine Kachel"); await page.close(); continue; }
      await page.waitForTimeout(800);
      if (nr === 0) await page.locator('[data-figur-spalte]').screenshot({ path: path.join(OUT, `spalte-${figur}-${w}.png`) });
      for (let r = 0; r < 3; r += 1) {
        for (const pose of POSEN) {
          const knopf = page.getByRole("button", { name: pose, exact: true });
          if (await knopf.isDisabled()) continue;
          await knopf.click();
          await page.waitForTimeout(500);
          const datei = path.join(OUT, `kachel-${w}-${figur}-r${r}-${pose}.png`);
          await kachel.screenshot({ path: datei });
          // Randprüfung: Kulisse und Beschriftung weg, dann darf kein Figurenpixel den Rand des Bildfensters berühren.
          const kbild = page.locator(".spr-fb__kbild");
          await page.addStyleTag({ content: ".spr-fb__kbild{background-image:none!important;background-color:#0b0e14!important}.spr-fb__kkul{display:none!important}" });
          const proben = [];
          for (let t = 0; t < 4; t += 1) {
            const buf = await kbild.screenshot();
            proben.push(buf.toString("base64"));
            await page.waitForTimeout(110);
          }
          const rand = await page.evaluate(async (liste) => {
            let bester = 0;
            for (const b64 of liste) {
              const bild = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob());
              const c = new OffscreenCanvas(bild.width, bild.height).getContext("2d");
              c.drawImage(bild, 0, 0);
              const d = c.getImageData(0, 0, bild.width, bild.height).data;
              let n = 0;
              const px = (x, y) => { const i = (y * bild.width + x) * 4; return Math.abs(d[i] - 11) + Math.abs(d[i + 1] - 14) + Math.abs(d[i + 2] - 20) > 24; };
              for (let x = 3; x < bild.width - 3; x += 1) { if (px(x, 3)) n += 1; if (px(x, bild.height - 4)) n += 1; }
              for (let y = 3; y < bild.height - 3; y += 1) { if (px(3, y)) n += 1; if (px(bild.width - 4, y)) n += 1; }
              bester = Math.max(bester, n);
            }
            return bester;
          }, proben);
          await page.evaluate(() => { document.querySelectorAll("style").forEach((s) => { if (s.textContent.includes("spr-fb__kbild{background-image:none")) s.remove(); }); });
          bericht.push({ w, figur, richtung: r, pose, randPixel: rand });
        }
        await page.locator(".spr-dreh").click();
      }
      if (fehler.length) console.log(figur, "FEHLER", fehler.slice(0, 2));
      await page.close();
    }
    await ctx.close();
  }
} finally {
  await browser.close();
  server.close();
}
// Die Ecken des abgerundeten Kachelrands zählen mit (2 Pixel bei 1920, 6 bis 8 bei 2560), das ist keine Figur.
const schlecht = bericht.filter((b) => b.randPixel > (b.w > 2000 ? 12 : 4));
writeFileSync(path.join(OUT, "bericht.json"), JSON.stringify(bericht, null, 1));
console.log(`geprüft ${bericht.length} Kombinationen, abgeschnitten: ${schlecht.length}`);
for (const b of schlecht.slice(0, 40)) console.log(JSON.stringify(b));
