// Aufnahmen der PixelLab-Kulissen vom 07.12. (docs/design/pixellab-kulissen-07-12.md): Climbing (lange Route, Gebiete Canyon/Eisfall/Halle
// mit Seilbruecken und Abseilstellen) und Takeshi (Kurs weit, Burghof) aus der Motor-Seite public/mockups/battle-mode.html, dieselbe
// Engine-Datei wie im Spiel. Je Zeitpunkt die Leinwand allein (-leinwand.jpg) und das Arena-Feld samt HUD der Motor-Seite, in der
// Pixeldichte, die das Feld in der App bei 1920 bzw. 2560 Fensterbreite hat.
// Immer unter `flock -w 1800 /tmp/oly-aufnahme.lock timeout 1800 ...` starten (ein Browser zugleich).
//
// Aufruf: node scripts/screenshot-kulissen-07-12.mjs <climbing|takeshis-castle> <ausgabeOrdner> [--breiten=1920,2560] [--zeiten=s,s,...] [--k=6] [--saat=1] [--vorsatz=name]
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
const frei = args.filter((a) => !a.startsWith("--"));
const DISZ = frei[0] || "climbing";
const ORDNER = path.resolve(frei[1] || path.join(WURZEL, "docs/design/pixellab-kulissen-07-12"));
const K = Number(flag("k", "6")), SAAT = Number(flag("saat", "1"));
const BREITEN = flag("breiten", "1920,2560").split(",").map(Number);
const ZEITEN = flag("zeiten", DISZ === "climbing" ? "2,34,46,58,78,94,110,122,134" : "4,40,60,80,100,120,150,190").split(",").map(Number);
const VORSATZ = flag("vorsatz", DISZ === "climbing" ? "climbing" : "takeshi");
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
const v = JSON.parse(readFileSync(path.join(WURZEL, "data/generated/kaderfamilie-live-save.json"), "utf8")).varianten;
const browser = await chromium.launch({ ...(FEST ? { executablePath: FEST } : {}), args: ["--no-sandbox"] });
try {
  for (const breite of BREITEN) {
    const hoehe = Math.round((breite * 9) / 16);
    const seite = await browser.newPage({ viewport: { width: breite, height: hoehe }, deviceScaleFactor: Math.round((breite / 938) * 100) / 100 });   // das Feld ist auf der Motor-Seite 938 CSS-Pixel breit: so hat es die Pixeldichte der App bei dieser Fensterbreite
    const fehler = [];
    seite.on("pageerror", (e) => fehler.push(String(e)));
    await seite.addInitScript(({ heim, gast, saat, d }) => {
      window.AudioContext = undefined; window.webkitAudioContext = undefined;
      window.__olyArenaKader = { seedByDisciplineId: { [d]: saat }, heim, gast };
    }, { heim: v[0].heim.slice(0, K), gast: v[0].gast.slice(0, K), saat: SAAT, d: DISZ });
    await seite.goto(`http://127.0.0.1:${server.address().port}/mockups/battle-mode.html`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.__arena && window.__arena.setDisc && window.__arena.sondenLauf, null, { timeout: 90000 });
    await seite.evaluate(({ d, pod }) => {
      const A = window.__arena;
      A.anpfiffCountdown && A.anpfiffCountdown(false); A.endstandNachlauf && A.endstandNachlauf(false); A.figurenWarten && A.figurenWarten(false);
      if (d === "climbing") A.climbingRoute("lang"); else { A.takeshiKurs("weit"); A.bahnPodAnzeigen(d, pod); }
      A.setDisc(d);
    }, { d: DISZ, pod: { teams: [[v[0].heimName, v[0].heim], [v[0].gastName, v[0].gast], [v[1].heimName, v[1].heim], [v[1].gastName, v[1].gast]].map(([name, kader]) => ({ name, kader })), k: K, saat: 4242, aufstellung: null } });
    await seite.click("#t2").catch(() => {});
    await seite.waitForTimeout(2500);
    await seite.locator("#cv").scrollIntoViewIfNeeded().catch(() => {});
    await seite.keyboard.press("f").catch(() => {});
    await seite.waitForTimeout(1500);
    let jetzt = 0;
    for (const z of ZEITEN) {
      const ticks = Math.max(0, Math.round((z - jetzt) * 60));
      const st = await seite.evaluate((n) => { const A = window.__arena; let rest = n; while (rest > 0) { const b = Math.min(rest, 120); A.sondenLauf(b); rest -= b; if (A.vorbei()) break; } return { vorbei: A.vorbei() }; }, ticks);
      jetzt = z;
      await seite.waitForTimeout(700);
      const datei = path.join(ORDNER, `${VORSATZ}-${breite}-${String(Math.round(z)).padStart(3, "0")}s.jpg`);
      const voll = await seite.evaluate(() => !!document.fullscreenElement);
      // Die Leinwand allein (Welt, Kamera, Marken im Bild) -- bei Climbing liegt auf der Motor-Seite die Vorstellungstafel ueber dem Feld
      const url = await seite.evaluate(() => document.getElementById("cv").toDataURL("image/jpeg", 0.9));
      writeFileSync(datei.replace(".jpg", "-leinwand.jpg"), Buffer.from(url.split(",")[1], "base64"));
      if (voll) await seite.screenshot({ path: datei, type: "jpeg", quality: 86 });
      else await seite.locator("#cv").screenshot({ path: datei, type: "jpeg", quality: 86 });
      console.log(breite, z + " s", JSON.stringify(st), voll ? "Vollbild" : "Feld", path.basename(datei));
      if (st.vorbei) break;
    }
    if (fehler.length) console.log("Seitenfehler:", fehler.slice(0, 5));
    await seite.close();
  }
} finally { await browser.close(); server.close(); }
