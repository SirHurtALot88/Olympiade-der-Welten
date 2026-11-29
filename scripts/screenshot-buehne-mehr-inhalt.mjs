// SICHTPRUEFUNG BUEHNE MEHR INHALT (29.11., docs/design/buehne-mehr-inhalt-29-11.md): Bildfolgen der Motor-Seite
// public/mockups/battle-mode.html (kein Dev-Server) fuer Showcase, Wettessen und Speed-Schach: Block 1 (nach `--start` Sim-s), der
// Wechsel (Zwischenstand-Pause vor Block 2 bzw. Partie 2), der Beginn des naechsten Blocks und das Ende. Zwischen den Punkten laeuft
// das Spiel auf 4x vor, aufgenommen wird bei 1x. Je Bild die Sonde window.__arena.buehneLaufStand() als JSON daneben.
//
// Aufruf (unter flock /tmp/oly-aufnahme.lock, ein Browser zugleich):
//   node scripts/screenshot-buehne-mehr-inhalt.mjs <ordner> <praefix> <disziplin> [--viewport=1920x1080] [--start=12]
//        [--nur-wechsel] [--regel=alt|neu]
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
const protokoll = { disziplin, viewport: `${VW}x${VH}`, regel: REGEL, bilder: [], fehler: [] };
try {
  const seite = await browser.newPage({ viewport: { width: VW, height: VH } });
  seite.on("pageerror", (e) => protokoll.fehler.push(String(e).slice(0, 300)));
  await seite.addInitScript(() => { window.AudioContext = undefined; window.webkitAudioContext = undefined; });
  await seite.goto(`http://127.0.0.1:${server.address().port}/mockups/battle-mode.html`, { waitUntil: "domcontentloaded" });
  await seite.waitForFunction(() => window.__arena && window.__arena.setDisc && window.__arena.buehneLaufStand, null, { timeout: 90000 });
  if (REGEL) await seite.evaluate((r) => window.__arena.buehneInhalt(r), REGEL);
  await seite.evaluate((d) => window.__arena.setDisc(d), disziplin);
  await seite.evaluate(() => document.getElementById("t2").click());
  await sendungsrahmenAus(seite, { countdown: true, finale: true, nachlauf: false });
  await seite.evaluate(() => document.getElementById("play").click());
  await warteAufAnpfiff(seite);
  const tempo = () => seite.evaluate(() => (document.getElementById("spd")?.textContent || "").trim());
  const stelle = async (ziel) => { for (let i = 0; i < 6 && !(await tempo()).includes(ziel); i++) await seite.evaluate(() => document.getElementById("spd").click()); };
  const stand = () => seite.evaluate(() => window.__arena.buehneLaufStand());
  const bild = async (name) => {
    await seite.screenshot({ path: path.join(aus, `${praefix}-${name}.jpg`), type: "jpeg", quality: 80 });
    const st = await stand();
    protokoll.bilder.push({ name: `${praefix}-${name}.jpg`, t: +st.t.toFixed(2), pause: st.pause, zwischenstand: st.zwischenstand, zeiger: st.zeiger, laenge: st.laenge });
  };
  const bisT = async (t) => {
    const jetzt = (await stand()).t;
    if (t - jetzt > 2) {
      await stelle("4×");
      await seite.waitForFunction((z) => { const s = window.__arena.buehneLaufStand(); return s.t >= z || s.done; }, t - 1, { timeout: 600000, polling: 50 });
      await stelle("1×");
    }
    await seite.waitForFunction((z) => { const s = window.__arena.buehneLaufStand(); return s.t >= z || s.done; }, t, { timeout: 600000, polling: 50 });
  };
  if (!NUR_WECHSEL) {
    await bisT(START);
    for (let i = 0; i < 3; i++) { await bild(`block1-${i}`); await seite.waitForTimeout(700); }
  }
  // Der erste Wechsel: bis kurz vor der Pause vorspulen, dann bei 1x auf die Pause warten.
  const g = await stand();
  if (g.grenzen.length) {
    await stelle("4×");
    await seite.waitForFunction((zi) => { const s = window.__arena.buehneLaufStand(); return s.zeiger >= zi - 2 || s.pause || s.done; }, g.grenzen[0], { timeout: 600000, polling: 30 });
    await stelle("1×");
    await seite.waitForFunction(() => { const s = window.__arena.buehneLaufStand(); return s.pause || s.done; }, null, { timeout: 600000, polling: 30 });
    await seite.waitForTimeout(400);
    await bild("wechsel-0");
    await seite.waitForTimeout(1200);
    await bild("wechsel-1");
    await seite.waitForFunction(() => !window.__arena.buehneLaufStand().pause, null, { timeout: 60000, polling: 30 });
    await seite.waitForTimeout(1500);
    await bild("block2-0");
  }
  if (!NUR_WECHSEL) {
    await stelle("4×");
    await seite.waitForFunction(() => window.__arena.buehneLaufStand().done, null, { timeout: 900000, polling: 100 });
    await seite.waitForTimeout(4500);
    await bild("ende");
    protokoll.dauerSim = +(await stand()).t.toFixed(1);
  }
} finally {
  await browser.close(); server.close();
}
writeFileSync(path.join(aus, `${praefix}.json`), JSON.stringify(protokoll, null, 1) + "\n");
console.log(JSON.stringify(protokoll.bilder.map((b) => [b.name, b.t, b.pause, b.zwischenstand && b.zwischenstand.titel])), protokoll.fehler.length ? "FEHLER " + protokoll.fehler.join(" | ") : "");
