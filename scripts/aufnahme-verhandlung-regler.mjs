// Sichtprüfung Verhandlung mit Reglern (21.12.) per HARNESS (Kasten Angebot):
//   flock /tmp/oly-aufnahme.lock node scripts/aufnahme-verhandlung-regler.mjs <ordner> [1920x1080,2560x1440]
import { build } from "esbuild";
import { chromium } from "playwright";
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const W = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.resolve(process.argv[2] || "/tmp/verhandlung-regler");
const VPS = (process.argv[3] || "1920x1080,2560x1440").split(",").map((v) => v.split("x").map(Number));
mkdirSync(OUT, { recursive: true });
const dist = path.join(OUT, "_harness");
mkdirSync(dist, { recursive: true });
await build({
  entryPoints: [path.join(W, "scripts/verhandlung-regler-harness.tsx")],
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
const html = `<!doctype html><html lang="de"><head><meta charset="utf-8"><title>harness</title><style>${fonts}</style><link rel="stylesheet" href="/_harness/verhandlung-regler-harness.css"></head><body><div id="wurzel"></div><script type="module" src="/_harness/verhandlung-regler-harness.js"></script></body></html>`;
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
    page.on("pageerror", (e) => fehler.push(String(e)));
    page.on("console", (m) => { if (m.type() === "error") fehler.push(m.text()); });
    const kasten = () => page.locator(".spr-angebot").first();
    const knipse = async (name) => { await page.waitForTimeout(250); await kasten().screenshot({ path: path.join(OUT, `${name}-${w}.png`) }); await page.screenshot({ path: path.join(OUT, `${name}-seite-${w}.png`) }); };
    const oeffne = async (modus) => { await page.goto(`http://localhost:${port}/?modus=${modus}`); await page.waitForFunction(() => document.title === "harness-bereit", null, { timeout: 90000 }); await page.waitForTimeout(400); };
    await oeffne("vorschlag");
    await knipse("01-vorschlag");
    // Regler schieben: Gesamtpreis herunter, 4 Raten, nichts sofort (Chris' Beispiel: 60 in 4 Raten gegen 70 sofort).
    const setze = async (testId, wert) => page.getByTestId(testId).locator("input[type=range]").evaluate((el, w) => { const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set; set.call(el, String(w)); el.dispatchEvent(new Event("input", { bubbles: true })); }, wert);
    await setze("spielerprofil-angebot-regler-gesamt", 60);
    await setze("spielerprofil-angebot-regler-raten", 4);
    await page.waitForTimeout(200);
    await setze("spielerprofil-angebot-regler-sofort", 0);
    await knipse("02-regler-verschoben-60-in-4-raten");
    await oeffne("gegenangebot");
    await knipse("03-gegenangebot");
    await oeffne("letztes");
    await knipse("04-letztes-angebot");
    await oeffne("gescheitert");
    await knipse("05-gescheitert-gesperrt");
    // S1 und S2 (21.12.): Spieler im Kasten (Gehalt, Handgeld, Paket), Vorliebe des Klubs als Satz, zweite Runde mit beweglichem Gegenangebot.
    await oeffne("paket");
    await knipse("06-paket-und-vorliebe-geld-jetzt");
    await oeffne("paket-rot");
    await setze("spielerprofil-angebot-regler-raten", 3);
    await page.waitForTimeout(200);
    await setze("spielerprofil-angebot-regler-sofort", 30);
    await knipse("07-paket-rot-kasse-und-gehalt-reichen-nicht");
    await oeffne("spielraum-runde2");
    await knipse("08-runde-2-gegenangebot-naeher-dran");
    // S3 (21.12.): Interessen der Gegenseite (Mitbieter, Rivale, Wechselwunsch) und ohne Handgeld bei Kauf mit Ablöse.
    await oeffne("interessen");
    await knipse("09-interessen-mitbieter-und-rivale");
    await oeffne("interessen-gegenangebot");
    await knipse("10-gegenangebot-mit-verweis");
    await oeffne("interessen-wechsel");
    await knipse("11-wechselwunsch-und-veteran");
    // S5 (21.12.): der Spieler redet nach der Klub-Einigung mit (Rollen wie im FM), Gegenforderung, Einigung mit Rolle, Nein.
    await oeffne("gespraech-offen");
    await knipse("12-spielergespraech-offen-rollen");
    await page.getByTestId("spielerprofil-gespraech-rolle-star").click();
    await knipse("13-rolle-star-gewaehlt");
    await oeffne("gespraech-gegen");
    await knipse("14-spieler-gegenforderung");
    await oeffne("gespraech-einig");
    await knipse("15-einigung-mit-rolle");
    await oeffne("gespraech-nein");
    await knipse("16-spieler-sagt-nein");
    // S7/S8 (21.12.): Klauseln im Klub-Angebot, Ausstiegsklausel des Spielers, seine Forderung im Gespraech.
    await oeffne("klauseln");
    await setze("spielerprofil-angebot-regler-weiterverkauf", 15);
    await setze("spielerprofil-angebot-regler-bonus-einsaetze", 10);
    await page.waitForTimeout(200);
    await setze("spielerprofil-angebot-regler-bonus-betrag", 2);
    await page.waitForTimeout(600);
    await knipse("17-klauseln-weiterverkauf-und-bonus");
    await oeffne("ausstieg");
    await knipse("18-ausstiegsklausel-ziehen");
    await oeffne("forderung-ausstieg");
    await knipse("19-forderung-ausstiegsklausel-abgelehnt");
    await page.getByTestId("spielerprofil-gespraech-forderung-schalter").click();
    await knipse("20-forderung-ausstiegsklausel-gewaehrt");
    await oeffne("forderung-praemie");
    await page.getByTestId("spielerprofil-gespraech-forderung-schalter").click();
    await knipse("21-forderung-einsatzpraemie-gewaehrt");
    await oeffne("forderung-einig");
    await knipse("22-einigung-mit-ausstiegsklausel");
    bericht.push({ w, h, fehler });
    await ctx.close();
  }
} finally {
  writeFileSync(path.join(OUT, "bericht.json"), JSON.stringify(bericht, null, 1));
  await browser.close();
  server.close();
}
console.log(JSON.stringify(bericht));
