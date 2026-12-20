// ZEITFAHREN ZOOM ZUR MAUS (19.12.): Aufnahme und Messung. Motor-Seite public/mockups/battle-mode.html (kein Dev-Server), ein Browser zugleich (flock /tmp/oly-aufnahme.lock).
// Aufruf: node scripts/aufnahme-zeitfahren-zoom-maus.mjs <ordner> [--viewport=1920x1080] [--t=20]
// Ablauf: Rennen bis Sekunde t spielen, pausieren, den Boden-Punkt unter dem Zeiger merken, mit Strg+Rad zoomen (rein, rein, raus), pruefen, dass der Punkt unter dem Zeiger bleibt,
// dann "Gefuehrte Kamera". Gibt Bilder (vorher/nach-rein/nach-raus/gefuehrt) und zoom-maus.json aus. Nur Anzeige.
import { chromium } from "playwright";
import { fileURLToPath } from "node:url";
import { existsSync, mkdirSync, createReadStream, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { sendungsrahmenAus, warteAufAnpfiff } from "./lib/arena-anpfiff.mjs";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC = path.join(WURZEL, "public");
const FEST = ["/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", "/opt/pw-browsers/chromium-1194/chrome-linux/chrome"].find(existsSync);
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".webp": "image/webp" };
const args = process.argv.slice(2);
const flag = (n, d) => { const a = args.find((x) => x.startsWith("--" + n + "=")); return a ? a.slice(n.length + 3) : d; };
const [aus] = args.filter((a) => !a.startsWith("--"));
const [VW, VH] = flag("viewport", "1920x1080").split("x").map(Number);
const T_ZIEL = Number(flag("t", "20"));
mkdirSync(aus, { recursive: true });
const server = await new Promise((resolve) => {
  const s = createServer((req, res) => {
    const url = new URL(req.url, "http://localhost"); let p = path.join(PUBLIC, decodeURIComponent(url.pathname));
    if (!p.startsWith(PUBLIC)) { res.writeHead(403); res.end(); return; }
    try { if (statSync(p).isDirectory()) p = path.join(p, "index.html"); res.writeHead(200, { "Content-Type": MIME[path.extname(p)] || "application/octet-stream" }); createReadStream(p).pipe(res); } catch { res.writeHead(404); res.end(); }
  }).listen(0, "127.0.0.1", () => resolve(s));
});
const browser = await chromium.launch({ ...(FEST ? { executablePath: FEST } : {}), args: ["--no-sandbox"] });
const protokoll = { viewport: `${VW}x${VH}`, schritte: [], konsole: [] };
try {
  const kontext = await browser.newContext({ viewport: { width: VW, height: VH } });
  const seite = await kontext.newPage();
  seite.on("pageerror", (e) => protokoll.konsole.push("pageerror: " + e.message));
  seite.on("console", (m) => { if (m.type() === "error") protokoll.konsole.push(m.text()); });
  await seite.addInitScript(() => { window.AudioContext = undefined; window.webkitAudioContext = undefined; });
  // logische Leinwand wie im Arena-Vollbild (nur Aufnahme)
  await seite.route("**/mockups/battle-mode.html*", async (r) => { const t = await (await r.fetch()).text(); await r.fulfill({ contentType: "text/html", body: t.replace('<canvas id="cv" width="1240" height="470">', `<canvas id="cv" width="${VW}" height="${VH}">`) }); });
  await seite.addInitScript((g) => { document.addEventListener("DOMContentLoaded", () => { const st = document.createElement("style"); st.textContent = `#cv{position:fixed!important;left:0!important;top:0!important;z-index:99999!important;width:${g[0]}px!important;height:${g[1]}px!important;max-width:none!important}`; document.head.appendChild(st); }); }, [VW, VH]);
  await seite.goto(`http://127.0.0.1:${server.address().port}/mockups/battle-mode.html`, { waitUntil: "domcontentloaded" });
  await seite.waitForFunction(() => window.__arena && window.__arena.setDisc, null, { timeout: 60000 });
  await seite.evaluate(() => window.__arena.setDisc("time-trial"));
  await seite.evaluate(() => document.getElementById("t2").click());
  await sendungsrahmenAus(seite, { countdown: true, finale: true, nachlauf: false });
  await seite.evaluate(() => window.__arena.zfAnsicht("iso"));
  await seite.evaluate(() => document.getElementById("play").click());
  await warteAufAnpfiff(seite);
  await seite.evaluate((g) => window.__arena.testKader({ groessen: undefined, heim: ["Draco", "Lava Golem", "Krolach", "Johanna", "Gram", "King Arlen Morgolor"], gast: ["Camille", "Xelara", "Abu-T", "Akali", "Alyssa", "Amber"] }), null);
  const tempo = () => seite.evaluate(() => (document.getElementById("spd")?.textContent || "").trim());
  const stelle = async (ziel) => { for (let i = 0; i < 6 && !(await tempo()).includes(ziel); i++) await seite.evaluate(() => document.getElementById("spd").click()); };
  await stelle("4×");
  await seite.waitForFunction((z) => window.__arena.zfProbe().rennT >= z || window.__arena.zfProbe().done, T_ZIEL, { timeout: 600000, polling: 50 });
  await seite.evaluate(() => document.getElementById("play").click());   // Pause
  await seite.waitForTimeout(400);
  const probe = () => seite.evaluate(() => window.__arena.zfIsoProbe());
  // Zeiger: im Bild rechts oben von der Mitte, wo etwas liegt
  const cvBox = await seite.locator("#cv").boundingBox();
  const mxK = VW * 0.72, myK = VH * 0.34;   // Leinwandpixel (Leinwand = Fenster)
  const px = cvBox.x + mxK * (cvBox.width / VW), py = cvBox.y + myK * (cvBox.height / VH);
  const weltUnter = (p) => { const T = p.T, c = p.kamera, ox = VW * 0.46, oy = VH * 0.56; return [c[0] + (mxK - ox) / T, c[1] + (myK - oy) / T]; };
  const wheel = (dy) => seite.evaluate(({ x, y, dy }) => { const cv = document.getElementById("cv"); cv.dispatchEvent(new WheelEvent("wheel", { clientX: x, clientY: y, deltaY: dy, ctrlKey: true, bubbles: true, cancelable: true })); }, { x: px, y: py, dy });
  const merke = async (name, bild) => {
    const p = await probe();
    const eintrag = { name, T: +p.T.toFixed(3), kamera: p.kamera.map((v) => +v.toFixed(3)), zoomF: p.zoomF, frei: p.frei, manuell: p.manuell, weltUnterZeiger: weltUnter(p).map((v) => +v.toFixed(3)) };
    protokoll.schritte.push(eintrag);
    if (bild) { await seite.mouse.move(px, py); await seite.screenshot({ path: path.join(aus, name + ".jpg"), type: "jpeg", quality: 88 }); }
    return eintrag;
  };
  const a0 = await merke("0-vorher", true);
  await wheel(-300); await wheel(-300); await seite.waitForTimeout(150);
  const a1 = await merke("1-rein", true);
  await wheel(-300); await seite.waitForTimeout(150);
  const a2 = await merke("2-noch-naeher", true);
  await wheel(+700); await seite.waitForTimeout(150);
  const a3 = await merke("3-raus", true);
  const abw = (a, b) => Math.hypot(a.weltUnterZeiger[0] - b.weltUnterZeiger[0], a.weltUnterZeiger[1] - b.weltUnterZeiger[1]);
  protokoll.abweichungWeltPunkt = { rein: abw(a0, a1), nocheinmal: abw(a1, a2), raus: abw(a2, a3) };   // in Welteinheiten, soll ~0 sein
  // Knopf "Gefuehrte Kamera"
  const kn = (await probe()).knopf; protokoll.knopf = kn;
  if (kn) { const kx = cvBox.x + (kn.x + kn.b / 2) * (cvBox.width / VW), ky = cvBox.y + (kn.y + kn.h / 2) * (cvBox.height / VH); await seite.mouse.click(kx, ky); await seite.waitForTimeout(200); }
  await merke("4-gefuehrt", true);
  // Wiederholung im laufenden Spiel: Zoom zur Maus bei Tempo 1
  await seite.evaluate(() => document.getElementById("play").click());
  await stelle("1×"); await seite.waitForTimeout(600);
  await wheel(-400); await seite.waitForTimeout(500);
  await merke("5-laufend-rein", true);
} finally { await browser.close(); server.close(); }
writeFileSync(path.join(aus, "zoom-maus.json"), JSON.stringify(protokoll, null, 1) + "\n");
console.log(JSON.stringify(protokoll.abweichungWeltPunkt), JSON.stringify(protokoll.konsole.slice(0, 5)));
for (const s of protokoll.schritte) console.log(s.name, "T", s.T, "zoomF", s.zoomF, "frei", s.frei, "unter Zeiger", s.weltUnterZeiger.join(","));
