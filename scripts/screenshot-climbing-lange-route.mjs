// Aufnahmen der langen Climbing-Route (30.11., docs/design/climbing-lange-route-30-11.md): Anfang, jedes der drei Gebiete, die Seilbruecke,
// das Abseilen und das Ziel, bei 1920x1080 und 2560x1440, mit der Regie-Kamera (folgt der Spitze).
// Die Arena ist dieselbe Engine-Datei wie im Spiel (public/mockups/battle-mode.engine.js), serviert von einem lokalen Server; der Kader ist
// der Umschlag der Kader-Familie (wie scripts/miss-spieldauer-gebucht.mjs). Immer unter `flock /tmp/oly-aufnahme.lock` starten.
//
// Aufruf: node scripts/screenshot-climbing-lange-route.mjs [ausgabeOrdner] [--k=6] [--saat=1] [--breiten=1920,2560] [--route=lang|kurz] [--zeiten=s,s,...]
import { chromium } from "playwright";
import { fileURLToPath } from "node:url";
import { existsSync, mkdirSync, readFileSync, writeFileSync, createReadStream, statSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC = path.join(WURZEL, "public");
const FEST = ["/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", "/opt/pw-browsers/chromium-1194/chrome-linux/chrome"].find(existsSync);
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png",
  ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".webp": "image/webp", ".woff2": "font/woff2", ".ttf": "font/ttf", ".mp3": "audio/mpeg", ".wav": "audio/wav", ".ogg": "audio/ogg" };

const args = process.argv.slice(2);
const flag = (n, d) => { const a = args.find((x) => x.startsWith("--" + n + "=")); return a ? a.slice(n.length + 3) : d; };
const ORDNER = path.resolve(args.find((a) => !a.startsWith("--")) || path.join(WURZEL, "docs/design/climbing-lange-route-30-11"));
const K = Number(flag("k", "6"));
const SAAT = Number(flag("saat", "1"));
const BREITEN = flag("breiten", "1920,2560").split(",").map(Number);
const ROUTE = flag("route", "lang");
const ZEITEN = flag("zeiten", "0.5,20,35,50,70,95,125,150,175,200,230").split(",").map(Number);
mkdirSync(ORDNER, { recursive: true });

const server = await new Promise((res) => {
  const s = createServer((req, rsp) => {
    const u = new URL(req.url, "http://localhost");
    let p = path.join(PUBLIC, decodeURIComponent(u.pathname));
    if (!p.startsWith(PUBLIC + path.sep)) { rsp.writeHead(403); rsp.end(); return; }
    try { if (statSync(p).isDirectory()) p = path.join(p, "index.html"); rsp.writeHead(200, { "Content-Type": MIME[path.extname(p)] || "application/octet-stream" }); createReadStream(p).pipe(rsp); }
    catch { rsp.writeHead(404); rsp.end("nicht gefunden"); }
  });
  s.listen(0, "127.0.0.1", () => res(s));
});
const familie = JSON.parse(readFileSync(path.join(WURZEL, "data/generated/kaderfamilie-live-save.json"), "utf8"));
const v = familie.varianten;
const heim = v[0].heim.slice(0, K), gast = v[0].gast.slice(0, K);
const browser = await chromium.launch({ ...(FEST ? { executablePath: FEST } : {}), args: ["--no-sandbox"] });
try {
  for (const breite of BREITEN) {
    const hoehe = Math.round((breite * 9) / 16);
    const seite = await browser.newPage({ viewport: { width: breite, height: hoehe } });
    const fehler = [];
    seite.on("pageerror", (e) => fehler.push(String(e)));
    await seite.addInitScript(({ heim, gast, saat }) => {
      window.AudioContext = undefined; window.webkitAudioContext = undefined;
      window.__olyArenaKader = { seedByDisciplineId: { climbing: saat }, heim, gast };
    }, { heim, gast, saat: SAAT });
    await seite.goto(`http://127.0.0.1:${server.address().port}/mockups/battle-mode.html`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.__arena && window.__arena.setDisc && window.__arena.sondenLauf, null, { timeout: 90000 });
    await seite.evaluate((route) => {
      const A = window.__arena;
      A.anpfiffCountdown && A.anpfiffCountdown(false); A.endstandNachlauf && A.endstandNachlauf(false); A.figurenWarten && A.figurenWarten(false);
      A.climbingRoute(route);
      A.setDisc("climbing");
    }, ROUTE);
    await seite.click("#t2").catch(() => {});
    await seite.waitForTimeout(1500);
    // Vollbild (Taste F wie im Spiel): die Arena fuellt das Fenster, wie in der App
    await seite.locator("#cv").scrollIntoViewIfNeeded().catch(() => {});
    await seite.keyboard.press("f").catch(() => {});
    await seite.waitForTimeout(1200);
    console.log("Vollbild:", await seite.evaluate(() => !!document.fullscreenElement));
    let jetzt = 0;
    for (const z of ZEITEN) {
      const ticks = Math.max(0, Math.round((z - jetzt) * 60));
      const st = await seite.evaluate((n) => { const A = window.__arena; const out = []; let rest = n; while (rest > 0) { const b = Math.min(rest, 120); A.sondenLauf(b); rest -= b; if (A.vorbei()) break; } return { vorbei: A.vorbei(), phase: (document.getElementById("phase") || {}).textContent, uhr: (document.getElementById("clock") || {}).textContent }; }, ticks);
      jetzt = z;
      await seite.waitForTimeout(150);
      const datei = path.join(ORDNER, `${ROUTE}-k${K}-${breite}-${String(Math.round(z)).padStart(3, "0")}s.jpg`);
      // Die Leinwand allein (Welt, Kamera, Marken, Inset) -- das DOM-HUD liegt in der Seite darueber und steht auf dem Seitenbild
      const url = await seite.evaluate(() => document.getElementById("cv").toDataURL("image/jpeg", 0.88));
      writeFileSync(datei.replace(".jpg", "-leinwand.jpg"), Buffer.from(url.split(",")[1], "base64"));
      await seite.screenshot({ path: datei, type: "jpeg", quality: 82 });
      console.log(breite, z + " s", JSON.stringify(st), path.basename(datei));
      if (st.vorbei) break;
    }
    if (fehler.length) console.log("Seitenfehler:", fehler.slice(0, 5));
    await seite.close();
  }
} finally { await browser.close(); server.close(); }
