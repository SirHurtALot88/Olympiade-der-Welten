// SICHTPRUEFUNG BUEHNE MEHR INHALT (29.11., docs/design/buehne-mehr-inhalt-29-11.md): Bildfolgen der Motor-Seite
// public/mockups/battle-mode.html (kein Dev-Server) fuer Showcase, Wettessen und Speed-Schach: Block 1 (nach `--start` Sim-s), der
// Wechsel (Zwischenstand-Pause vor Block 2 bzw. Partie 2), der Beginn des naechsten Blocks und das Ende. Die Simulation laeuft ueber
// window.__arena.sondenLauf() (Sechzigstel bei Tempo 1x, danach gezeichnet). Je Bild die Sonde window.__arena.buehneLaufStand() als JSON daneben.
//
// Aufruf (unter flock /tmp/oly-aufnahme.lock, ein Browser zugleich):
//   node scripts/screenshot-buehne-mehr-inhalt.mjs <ordner> <praefix> <disziplin> [--viewport=1920x1080] [--start=12]
//        [--nur-wechsel] [--regel=alt|neu] [--k=2..6] [--dauer=alt|neu]
//   (30.11., Dauer nach Kadergroesse: --k setzt die Kadergroesse, --dauer den Hebel `dauerBloecke`; auch fuer Eiskunstlauf, Fechten, Tennis)
import { chromium } from "playwright";
import { fileURLToPath } from "node:url";
import { existsSync, mkdirSync, createReadStream, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { sendungsrahmenAus, warteAufAnpfiff } from "./lib/arena-anpfiff.mjs";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC = path.join(WURZEL, "public");
const FEST = ["/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", "/opt/pw-browsers/chromium-1194/chrome-linux/chrome"].find(existsSync);
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".svg": "image/svg+xml", ".webp": "image/webp",
  ".mp3": "audio/mpeg", ".wav": "audio/wav", ".ogg": "audio/ogg", ".woff2": "font/woff2", ".ttf": "font/ttf" };
const args = process.argv.slice(2);
const flag = (n, d) => { const a = args.find((x) => x.startsWith("--" + n + "=")); return a ? a.slice(n.length + 3) : d; };
const [aus, praefix, disziplin] = args.filter((a) => !a.startsWith("--"));
if (!aus || !praefix || !disziplin) { console.error("Nutzung: screenshot-buehne-mehr-inhalt.mjs <ordner> <praefix> <disziplin> [--viewport= --start= --nur-wechsel --regel=]"); process.exit(1); }
const [VW, VH] = flag("viewport", "1920x1080").split("x").map(Number);
const START = Number(flag("start", 12));
const NUR_WECHSEL = args.includes("--nur-wechsel");
const REGEL = flag("regel", null);
const K = Number(flag("k", 0)) || null;
const DAUER = flag("dauer", null);
mkdirSync(aus, { recursive: true });

const server = await new Promise((resolve) => {
  const s = createServer((req, res) => {
    const url = new URL(req.url, "http://localhost");
    let p = path.join(PUBLIC, decodeURIComponent(url.pathname));
    if (!p.startsWith(PUBLIC)) { res.writeHead(403); res.end(); return; }
    try {
      if (statSync(p).isDirectory()) p = path.join(p, "index.html");
      res.writeHead(200, { "Content-Type": MIME[path.extname(p)] || "application/octet-stream" });
      createReadStream(p).pipe(res);
    } catch { res.writeHead(404); res.end(); }
  }).listen(0, "127.0.0.1", () => resolve(s));
});

const browser = await chromium.launch({ ...(FEST ? { executablePath: FEST } : {}), args: ["--no-sandbox"] });
const protokoll = { disziplin, viewport: `${VW}x${VH}`, regel: REGEL, k: K, dauer: DAUER, bilder: [], fehler: [] };
try {
  const seite = await browser.newPage({ viewport: { width: VW, height: VH } });
  seite.on("pageerror", (e) => protokoll.fehler.push(String(e).slice(0, 300)));
  await seite.addInitScript(() => { window.AudioContext = undefined; window.webkitAudioContext = undefined; });
  await seite.goto(`http://127.0.0.1:${server.address().port}/mockups/battle-mode.html`, { waitUntil: "domcontentloaded" });
  await seite.waitForFunction(() => window.__arena && window.__arena.setDisc && window.__arena.buehneLaufStand, null, { timeout: 90000 });
  if (REGEL) await seite.evaluate((r) => window.__arena.buehneInhalt(r), REGEL);
  if (DAUER) await seite.evaluate((r) => window.__arena.dauerBloecke(r), DAUER);
  // Deterministisch statt Wanduhr: window.__arena.sondenLauf(n) fuehrt genau das aus, was loop() je Sechzigstel bei Tempo 1x tut,
  // und zeichnet danach. So haengen die Bilder nicht an der Bildrate des (geteilten) Rechners.
  await seite.evaluate(({ d, k }) => { const A = window.__arena; A.endstandNachlauf && A.endstandNachlauf(false); A.anpfiffCountdown && A.anpfiffCountdown(false);
    window.__olyArenaKader = window.__olyArenaKader || {}; A.setDisc(d); if (k && A.buehneJeSeiteQa) A.buehneJeSeiteQa(k); document.getElementById("t2").click(); }, { d: disziplin, k: K });
  // Anpfiff wie in der App (die Vorstellungstafel verschwindet), dann sofort Pause: ab hier fuehrt sondenLauf() die Zeit.
  await sendungsrahmenAus(seite, { countdown: true, finale: true, nachlauf: false });
  await seite.evaluate(() => document.getElementById("play").click());
  await warteAufAnpfiff(seite, { timeout: 120000 });
  await seite.evaluate(() => document.getElementById("play").click());
  const stand = () => seite.evaluate(() => window.__arena.buehneLaufStand());
  const lauf = (n) => seite.evaluate((n) => window.__arena.sondenLauf(n), n);
  const bild = async (name) => {
    await seite.waitForTimeout(150);
    await seite.screenshot({ path: path.join(aus, `${praefix}-${name}.jpg`), type: "jpeg", quality: 80 });
    const st = await stand();
    protokoll.bilder.push({ name: `${praefix}-${name}.jpg`, t: +st.t.toFixed(2), pause: st.pause, zwischenstand: st.zwischenstand, zeiger: st.zeiger, laenge: st.laenge });
  };
  const bis = async (pred, arg, max = 60 * 900) => {
    for (let i = 0; i < max; i += 6) { if (await seite.evaluate(pred, arg)) return true; await lauf(6); }
    return false;
  };
  if (!NUR_WECHSEL) {
    await bis((z) => { const s = window.__arena.buehneLaufStand(); return s.t >= z || s.done; }, START);
    for (let i = 0; i < 3; i++) { await bild(`block1-${i}`); await lauf(42); }
  }
  const g = await stand();
  if (g.grenzen.length) {
    await bis(() => { const s = window.__arena.buehneLaufStand(); return s.pause || s.done; });
    await lauf(24);
    await bild("wechsel-0");
    await lauf(72);
    await bild("wechsel-1");
    await bis(() => !window.__arena.buehneLaufStand().pause);
    await lauf(90);
    await bild("block2-0");
  }
  if (!NUR_WECHSEL) {
    await bis(() => window.__arena.buehneLaufStand().done);
    protokoll.dauerSim = +(await stand()).t.toFixed(1);
    await lauf(60 * 4);
    await bild("ende");
  }
} finally {
  await browser.close(); server.close();
}
writeFileSync(path.join(aus, `${praefix}.json`), JSON.stringify(protokoll, null, 1) + "\n");
console.log(JSON.stringify(protokoll.bilder.map((b) => [b.name, b.t, b.pause, b.zwischenstand && b.zwischenstand.titel])), protokoll.fehler.length ? "FEHLER " + protokoll.fehler.join(" | ") : "");
