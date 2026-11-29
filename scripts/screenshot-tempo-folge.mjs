// Bildfolge je Disziplin bei Tempo 1x (Sichtpruefung Punkt y, 28.11.): sechs Canvas-Bilder im festen
// Wandzeit-Abstand, ab `--start` Sekunden nach dem Anpfiff. Vorher/Nachher-Vergleich ueber
// `--engine-alt=<datei>` (ersetzt battle-mode.engine.js beim Laden, z.B. `git show HEAD:...`).
//
// Aufruf: node scripts/screenshot-tempo-folge.mjs <disziplin> <ausgabeordner> [--start=10] [--abstand=500]
//         [--bilder=6] [--engine-alt=datei] [--pod] [--viewport=1920x1080] [--praefix=name]
// --pod (29.11.): Staffel/Takeshi als Vierer-Pod bzw. der Battlefield-Pod mit der Kader-Familie (so zeigt die App sie am Spieltag).
// Ergebnis: <ausgabeordner>/<disziplin>-NN.jpg (Einzelbilder, 1920x1080-Fenster, nur der Canvas).
import { chromium } from "playwright";
import { fileURLToPath } from "node:url";
import { existsSync, mkdirSync, readFileSync, createReadStream, statSync } from "node:fs";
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
const flag = (n, d) => { const a = args.find((x) => x.startsWith("--" + n + "=")); return a ? a.split("=")[1] : d; };
const pos = args.filter((a) => !a.startsWith("--"));
const [disziplin, aus] = pos;
if (!disziplin || !aus) { console.error("Nutzung: screenshot-tempo-folge.mjs <disziplin> <ordner> [--start= --abstand= --bilder= --engine-alt=]"); process.exit(1); }
const START = Number(flag("start", 10)), ABSTAND = Number(flag("abstand", 500)), BILDER = Number(flag("bilder", 6));
const ALT = flag("engine-alt", null);
const POD = args.includes("--pod");
const [VW, VH] = flag("viewport", "1920x1080").split("x").map(Number);
const PRAEFIX = flag("praefix", null);
function ladePodKader() {
  const v = JSON.parse(readFileSync(path.join(PUBLIC, "..", "data/generated/kaderfamilie-live-save.json"), "utf8")).varianten;
  return [{ name: v[0].heimName, kader: v[0].heim }, { name: v[0].gastName, kader: v[0].gast },
    { name: v[1].heimName, kader: v[1].heim }, { name: v[1].gastName, kader: v[1].gast }];
}
mkdirSync(aus, { recursive: true });

const server = await new Promise((resolve) => {
  const s = createServer((req, res) => {
    const url = new URL(req.url, "http://localhost");
    let p = path.join(PUBLIC, decodeURIComponent(url.pathname));
    if (!p.startsWith(PUBLIC)) { res.writeHead(403); res.end(); return; }
    try {
      if (statSync(p).isDirectory()) p = path.join(p, "index.html");
      res.writeHead(200, { "Content-Type": MIME[path.extname(p)] || "application/octet-stream" });
      if (ALT && p.endsWith("battle-mode.engine.js")) res.end(readFileSync(ALT)); else createReadStream(p).pipe(res);
    } catch { res.writeHead(404); res.end(); }
  }).listen(0, "127.0.0.1", () => resolve(s));
});
const browser = await chromium.launch({ ...(FEST ? { executablePath: FEST } : {}), args: ["--no-sandbox"] });
try {
  const seite = await browser.newPage({ viewport: { width: VW, height: VH } });
  await seite.goto(`http://127.0.0.1:${server.address().port}/mockups/battle-mode.html`, { waitUntil: "domcontentloaded" });
  await seite.waitForFunction(() => window.__arena && window.__arena.setDisc, null, { timeout: 60000 });
  if (POD) await seite.evaluate(({ d, teams }) => {
    const A = window.__arena;
    if (d === "battlefield") A.battlefieldPodAnzeigen({ teams, saat: 1 }); else A.bahnPodAnzeigen(d, { teams, saat: 1 });
  }, { d: disziplin, teams: ladePodKader() });
  await seite.evaluate((d) => window.__arena.setDisc(d), disziplin);
  await seite.evaluate(() => document.getElementById("t2").click());
  await sendungsrahmenAus(seite, { countdown: true, finale: true, nachlauf: false });
  await seite.evaluate(() => document.getElementById("play").click());
  await warteAufAnpfiff(seite);
  await seite.waitForTimeout(START * 1000);
  const cv = await seite.$("#cv");
  for (let i = 0; i < BILDER; i++) {
    const t0 = Date.now();
    await cv.screenshot({ path: path.join(aus, `${PRAEFIX || disziplin}-${String(i).padStart(2, "0")}.jpg`), type: "jpeg", quality: 82 });
    const rest = ABSTAND - (Date.now() - t0);
    if (rest > 0) await seite.waitForTimeout(rest);
  }
  console.log("Bilder:", BILDER, "->", aus);
} finally { await browser.close(); server.close(); }
