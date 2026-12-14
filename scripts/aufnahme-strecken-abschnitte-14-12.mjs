// (14.12.: --kulisse=<Karte> pinnt die Kulisse, damit das Gebiet wie im Spiel gewaehlt wird)
// STRECKEN-ABSCHNITTE S1 (14.12.): Aufnahme der Rundfahrt-Etappe 1 mit groesserer Karte und breitem Start; --art=feld|zf --gebiet=frostpass|wuestenpfad|moorwald|hoellenschlund --abschnitte=1|0 --zeiten=0.5,20 (Rennzeit in Sim-s)
// Abgeleitet von aufnahme-zeitfahren-hoehen-13-12.mjs. SICHTPRUEFUNG ZEITFAHREN ISO (12.12., docs/design/zeitfahren-iso-bauplan-12-12.md): Bildfolgen der Motor-Seite public/mockups/battle-mode.html
// (kein Dev-Server) an festen RENNZEITEN (Sim-Sekunden). Nur Figuren mit echter PixelLab-Figur (window.__arena.testKader).
// Aufruf (unter flock /tmp/oly-aufnahme.lock, ein Browser zugleich):
//   node scripts/aufnahme-zeitfahren-iso.mjs <ordner> <praefix> [--bruecke=1 (nimmt die Leinwand, sobald ein Laeufer auf der Bruecke steht)] [--viewport=1920x1080] [--zeiten=1,10,30] [--ansicht=iso|seite] [--aktion=<name>]
import { chromium } from "playwright";
import { fileURLToPath } from "node:url";
import { existsSync, mkdirSync, readFileSync, createReadStream, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { sendungsrahmenAus, warteAufAnpfiff } from "./lib/arena-anpfiff.mjs";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC = path.join(WURZEL, "public");
const FEST = ["/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", "/opt/pw-browsers/chromium-1194/chrome-linux/chrome"].find(existsSync);
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".svg": "image/svg+xml", ".webp": "image/webp", ".woff2": "font/woff2", ".ttf": "font/ttf" };
const args = process.argv.slice(2);
const flag = (n, d) => { const a = args.find((x) => x.startsWith("--" + n + "=")); return a ? a.slice(n.length + 3) : d; };
const [aus, praefix] = args.filter((a) => !a.startsWith("--"));
const [VW, VH] = flag("viewport", "1920x1080").split("x").map(Number);
const ZEITEN = flag("zeiten", "1,10,30").split(",").map(Number);
const WELT = flag("welt", null), VIDEO = flag("video", null), STRECKE = flag("strecke", null);   // --strecke=<Seed-Text|fest> erzwingt die Strecke der Hoellenschlund-Welt (13.12.); --welt=hoellenschlund erzwingt die Welt (QA-Schalter), --video=<ordner> nimmt ein webm auf
const TYP = flag("typ", null);   // --typ=flach|bergig|kopfstein|dirt (14.12.): Streckentyp per Messhebel erzwingen
const CVG = flag("cvgroesse", null);   // --cvgroesse=1920x1080: logische Leinwand wie im Arena-Vollbild (nur Aufnahme)
const NUR_CANVAS = flag("canvas", null) !== null;   // --canvas: nur die Arena-Leinwand aufnehmen (Detailpruefung)
const KULISSE = flag("kulisse", null), ANSICHT = flag("ansicht", "iso"), GROESSEN = flag("groessen", null);   // z. B. --groessen='{"Lava Golem":10,"Johanna":2}' (nur Aufnahme)
mkdirSync(aus, { recursive: true });
const server = await new Promise((resolve) => {
  const s = createServer((req, res) => {
    const url = new URL(req.url, "http://localhost"); let p = path.join(PUBLIC, decodeURIComponent(url.pathname));
    if (!p.startsWith(PUBLIC)) { res.writeHead(403); res.end(); return; }
    try { if (statSync(p).isDirectory()) p = path.join(p, "index.html"); res.writeHead(200, { "Content-Type": MIME[path.extname(p)] || "application/octet-stream" }); createReadStream(p).pipe(res); } catch { res.writeHead(404); res.end(); }
  }).listen(0, "127.0.0.1", () => resolve(s));
});
const browser = await chromium.launch({ ...(FEST ? { executablePath: FEST } : {}), args: ["--no-sandbox"] });
const protokoll = { viewport: `${VW}x${VH}`, ansicht: ANSICHT, bilder: [], konsole: [] };
try {
  const kontext = await browser.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: Number(flag("dpr", "1")), ...(VIDEO ? { recordVideo: { dir: VIDEO, size: { width: VW, height: VH } } } : {}) });
  const seite = await kontext.newPage();
  seite.on("pageerror", (e) => protokoll.konsole.push("pageerror: " + e.message));
  seite.on("response", (r) => { if (r.status() >= 400) protokoll.konsole.push(r.status() + " " + r.url().replace(/^http:\/\/127\.0\.0\.1:\d+/, "")); });
  seite.on("console", (m) => { if (m.type() === "error") protokoll.konsole.push(m.text()); });
  await seite.addInitScript(() => { window.AudioContext = undefined; window.webkitAudioContext = undefined; });
  if (CVG) await seite.route("**/mockups/battle-mode.html*", async (r) => { const [a, b] = CVG.split("x"); const t = (await r.fetch()).text(); await r.fulfill({ contentType: "text/html", body: (await t).replace('<canvas id="cv" width="1240" height="470">', `<canvas id="cv" width="${a}" height="${b}">`) }); });
  if (CVG) await seite.addInitScript((g) => { document.addEventListener("DOMContentLoaded", () => { const st = document.createElement("style"); st.textContent = `#cv{position:fixed!important;left:0!important;top:0!important;z-index:99999!important;width:${g.split("x")[0]}px!important;height:${g.split("x")[1]}px!important;max-width:none!important}`; document.head.appendChild(st); }); }, CVG);
  await seite.goto(`http://127.0.0.1:${server.address().port}/mockups/battle-mode.html`, { waitUntil: "domcontentloaded" });
  await seite.waitForFunction(() => window.__arena && window.__arena.setDisc, null, { timeout: 60000 });
  const ART = flag("art", "feld"), GEBIET = flag("gebiet", "frostpass"), AB = flag("abschnitte", "1") !== "0";
  await seite.evaluate(({ art, gebiet, ab }) => { const e = { feld: { art: "feld", typ: "flach", gebiet }, zf: { art: "zeitfahren", typ: "flach", gebiet } }; const satz = art === "feld" ? [e.feld, e.zf, { art: "feld", typ: "kopfstein", gebiet: "wuestenpfad" }] : [e.zf, e.feld, { art: "feld", typ: "kopfstein", gebiet: "wuestenpfad" }]; window.__arena.zeitfahrenRundfahrt(satz); window.__arena.streckenAbschnitte(ab); }, { art: ART, gebiet: GEBIET, ab: AB });
  if (TYP && flag("rundfahrt", null) === null) await seite.evaluate((t) => window.__arena.zeitfahrenTyp(t), TYP);
  await seite.evaluate(() => window.__arena.setDisc("time-trial"));
  await seite.evaluate(() => document.getElementById("t2").click());
  await sendungsrahmenAus(seite, { countdown: true, finale: true, nachlauf: false });
  if (KULISSE) await seite.evaluate((k) => window.__arena.kulisseQa(k), KULISSE);
  await seite.evaluate((a) => window.__arena.zfAnsicht(a), ANSICHT);
  if (WELT) await seite.evaluate((v) => window.__arena.zfIsoWelt(v), WELT);
  if (STRECKE) await seite.evaluate((v) => window.__arena.zfStrecke(v), STRECKE);
  await seite.evaluate(() => document.getElementById("play").click());
  await warteAufAnpfiff(seite);
  await seite.evaluate((g) => window.__arena.testKader({ groessen: g ? JSON.parse(g) : undefined, heim: ["Draco", "Lava Golem", "Krolach", "Johanna", "Gram", "King Arlen Morgolor"], gast: ["Camille", "Xelara", "Abu T", "Akali", "Alyssa", "Amber"] }), GROESSEN);
  const tempo = () => seite.evaluate(() => (document.getElementById("spd")?.textContent || "").trim());
  const stelle = async (ziel) => { for (let i = 0; i < 6 && !(await tempo()).includes(ziel); i++) await seite.evaluate(() => document.getElementById("spd").click()); };
  // --bruecke: wartet, bis die Fusslagen-Sonde einen Laeufer ueber der Schlucht meldet, und nimmt dann die Leinwand auf (Pruefung: Laeufer auf Deckhoehe)
  if (flag("bruecke", null) !== null) {
    await stelle("4×");
    await seite.waitForFunction(() => window.__arena.zfFussProbe().laeufer.some((v) => v.schlucht && v.st === "lauf"), null, { timeout: 600000, polling: 30 });
    await stelle("1×"); await seite.waitForTimeout(250);
    protokoll.bruecke = await seite.evaluate(() => window.__arena.zfFussProbe().laeufer.filter((v) => v.schlucht));
    await seite.locator("#cv").screenshot({ path: path.join(aus, `${praefix}-bruecke.png`) });
  }
  for (const ziel of ZEITEN) {
    const jetzt = await seite.evaluate(() => window.__arena.zfProbe().rennT);
    if (ziel - jetzt > 2) { await stelle("4×"); await seite.waitForFunction((z) => window.__arena.zfProbe().rennT >= z || window.__arena.zfProbe().done, ziel - 0.8, { timeout: 600000, polling: 50 }); await stelle("1×"); }
    await seite.waitForFunction((z) => window.__arena.zfProbe().rennT >= z || window.__arena.zfProbe().done, ziel, { timeout: 600000, polling: 50 });
    const name = `${praefix}-t${String(ziel).padStart(3, "0")}.jpg`;
    if (NUR_CANVAS) await seite.locator("#cv").screenshot({ path: path.join(aus, name), type: "jpeg", quality: 90 });
    else await seite.screenshot({ path: path.join(aus, name), type: "jpeg", quality: 85 });
    protokoll.bilder.push({ name, probe: await seite.evaluate(() => window.__arena.zfIsoProbe ? window.__arena.zfIsoProbe() : null), relief: await seite.evaluate(() => window.__arena.zfRelief && window.__arena.zfRelief()), fuss: await seite.evaluate(() => window.__arena.zfFussProbe && window.__arena.zfFussProbe()) });
  }
  protokoll.typStand = await seite.evaluate(() => window.__arena.zeitfahrenTypStand && (({ waehlt, rennen, gelaende }) => ({ waehlt, rennen, zonen: gelaende.length }))(window.__arena.zeitfahrenTypStand()));
  protokoll.rfStand = await seite.evaluate(() => window.__arena.zeitfahrenRundfahrtStand && window.__arena.zeitfahrenRundfahrtStand());
  protokoll.strecke = await seite.evaluate(() => { const p = window.__arena.zfStreckeProbe && window.__arena.zfStreckeProbe(); return p && { erzeugt: p.erzeugt && { form: p.erzeugt.form, versuche: p.erzeugt.versuche, laenge: p.erzeugt.laenge }, laenge: p.laenge, zonen: p.zonen }; });   // erzeugt null = feste Notstrecke
  if (flag("atlas", null) !== null) {   // --atlas=<breite>: die ganze gebackene Welt (Atlas) als Bild, zur Pruefung des Reliefs
    const url = await seite.evaluate((b) => window.__arena.zfStreckeKarte(b), Number(flag("atlas", "2688")));
    if (url) writeFileSync(path.join(aus, `${praefix}-atlas.png`), Buffer.from(url.split(",")[1], "base64"));
  }
} finally { await browser.close(); server.close(); }   // (Video: erst nach browser.close() fertig)
writeFileSync(path.join(aus, `${praefix}.json`), JSON.stringify(protokoll, null, 1) + "\n");
console.log(JSON.stringify(protokoll.konsole.slice(0, 5)), protokoll.bilder.map((b) => [b.name, b.probe && b.probe.einstellung, b.probe && b.probe.stufe].join(":")).join(" | "));
