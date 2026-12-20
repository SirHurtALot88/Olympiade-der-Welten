// ABNAHME ZEITFAHREN = DIESES SKRIPT (14.12., docs/regeln/abnahme-arena.md, Abschnitt "Abnahme Zeitfahren"). Ein Befehl, immer dasselbe Paket:
//   node scripts/abnahme-zeitfahren.mjs --gebiet=<hoellenschlund|frostpass|wuestenpfad|moorwald> --typ=<klassisch|flach|bergig|kopfstein|dirt> --saat=<n> [--name=<text>] [--kontakt=neu|qa|qaabprall] [--gross] [--ohne-bilder] [--max-ereignisse=8] [--ausgabe=<ordner>] [--rundfahrt [--profil=zwei|abfahrt|gipfel] [--abschnitte] [--lang] [--art=feld|zeitfahren]] [--fingerabdruck-voll]
//   Browser nur fuer die Bilder, immer unter:  flock /tmp/oly-aufnahme.lock node scripts/abnahme-zeitfahren.mjs ...
// Paket (Standard /mnt/project-files/abnahme/<datum>-<name>/):
//   * 4 Bilder bei 1920x1080: start, anstieg (erste Steigung des Typs, sonst die Bruecke bei 50 %), mitte (halbe Rennzeit), ziel; mit --gross zusaetzlich 2560x1440.
//   * je KOERPERKONTAKT (raus, sturz, abprall, anschieben, hilfe, spaeter windschatten, heilung) ein Bild am Ereignis; im Bericht je Ereignis eine Zeile: Akteur, Ziel, Abstand
//     (Rechnung, Boden, Bild), Streckenposition beider in %, Blickrichtung beider (gezeigt gegen Bewegung), "beide im Bild" bei 1920, Urteil der Naehe-Grenzen. Auch Vorbeifahrten
//     (platz, tuer, ueberholt) stehen als Zeilen, ohne Bild. Ein Kontakt bei mehr als 2 m Rechnungsabstand ist eine FEHLER-Zeile (Chris 14.12.: Tackle bei 20 % Abstand muss auffallen).
//   * bericht.json und bericht.md: Gebiet, Typ, Saat, Dauer (Rechen- und Anzeigesekunden), Sicht-Waechter-Ergebnis (Naehe, Blick, Kamera, Weg) mit Befunden, Rennen-Fingerabdruck.
// Reine Anzeige und Werkzeug: es werden keine Wertung und kein Spielstand beruehrt, das Rennen laeuft im Node-Motor (Spur) und fuer die Bilder in der Motor-Seite
// public/mockups/battle-mode.html (ohne Dev-Server, mit gepinnter Saat ueber window.__olyArenaKader). Kein Video.
import { createHash } from "node:crypto";
import { spawn } from "node:child_process";
import { createReadStream, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { oeffneSichtSeite } from "./lib/sicht-waechter-lauf.mjs";
import { sendungsrahmenAus, warteAufAnpfiff } from "./lib/arena-anpfiff.mjs";
process.removeAllListeners("warning");   // MODULE_TYPELESS_PACKAGE_JSON beim Laden der .ts-Datei unterdruecken
// Node 22 laedt die reine Typ-Datei direkt (nur loeschbare Typen), kein tsx noetig.
const { ERWARTET_ROT, KONTAKT_ARTEN, PRUEFUNGEN, SICHT_GRENZEN, BLICK_SCHLUESSEL_WINKEL } = await import("../lib/battle/sicht-waechter.ts");

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC = path.join(WURZEL, "public");
const args = process.argv.slice(2);
const flag = (n, d) => { const a = args.find((x) => x.startsWith("--" + n + "=")); return a ? a.slice(n.length + 3) : d; };
const hat = (n) => args.includes("--" + n);

// Gebiet -> Kulisse (Karte) und Welt (arena-engine/61-09, ZF_ISO_WELT_JE_KULISSE; Gebiete aus PR #2222)
const GEBIETE = { hoellenschlund: ["etappe-vulkan", "hoellenschlund"], frostpass: ["etappe-pass", "frostpass"], wuestenpfad: ["wueste-hitze", "wuestenpfad"], moorwald: ["etappe-mittelgebirge", "moorwald"] };
const TYPEN = ["klassisch", "flach", "bergig", "kopfstein", "dirt"];
const GEBIET = flag("gebiet", "hoellenschlund"), TYP = flag("typ", "klassisch"), SAAT = Number(flag("saat", "1337")), KONTAKT = flag("kontakt", "neu");
if (!GEBIETE[GEBIET]) { console.error(`--gebiet unbekannt: ${GEBIET} (${Object.keys(GEBIETE).join("|")})`); process.exit(2); }
if (!TYPEN.includes(TYP)) { console.error(`--typ unbekannt: ${TYP} (${TYPEN.join("|")})`); process.exit(2); }
if (!Number.isFinite(SAAT)) { console.error("--saat muss eine Zahl sein"); process.exit(2); }
const [KULISSE, WELT] = GEBIETE[GEBIET];
// --rundfahrt [--profil=zwei|abfahrt]: die Rundfahrt (14.12.) schaltet die Berg-Profile der Berg-Etappe ein; Etappe 1 ist die gewaehlte (Feld), danach folgen ein Zeitfahren und eine Kopfstein-Etappe.
const RUNDFAHRT = hat("rundfahrt"), PROFIL = flag("profil", "");
// --abschnitte (Massenstart, Karte 104 x 72, Trichter), --naehe (Stempel zeitfahrenKontaktNaehe, 20.12.) und --lang (Stempel zeitfahrenEtappenLaenge, 20.12., laengere Etappen, schaerfere Typen, Profil "gipfel" = Start oben): Messhebel, nur mit --rundfahrt; alle VOR dem Bau des Rennens. --art=zeitfahren: die gewaehlte Etappe 1 ist ein Zeitfahren statt Feld.
const LANG = hat("lang"), ABSCHNITTE = hat("abschnitte") || LANG, NAEHE = hat("naehe"), ART = flag("art", "feld");
const RF_SATZ = [{ art: ART, typ: TYP, gebiet: GEBIET, ...(PROFIL ? { profil: PROFIL } : {}) }, { art: "zeitfahren", typ: "flach", gebiet: "frostpass" }, { art: "feld", typ: "kopfstein", gebiet: "wuestenpfad" }];
const HEUTE = new Date().toISOString().slice(0, 10);
const NAME = flag("name", `zeitfahren-${GEBIET}-${TYP}-s${SAAT}`);
const AUSGABE = path.resolve(flag("ausgabe", path.join("/mnt/project-files/abnahme", `${HEUTE}-${NAME}`)));
const MAX_EREIGNISSE = Number(flag("max-ereignisse", "8"));
const VIEWPORTS = hat("gross") ? ["1920x1080", "2560x1440"] : ["1920x1080"];
const r1 = (x) => Math.round(x * 10) / 10, r2 = (x) => Math.round(x * 100) / 100;

// ---------------------------------------------------------------------------------------------------------------- 1. Spur im Node-Motor
const seite = await oeffneSichtSeite(path.join(PUBLIC, "mockups"));
let spur, namenNode = new Map(), typStand = null, logNode = [];
try {
  const A = seite.arena();
  if (RUNDFAHRT && ABSCHNITTE) A.streckenAbschnitte(true);
  if (RUNDFAHRT && LANG) A.zeitfahrenEtappenLaenge(true);
  if (RUNDFAHRT && NAEHE) A.zeitfahrenKontaktNaehe(true);
  if (RUNDFAHRT) A.zeitfahrenRundfahrt(RF_SATZ);   // Rundfahrt an (Stempel zeitfahrenRundfahrt=rundfahrt): Etappe 1 ist die gewaehlte Etappe, Berg-Profile aus 61-12
  if (!RUNDFAHRT) A.zeitfahrenTyp(TYP === "klassisch" ? "klassisch" : TYP);   // Messhebel, wirkt auf das naechste gebaute Rennen (Falle aus PR #2236: vor dem Bau setzen)
  spur = seite.spur({ saat: SAAT, kontakt: KONTAKT, kulisse: KULISSE, welt: WELT });
  typStand = A.zeitfahrenTypStand ? A.zeitfahrenTypStand() : null;
  logNode = A.bahnKontaktStand().log;
  for (const l of A.zfProbe().laeufer) namenNode.set(l.id, l.n);
} finally { seite.schliessen(); }
if (!spur.iso) console.error("WARNUNG: Iso-Welt nicht aktiv (Kulissen-Datei?), die Spur ist dann wertlos");
const bilder = spur.bilder, tEnde = bilder.at(-1).t, DS = spur.ds;
const naechstesBild = (t) => { let lo = 0, hi = bilder.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (bilder[m].t < t) lo = m + 1; else hi = m; } return bilder[lo]; };
const zeitBeiFuehrung = (pos) => { for (const b of bilder) { const m = Math.max(...b.laeufer.filter((l) => l.st !== "warte").map((l) => l.pos)); if (m >= pos) return b.t; } return null; };
const zielzeiten = new Map(); for (const b of bilder) for (const l of b.laeufer) if (l.st === "ziel" && !zielzeiten.has(l.id)) zielzeiten.set(l.id, b.t);
const tErsterZiel = Math.min(...zielzeiten.values());

// ---------------------------------------------------------------------------------------------------------------- 2. Sicht-Waechter
const waechter = {};
for (const p of Object.keys(PRUEFUNGEN)) {
  if ((KONTAKT === "qa" || KONTAKT === "qaabprall") && p === "kamera") { waechter[p] = { befunde: 0, urteil: "nicht gewertet (Messhebel qa erzwingt Ereignisse an beliebiger Stelle, docs/regeln/sicht-waechter.md)", grund: null, beispiele: [] }; continue; }
  const befunde = PRUEFUNGEN[p](spur), schluessel = `time-trial/${KONTAKT}/${p}`, grund = ERWARTET_ROT[schluessel] || null;
  waechter[p] = { befunde: befunde.length, urteil: grund ? (befunde.length ? "erwartet rot (bekannt)" : "FEHLER: erwartet rot, ist aber gruen") : befunde.length ? "FEHLER" : "gruen", grund, beispiele: befunde.slice(0, 5).map((b) => `t=${b.t} s: ${b.text}`) };
}

// ---------------------------------------------------------------------------------------------------------------- 3. Ereignisse mit Abstand, Position, Blick
const RICHTUNG = ["rechts", "unten rechts", "unten", "unten links", "links", "oben links", "oben", "oben rechts"];
const richtungName = (grad) => RICHTUNG[Math.round((((grad % 360) + 360) % 360) / 45) % 8];
const sektorGrad = BLICK_SCHLUESSEL_WINKEL;
const sektorHalb = 180 / spur.blickStufen;
function blickUrteil(id, t) {
  const i = bilder.indexOf(naechstesBild(t)), a = bilder[Math.max(0, i - 5)], b = bilder[Math.min(bilder.length - 1, i + 5)];
  const la = a.laeufer.find((l) => l.id === id), lb = b.laeufer.find((l) => l.id === id), l0 = bilder[i].laeufer.find((l) => l.id === id);
  if (!la || !lb || !l0) return { text: "keine Daten" };
  if (l0.st !== "lauf") return { text: `steht (${l0.st})` };
  if (l0.sperre) return { text: `gesperrt (${l0.sperre}), nicht beurteilt` };
  const dx = lb.wx - la.wx, dy = lb.wy - la.wy, weg = Math.hypot(dx, dy);
  const gezeigt = l0.blick === null ? null : sektorGrad[l0.blick];
  if (gezeigt === undefined || gezeigt === null) return { text: "Figur nicht gezeichnet" };
  if (weg < SICHT_GRENZEN.blickMinWelt) return { text: `steht fast (Weg ${r2(weg)}), gezeigt ${richtungName(gezeigt)}` };
  const bew = (Math.atan2(dy, dx) * 180) / Math.PI, diff = Math.abs((((bew - gezeigt) % 360) + 540) % 360 - 180), erlaubt = sektorHalb + SICHT_GRENZEN.blickZugabeGrad;
  return { gezeigtGrad: gezeigt, bewegungGrad: Math.round(bew), abweichungGrad: Math.round(diff), passt: diff <= erlaubt, text: `zeigt ${richtungName(gezeigt)}, bewegt sich ${richtungName(bew)}, Abweichung ${Math.round(diff)}° (erlaubt ${Math.round(erlaubt)}°) ${diff <= erlaubt ? "passt" : "PASST NICHT"}` };
}
const ereignisse = spur.ereignisse.map((e, i) => {
  const kontakt = !!KONTAKT_ARTEN[e.art], b = naechstesBild(e.t), la = b.laeufer.find((l) => l.id === e.akteur), lz = b.laeufer.find((l) => l.id === e.ziel), figH = b.fig || 1;
  const bildFig = r2(e.bildPx / figH);
  const grenzen = kontakt ? { rechnung: e.rechnungM <= SICHT_GRENZEN.koerperlaengeM, boden: e.bodenM <= SICHT_GRENZEN.bodenM, bild: bildFig <= SICHT_GRENZEN.bildFiguren } : null;
  const urteil = !kontakt ? "Vorbeifahrt, kein Kontakt" : (grenzen.rechnung && grenzen.boden && grenzen.bild) ? "nah genug" : `FEHLER: zu weit (${[!grenzen.rechnung && `Rechnung ${e.rechnungM} m > ${SICHT_GRENZEN.koerperlaengeM}`, !grenzen.boden && `Boden ${e.bodenM} m > ${SICHT_GRENZEN.bodenM}`, !grenzen.bild && `Bild ${bildFig} Figuren > ${SICHT_GRENZEN.bildFiguren}`].filter(Boolean).join("; ")})`;
  return { nr: i + 1, t: e.t, anzeigeS: r1(e.t * DS), art: e.art, kontakt, akteurId: e.akteur, zielId: e.ziel, akteur: namenNode.get(e.akteur) || `#${e.akteur}`, ziel: namenNode.get(e.ziel) || `#${e.ziel}`,
    abstand: { rechnungM: e.rechnungM, bodenM: e.bodenM, bildPx: e.bildPx, bildFiguren: bildFig }, positionProzent: { akteur: la ? r1(la.pos * 100) : null, ziel: lz ? r1(lz.pos * 100) : null, differenz: la && lz ? r2(Math.abs(la.pos - lz.pos) * 100) : null },
    blick: { akteur: blickUrteil(e.akteur, e.t), ziel: blickUrteil(e.ziel, e.t) }, dauerAnzS: e.dauerAnzS, naeheUrteil: urteil, bild: null, beideImBild: null };
});

// ---------------------------------------------------------------------------------------------------------------- 4. Bildzeiten
const zonen = (typStand && typStand.gelaende) || [], steigungen = zonen.filter((z) => z.art === "steigung"), steig = steigungen[Math.min(1, steigungen.length - 1)];   // mittlere Steigung, sonst die einzige
const anstiegPos = steig ? (steig.von + steig.bis) / 2 : 0.505;
let tAnstieg = zeitBeiFuehrung(anstiegPos) ?? tErsterZiel * 0.5, tMitte = tErsterZiel / 2;   // Rennuhr bis der Erste im Ziel ist (die Nachzuegler fahren danach noch)
if (Math.abs(tMitte - tAnstieg) < 3) tMitte = Math.max(4, tAnstieg - 0.3 * tErsterZiel);
const FESTE = [
  { name: "start", t: 1.5, was: "Start" },
  { name: "anstieg", t: tAnstieg, was: steig ? `Anstieg (Führender bei ${Math.round(anstiegPos * 100)} %)` : "Engstelle Brücke (Führender bei 50 %)" },
  { name: "mitte", t: tMitte, was: "Mitte (halbe Rennzeit des Ersten)" },
  { name: "ziel", t: Math.min(tEnde, tErsterZiel + 1.0), was: "Ziel (eine Sekunde nach dem ersten Fahrer)" },
];
// Rundfahrt (14.12., "echte Berge"): vier Bilder am Berg statt des einen Anstiegs: Fuss, Mitte, Gipfel des hoechsten Anstiegs (Zonen mit Hoehe `h`), dazu ein Huegel (niedrigster Anstieg) zum Vergleich.
if (RUNDFAHRT && steigungen.length) {
  const hoch = steigungen.reduce((a, b) => ((b.h ?? 50) > (a.h ?? 50) ? b : a)), tief = steigungen.reduce((a, b) => ((b.h ?? 50) < (a.h ?? 50) ? b : a)), br = hoch.bis - hoch.von;
  const mach = (name, pos, was) => FESTE.push({ name, t: zeitBeiFuehrung(pos) ?? tErsterZiel * pos, pos, was });
  mach("berg-fuss", hoch.von + 0.02 * br, `Fuß des Berges (${((hoch.h ?? 50) * 0.08).toFixed(1)} m hoch, Führender bei ${Math.round((hoch.von + 0.02 * br) * 100)} %)`);
  mach("berg-mitte", hoch.von + 0.5 * br, "Berg, Mitte des Anstiegs");
  mach("berg-gipfel", hoch.bis - 0.02 * br, "Gipfel des Berges");
  if (tief !== hoch) mach("huegel", (tief.von + tief.bis) / 2, `Hügel zum Vergleich (${((tief.h ?? 50) * 0.08).toFixed(1)} m hoch)`);
}
// Rundfahrt: die Live-Seite rechnet nicht exakt wie die Spur (siehe Gegenprobe unten), darum gelten fuer ALLE festen Bilder Streckenpositionen des Fuehrenden statt Rennuhr-Zeiten.
if (RUNDFAHRT) { const P = { start: 0.012, anstieg: anstiegPos, mitte: 0.5, ziel: 0.99 }; for (const f of FESTE) if (f.pos == null) f.pos = P[f.name]; FESTE.sort((a, b) => a.pos - b.pos); }
const ziele = FESTE.map((f) => ({ ...f, art: "fest" })).sort((a, b) => (RUNDFAHRT ? a.pos - b.pos : a.t - b.t));

// ---------------------------------------------------------------------------------------------------------------- 5. Bilder in der Motor-Seite (Chromium)
mkdirSync(AUSGABE, { recursive: true });
const gezeigteKontakte = [];
const bilderErgebnis = { aufgenommen: [], konsole: [], reproduziert: null, uebersprungen: null };
if (hat("ohne-bilder")) bilderErgebnis.uebersprungen = "--ohne-bilder";
else {
  const { chromium } = await import("playwright");
  const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".svg": "image/svg+xml", ".webp": "image/webp", ".woff2": "font/woff2", ".ttf": "font/ttf" };
  const server = await new Promise((resolve) => {
    const s = createServer((req, res) => {
      const url = new URL(req.url, "http://localhost"); let p = path.join(PUBLIC, decodeURIComponent(url.pathname));
      if (!p.startsWith(PUBLIC)) { res.writeHead(403); res.end(); return; }
      try { if (statSync(p).isDirectory()) p = path.join(p, "index.html"); res.writeHead(200, { "Content-Type": MIME[path.extname(p)] || "application/octet-stream" }); createReadStream(p).pipe(res); } catch { res.writeHead(404); res.end(); }
    }).listen(0, "127.0.0.1", () => resolve(s));
  });
  const FEST = ["/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", "/opt/pw-browsers/chromium-1194/chrome-linux/chrome", "/opt/pw-browsers/chromium"].find(existsSync);
  const browser = await chromium.launch({ ...(FEST ? { executablePath: FEST } : {}), args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  try {
    for (const vp of VIEWPORTS) {
      const [VW, VH] = vp.split("x").map(Number), suffix = VW === 1920 ? "" : `-${VW}`;
      const ctx = await browser.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: 1 });
      const s = await ctx.newPage();
      s.on("pageerror", (e) => bilderErgebnis.konsole.push("pageerror: " + e.message));
      s.on("console", (m) => { if (m.type() === "error") bilderErgebnis.konsole.push(m.text().slice(0, 200)); });
      await s.addInitScript((saat) => { window.AudioContext = undefined; window.webkitAudioContext = undefined; window.__olyArenaKader = { seedByDisciplineId: { "time-trial": saat } }; }, SAAT);
      // logische Leinwand wie im Arena-Vollbild (nur Aufnahme), wie scripts/aufnahme-zeitfahren-hoehen-13-12.mjs --cvgroesse
      await s.route("**/mockups/battle-mode.html*", async (r) => { const t = await (await r.fetch()).text(); await r.fulfill({ contentType: "text/html", body: t.replace('<canvas id="cv" width="1240" height="470">', `<canvas id="cv" width="${VW}" height="${VH}">`) }); });
      await s.addInitScript((g) => { document.addEventListener("DOMContentLoaded", () => { const st = document.createElement("style"); st.textContent = `#cv{position:fixed!important;left:0!important;top:0!important;z-index:99999!important;width:${g[0]}px!important;height:${g[1]}px!important;max-width:none!important}`; document.head.appendChild(st); }); }, [VW, VH]);
      await s.goto(`http://127.0.0.1:${server.address().port}/mockups/battle-mode.html`, { waitUntil: "domcontentloaded" });
      await s.waitForFunction(() => window.__arena && window.__arena.setDisc, null, { timeout: 60000 });
      await s.evaluate((a) => { const A = window.__arena; A.bahnKontakt(a.kontakt); if (a.rf && a.abs) A.streckenAbschnitte(true); if (a.rf && a.lang) A.zeitfahrenEtappenLaenge(true); if (a.rf && a.naehe) A.zeitfahrenKontaktNaehe(true); if (a.rf) A.zeitfahrenRundfahrt(a.rf); else A.zeitfahrenTyp(a.typ); A.kulisseQa(a.kulisse); }, { kontakt: KONTAKT, typ: TYP, kulisse: KULISSE, rf: RUNDFAHRT ? RF_SATZ : null, abs: ABSCHNITTE, lang: LANG, naehe: NAEHE });   // Typ und Kontakt VOR dem Neubau
      await s.evaluate(() => window.__arena.setDisc("time-trial"));
      await s.evaluate(() => document.getElementById("t2").click());
      await sendungsrahmenAus(s, { countdown: true, finale: true, nachlauf: false });
      await s.evaluate((k) => window.__arena.kulisseQa(k), KULISSE);
      await s.evaluate(() => window.__arena.zfAnsicht("iso"));
      await s.evaluate((w) => window.__arena.zfIsoWelt(w), WELT);
      // Saat pinnen und das Rennen neu bauen (Kontakt-Regel und Typ stehen schon, sie wirken nur auf das NAECHSTE gebaute Rennen)
      const gepinnt = await s.evaluate((x) => window.__arena.saatQa(x), SAAT);
      if (gepinnt !== SAAT) bilderErgebnis.konsole.push(`WARNUNG: Saat nicht gepinnt (Seite meldet ${gepinnt})`);
      await s.evaluate(() => window.__arena.zfAnsicht("iso"));
      await s.evaluate((w) => window.__arena.zfIsoWelt(w), WELT);
      await s.evaluate(() => document.getElementById("play").click());
      await warteAufAnpfiff(s);
      if (!hat("ohne-figuren")) await s.evaluate(() => window.__arena.testKader({ heim: ["Draco", "Lava Golem", "Krolach", "Johanna", "Gram", "King Arlen Morgolor"], gast: ["Camille", "Xelara", "Abu-T", "Akali", "Alyssa", "Amber"] }));
      // KONTAKT-BILD (14.12. fuer den Abprall, 20.12. fuer alle Kontaktarten): Das Bild muss im AUGENBLICK des Kontakts entstehen (Chris: Akteur und Ziel zusammen im Bild). Ein Waechter im Browser haelt das
      // Rennen deshalb im ersten Bild nach dem Ereignis an (Pause; beim Abprall bei +0,03 s und zusaetzlich bei +0,13 s), das Skript macht das Bild, misst im selben Zustand und setzt fort. Frueher entstand das Bild erst nach
      // dem naechsten Abfragetakt (bei 4x bis zu 0,5 Rennsekunden spaeter): da war der Angreifer schon weitergelaufen und Akteur und Ziel standen mehrere hundert Pixel auseinander.
      // Nur bei 1920 und hoechstens so oft, wie Bilder gewollt sind (sonst bliebe das Rennen stehen). Das Ereignis-Log beginnt mit jeder Etappe neu.
      if (VW === 1920) await s.evaluate(([max, arten]) => {
        const S = (window.__abp = { n: 0, ziele: [], pausiert: false, rest: max }), A = window.__arena;
        const tick = () => {
          const l = A.bahnKontaktStand().log;
          if (l.length < S.n) S.n = 0;
          while (S.n < l.length) { const e = l[S.n++]; if (arten.includes(e.art) && S.rest > 0) { S.rest--; S.ziele.push(e.t + (e.art === "abprall" ? 0.03 : 0)); if (e.art === "abprall") S.ziele.push(e.t + 0.13); if (e.art === "raus" || e.art === "sturz") S.ziele.push(e.t + 0.15); } }
          if (S.ziele.length && !S.pausiert && A.zfProbe().rennT >= S.ziele[0]) { S.ziele.shift(); S.pausiert = true; document.getElementById("play").click(); }
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }, [MAX_EREIGNISSE, Object.keys(KONTAKT_ARTEN)]);
      const tempo = () => s.evaluate(() => (document.getElementById("spd")?.textContent || "").trim());
      const stelle = async (z) => { for (let i = 0; i < 6 && !(await tempo()).includes(z); i++) await s.evaluate(() => document.getElementById("spd").click()); };
      const namenBrowser = new Map(await s.evaluate(() => window.__arena.zfProbe().laeufer.map((l) => [l.id, l.n])));
      const namenBrowserKarte = namenBrowser;
      const festeOffen = ziele.filter((z) => z.art === "fest"), gesehen = { n: 0 };
      const LIES = () => s.evaluate(() => { const A = window.__arena, p = A.zfProbe(), i = A.zfIsoProbe(), f = A.zfFussProbe(), bl = A.zfBlickProbe(); return { namen: p.laeufer.map((l) => [l.id, l.n]), etappe: A.zeitfahrenRundfahrtStand ? (A.zeitfahrenRundfahrtStand() || {}).etappe : null, rennT: p.rennT, done: p.done, log: A.bahnKontaktStand().log, pos: p.laeufer.map((l) => [l.id, l.pos]), bild: (i.bild || []).map((q) => [q.id, q.x, q.y]), einstellung: i.einstellung, stufe: i.stufe, massstab: i.T, fig: i.fig, fuss: (f.laeufer || []).map((l) => [l.id, l.gx, l.gy]), blick: bl.map((q) => [q.id, q.st, q.winkel, q.diag ? 10 + q.k : q.r4]) }; });
      const schiessen = async (name, was, art, extra) => {
        await s.mouse.move(2, 2);
        const datei = `${name}${suffix}.jpg`;
        await s.screenshot({ path: path.join(AUSGABE, datei), type: "jpeg", quality: 88 });
        const probe = await LIES();
        bilderErgebnis.aufgenommen.push({ datei, name, was, viewport: vp, rennT: r2(probe.rennT), einstellung: probe.einstellung || null, stufe: probe.stufe || null, massstab: probe.massstab != null ? r1(probe.massstab) : null, figurPx: probe.fig != null ? r1(probe.fig) : null, art, ...(extra || {}) });
        return { datei, probe };
      };
      const imBild = (probe, id) => { const q = probe.bild.find((x) => x[0] === id); return q ? q[1] >= 0 && q[1] <= VW && q[2] >= 0 && q[2] <= VH : false; };
      const blickZeile = (probe, id) => {
        const q = probe.blick.find((x) => x[0] === id); if (!q) return "keine Daten"; if (q[1] !== "lauf") return `steht (${q[1]})`;
        const gez = sektorGrad[q[3]]; if (gez === undefined) return "nicht gezeichnet";
        const diff = Math.abs((((q[2] - gez) % 360) + 540) % 360 - 180), erlaubt = sektorHalb + SICHT_GRENZEN.blickZugabeGrad;
        return `zeigt ${richtungName(gez)}, Soll ${richtungName(q[2])}, Abweichung ${Math.round(diff)}° (erlaubt ${Math.round(erlaubt)}°) ${diff <= erlaubt ? "passt" : "PASST NICHT"}`;
      };
      let fertigLauf = false;
      const t0 = Date.now();
      while (!fertigLauf && Date.now() - t0 < 1500000) {
        const st = await LIES();
        // 1. neue Koerperkontakte der gezeigten Rennens: Bild kurz nach dem Ereignis, Zeile mit Messwerten
        if (st.log.length < gesehen.n) gesehen.n = 0;   // neue Etappe: das Log beginnt neu
        const neue = st.log.slice(gesehen.n).filter((e) => KONTAKT_ARTEN[e.art]); gesehen.n = st.log.length;
        for (const e of neue) {
          if (VW !== 1920 || gezeigteKontakte.length >= MAX_EREIGNISSE) continue;
          await stelle("1×");
          const pauseBild = async (name, was) => {   // der Waechter hat das Rennen bei Ereignis+0,03 s angehalten: Bild, Messung im selben Zustand, dann weiter
            await s.waitForFunction(() => window.__abp.pausiert, null, { timeout: 60000, polling: 10 });
            const r = await schiessen(name, was, "ereignis");
            await s.evaluate(() => { window.__abp.pausiert = false; document.getElementById("play").click(); });
            return r;
          };
          const nr = gezeigteKontakte.length + 1, nm = `ereignis-${String(nr).padStart(2, "0")}-${e.art}`, { datei, probe } = await pauseBild(nm, `Ereignis ${nr} ${e.art}`);
          if (e.art === "abprall") await pauseBild(nm + "-taumeln", `Ereignis ${nr} ${e.art}, Taumeln`);   // zweites Bild mitten im Taumeln
          if (e.art === "raus" || e.art === "sturz") await pauseBild(nm + "-flug", `Ereignis ${nr} ${e.art}, Ziel wird weggestossen (+0,15 s)`);   // 20.12.: im ersten Bild verdeckt der Angreifer das Ziel; 0,15 s spaeter ist es schon in Bewegung und deutlich zu erkennen
          const mess = probe;   // Abstaende und Blick im Augenblick des Bildes (nicht danach)
          const namenJetzt = new Map(probe.namen);   // die Teilnehmer wechseln mit der Etappe: Namen aus dem Zustand des Bildes
          // Namen koennen doppelt vorkommen (Etappe 2 und 3 haben andere Teilnehmer als der Pruefkader): dann zaehlt der mit der Streckenposition des Ereignisses (e.pos = Position des Ziels)
          const idVon = (name) => { const k = [...namenJetzt].filter(([, n]) => n === name).map(([i]) => i); if (k.length < 2) return k[0]; return k.sort((p, q) => Math.abs((mess.pos.find((x) => x[0] === p) || [0, 9])[1] - e.pos) - Math.abs((mess.pos.find((x) => x[0] === q) || [0, 9])[1] - e.pos))[0]; };
          const ida = idVon(e.a), idz = idVon(e.b);
          const pa = mess.pos.find((x) => x[0] === ida), pz = mess.pos.find((x) => x[0] === idz), fa = mess.fuss.find((x) => x[0] === ida), fz = mess.fuss.find((x) => x[0] === idz), ba = mess.bild.find((x) => x[0] === ida), bz = mess.bild.find((x) => x[0] === idz);
          const boden = fa && fz ? r2(Math.hypot(fa[1] - fz[1], fa[2] - fz[2])) : null, bildPx = ba && bz ? r1(Math.hypot(ba[1] - bz[1], ba[2] - bz[2])) : null, bildFig = bildPx != null && probe.fig ? r2(bildPx / probe.fig) : null;
          const beideImBild = imBild(probe, ida) && imBild(probe, idz);
          // Urteil: Rechnung im Ereignis (exakt) UND das Bild des Augenblicks (beide im Bild, Fuesse und Bildabstand in den Grenzen des Waechters)
          const gruende = [e.abstandM > SICHT_GRENZEN.koerperlaengeM && `Rechnung ${e.abstandM} m > ${SICHT_GRENZEN.koerperlaengeM}`, !beideImBild && "nicht beide im Bild", boden != null && boden > SICHT_GRENZEN.bodenM && `Boden ${boden} m > ${SICHT_GRENZEN.bodenM}`, bildFig != null && bildFig > SICHT_GRENZEN.bildFiguren && `Bild ${bildFig} Figuren > ${SICHT_GRENZEN.bildFiguren}`].filter(Boolean);
          const urteil = gruende.length ? `FEHLER: zu weit (${gruende.join("; ")})` : "nah genug";
          gezeigteKontakte.push({ nr, etappe: probe.etappe ?? null, rennT: r2(e.t), bildRennT: r2(probe.rennT), art: e.art, akteur: e.a, ziel: e.b, abstand: { rechnungM: e.abstandM, bodenM: boden, bildPx, bildFiguren: bildFig, hinweis: "Boden und Bild im Augenblick des Bildes (erstes Bild nach dem Ereignis) gelesen" }, positionProzent: { akteur: pa ? r1(pa[1] * 100) : null, ziel: pz ? r1(pz[1] * 100) : null, differenz: pa && pz ? r2(Math.abs(pa[1] - pz[1]) * 100) : null },
            namenDoppelt: [...namenJetzt].filter(([, n]) => n === e.a || n === e.b).length > 2, blick: { akteur: blickZeile(mess, ida), ziel: blickZeile(mess, idz) }, messRennT: r2(mess.rennT), beideImBild, einstellung: probe.einstellung, naeheUrteil: urteil, bild: datei });
        }
        // 2. feste Bilder nach Rennuhr
        const z = festeOffen[0];
        const fuehrung = Math.max(0, ...st.pos.map((x) => x[1]));
        if (z && (z.pos != null ? fuehrung >= z.pos : st.rennT >= z.t)) { festeOffen.shift(); await schiessen(z.name, z.was, "fest"); continue; }
        if (st.done) { fertigLauf = true; break; }
        if ((z && (z.pos != null ? z.pos - fuehrung < 0.03 : z.t - st.rennT < 1.2)) || KONTAKT === "qaabprall" || gezeigteKontakte.length < MAX_EREIGNISSE) await stelle("1×"); else await stelle("4×");   // qaabprall: immer 1×, sonst ist der kurze Abprall schon vorbei, bevor das Bild kommt
        await s.waitForTimeout(30);
        if (!z && VW !== 1920) fertigLauf = true;   // 2560: nur die festen Bilder
        if (!z && gezeigteKontakte.length >= MAX_EREIGNISSE) fertigLauf = true;
      }
      { const e = await LIES(); bilderErgebnis.ende = { rennT: r2(e.rennT), done: e.done, kontakteGezeigtLog: e.log.length }; }
      if (festeOffen.length) bilderErgebnis.konsole.push(`feste Bilder nicht aufgenommen (Rennen zu frueh vorbei): ${festeOffen.map((f) => f.name).join(", ")}`);
      if (VW === 1920) {
        // Gegenprobe: das gezeigte Rennen gegen die Spur (die Live-Motor-Seite rechnet mit dem Anzeigetakt, die Spur mit festen 1/60 s)
        const logB = (await LIES()).log, bisT = Math.min(spur.ereignisse.at(-1)?.t ?? 0, bilderErgebnis.aufgenommen.at(-1)?.rennT ?? 0);
        const soll = spur.ereignisse.filter((e) => e.t <= bisT), ist = logB.filter((e) => e.t <= bisT);
        const gleich = soll.length === ist.length && soll.every((e, i) => ist[i].art === e.art && Math.abs(ist[i].t - e.t) < 0.1);
        bilderErgebnis.reproduziert = { gleich, bisRennT: r2(bisT), ereignisseSpur: soll.length, ereignisseSeite: ist.length, spur: soll.map((e) => [e.t, e.art]), seite: ist.map((e) => [r2(e.t), e.art]) };
      }
      await ctx.close();
    }
  } finally { await browser.close(); server.close(); }
}

// ---------------------------------------------------------------------------------------------------------------- 6. Bericht
const rennFingerabdruck = createHash("sha256").update(JSON.stringify({ saat: SAAT, kontakt: KONTAKT, typ: TYP, gebiet: GEBIET, ereignisse: spur.ereignisse.map((e) => [e.t, e.art, e.akteur, e.ziel]), ziel: [...zielzeiten].sort((a, b) => a[0] - b[0]) })).digest("hex").slice(0, 12);
let sollGesamt = null; try { const j = JSON.parse(readFileSync(path.join(WURZEL, "data/generated/wertung-fingerabdruck-soll.json"), "utf8")); sollGesamt = `${j.gesamt.hash} (${j.gesamt.eintraege} Eintraege)`; } catch { /* Datei fehlt */ }
let wertungVoll = null;
if (hat("fingerabdruck-voll")) {
  wertungVoll = await new Promise((resolve) => {
    const env = { ...process.env }; delete env.NODE_OPTIONS; let aus = "";
    const k = spawn("node", ["scripts/pruefe-wertung-fingerabdruck.mjs", "--node", "--soll-pruefen"], { cwd: WURZEL, env });
    k.stdout.on("data", (d) => { aus += d; }); k.stderr.on("data", (d) => { aus += d; });
    k.on("close", (code) => resolve({ exit: code, ende: aus.trim().split("\n").slice(-4).join("\n") }));
  });
}
const kontakte = ereignisse.filter((e) => e.kontakt), fehlerKontakt = kontakte.filter((e) => e.naeheUrteil.startsWith("FEHLER"));
const waechterFehler = Object.entries(waechter).filter(([, w]) => w.urteil.startsWith("FEHLER")).map(([p]) => p);
const fehlerGezeigt = gezeigteKontakte.filter((e) => e.naeheUrteil.startsWith("FEHLER")), nichtImBild = gezeigteKontakte.filter((e) => !e.beideImBild);
const gesamt = (fehlerKontakt.length || fehlerGezeigt.length || nichtImBild.length || waechterFehler.length || (wertungVoll && wertungVoll.exit)) ? "ROT" : "GRUEN";
const bericht = {
  erzeugt: new Date().toISOString(), skript: "scripts/abnahme-zeitfahren.mjs", gebiet: GEBIET, kulisse: KULISSE, welt: spur.welt, typ: TYP, typGerennt: typStand && typStand.rennen, zonen, saat: SAAT, kontakt: KONTAKT, gesamt,
  dauer: { rechenS: r1(tEnde), anzeigeS: r1(tEnde * DS), anzeigeMinuten: r2((tEnde * DS) / 60), dehnungAnzeigeProRechen: r2(DS), ersterImZielAnzeigeS: r1(tErsterZiel * DS), hinweis: "Ziel 3 bis 5 Minuten bei vollem Kader (CLAUDE.md)" },
  isoAktiv: spur.iso, gemalt: spur.gemalt,
  siehtWaechter: { ...waechter, hinweis: "Nähe, Blick, Kamera, Weg auf einer Spur im Node-Motor (Bildausschnitt 1240x470); Pixel prüft die Sichtung der Bilder" },
  kontakte: { gerechnet: kontakte.length, gerechnetZuWeit: fehlerKontakt.length, gezeigt: gezeigteKontakte.length, gezeigtZuWeit: fehlerGezeigt.length, gezeigtNichtImBild: nichtImBild.length, vorbeifahrten: ereignisse.length - kontakte.length },
  gezeigteKontakte, ereignisse, bilder: bilderErgebnis,
  fingerabdruck: { rennen: rennFingerabdruck, rennenBedeutung: "Hash von Saat, Typ, Ereignissen und Zielzeiten dieses einen Rennens (Reproduzierbarkeit, nicht die Wertungs-Schutzsumme)", wertungSollGesamt: sollGesamt, wertungVoll: wertungVoll || "nicht gefahren (--fingerabdruck-voll fährt scripts/pruefe-wertung-fingerabdruck.mjs --node --soll-pruefen, mehrere Minuten)" },
};
writeFileSync(path.join(AUSGABE, "bericht.json"), JSON.stringify(bericht, null, 1) + "\n");
const zeile = (e) => `| ${e.nr} | ${e.anzeigeS} s | ${e.art}${e.kontakt ? "" : " (Vorbeifahrt)"} | ${e.akteurBrowser || e.akteur} | ${e.zielBrowser || e.ziel} | ${e.abstand.rechnungM} m / ${e.abstand.bodenM} m / ${e.abstand.bildFiguren} Fig. | ${e.positionProzent.akteur} % / ${e.positionProzent.ziel} % (Δ ${e.positionProzent.differenz}) | ${e.blick.akteur.text}; ${e.blick.ziel.text} | – | ${e.naeheUrteil} | – |`;
const md = [
  `# Abnahme Zeitfahren: ${NAME}`, "",
  `**Ergebnis: ${gesamt}.** Gebiet ${GEBIET} (Welt ${spur.welt}), Typ ${TYP}${typStand && typStand.rennen !== TYP ? ` (gefahren: ${typStand.rennen})` : ""}, Saat ${SAAT}, Kontakt-Regel ${KONTAKT}. Iso-Welt ${spur.iso ? "aktiv" : "NICHT AKTIV"}.`, "",
  `- **Dauer:** ${r1(tEnde)} s Rechenzeit, ${r1(tEnde * DS)} s Anzeige (${r2((tEnde * DS) / 60)} min); erster im Ziel nach ${r1(tErsterZiel * DS)} s.`,
  `- **Rennen-Fingerabdruck:** ${rennFingerabdruck}; Soll Wertung GESAMT laut Datei: ${sollGesamt || "?"}${wertungVoll ? `; voll gefahren: Exit ${wertungVoll.exit}` : " (voll nur mit --fingerabdruck-voll)"}.`,
  bilderErgebnis.reproduziert ? `- **Motor-Seite = Spur:** ${bilderErgebnis.reproduziert.gleich ? "ja" : "NEIN"} (${bilderErgebnis.reproduziert.ereignisseSeite} von ${bilderErgebnis.reproduziert.ereignisseSpur} Ereignissen bis Rechenzeit ${bilderErgebnis.reproduziert.bisRennT} s gleich).` : `- **Bilder:** ${bilderErgebnis.uebersprungen || "keine"}.`,
  "", "## Sicht-Wächter", "", "| Prüfung | Befunde | Urteil |", "|---|---|---|",
  ...Object.entries(waechter).map(([p, w]) => `| ${p} | ${w.befunde} | ${w.urteil}${w.grund ? ` (${w.grund})` : ""} |`),
  ...Object.entries(waechter).flatMap(([p, w]) => w.beispiele.map((b) => `\n- ${p}: ${b}`)),
  "", `## Gezeigte Kontakte mit Bild (${gezeigteKontakte.length}, davon ${fehlerGezeigt.length} zu weit, ${nichtImBild.length} nicht beide im Bild)`, "",
  "Das Rennen der Motor-Seite, das man im Spiel sieht. Abstand = Rechnung (im Ereignis exakt, Urteil) / Boden / Bild in Pixeln bei 1920 (beide kurz nach dem Ereignis gelesen, nur Hinweis: der Gestoßene fliegt schon). Grenze: höchstens 2,0 m Rechnung; Boden und Bild prüft der Wächter auf der Spur im Augenblick des Ereignisses.", "",
  gezeigteKontakte.length ? ["| Nr | Rennuhr | Art | Akteur | Ziel | Abstand | Position beider (Differenz in Prozentpunkten) | Blick Akteur | Blick Ziel | beide im Bild | Urteil | Bild |", "|---|---|---|---|---|---|---|---|---|---|---|---|", ...gezeigteKontakte.map((e) => `| ${e.nr} | ${e.rennT} s | ${e.art} | ${e.akteur} | ${e.ziel} | ${e.abstand.rechnungM} m / ${e.abstand.bodenM} m / ${e.abstand.bildPx} px | ${e.positionProzent.akteur} % / ${e.positionProzent.ziel} % (Δ ${e.positionProzent.differenz}) | ${e.blick.akteur} | ${e.blick.ziel} | ${e.beideImBild ? "ja" : "NEIN"} | ${e.naeheUrteil} | ${e.bild} |`)].join("\n") : "Im gezeigten Rennen gab es keinen Körperkontakt.",
  bilderErgebnis.reproduziert && !bilderErgebnis.reproduziert.gleich ? `\n**Hinweis:** Die Motor-Seite (Live-Takt) fuhr nicht genau dasselbe Rennen wie die Spur (feste 1/60 s): gerechnet ${kontakte.length} Kontakte, gezeigt ${gezeigteKontakte.length}. Beide Listen werden geprüft, Bilder gibt es nur zum gezeigten Rennen. Wer eine bestimmte Spur-Begegnung im Bild braucht, nimmt \`--kontakt=qa\` (viele Begegnungen) oder eine andere Saat.` : "",
  "", `## Gerechnete Ereignisse der Spur (${kontakte.length} Kontakte, davon ${fehlerKontakt.length} zu weit; ${ereignisse.length - kontakte.length} Vorbeifahrten)`, "",
  "Node-Motor, feste Schritte, ohne Bild. Abstand = Rechnung / Boden / Bild in Figurenhöhen. Grenzen: Kontakt höchstens 2,0 m Rechnung, 2,5 m Boden, 1,0 Figurenhöhe im Bild.", "",
  ereignisse.length ? ["| Nr | Zeit | Art | Akteur | Ziel | Abstand | Position beider (Differenz in Prozentpunkten) | Blick | beide im Bild | Urteil | Bild |", "|---|---|---|---|---|---|---|---|---|---|---|", ...ereignisse.map(zeile)].join("\n") : "Keine Ereignisse in diesem Rennen.",
  kontakte.length === 0 && gezeigteKontakte.length === 0 ? "\n**Kein Körperkontakt in diesem Rennen.** Für die Abnahme von Tackle, Sturz oder Hilfe eine Saat mit Kontakt wählen (`scripts/suche-zeitfahren-kontakt-saat.mjs`) oder `--kontakt=qa` für den Messhebel (dann zählt nur die Nähe, nicht die Häufigkeit)." : "",
  gezeigteKontakte.length >= MAX_EREIGNISSE ? `\nBilder gibt es nur für die ersten ${MAX_EREIGNISSE} Kontakte (--max-ereignisse).` : "",
  "", "## Bilder", "", ...bilderErgebnis.aufgenommen.map((b) => `- \`${b.datei}\`: ${b.was} (Rennuhr ${b.rennT} s${b.einstellung ? `, Einstellung ${b.einstellung}${b.stufe ? `, Stufe ${b.stufe}` : ""}${b.figurPx ? `, Figur ${b.figurPx} px` : ""}` : ""})`),
  ...bilderErgebnis.konsole.length ? ["", "## Meldungen", "", ...bilderErgebnis.konsole.slice(0, 10).map((k) => `- ${k}`)] : [],
  "", "Grenzen: Der Wächter sieht Rechnung und Bildposition, keine Pixel. Ob Figuren, Wege, Berge und Start/Ziel gut aussehen, entscheidet die Sichtung der Bilder (PM-Checkliste).", "",
].filter((x) => x !== "").join("\n") + "\n";
writeFileSync(path.join(AUSGABE, "bericht.md"), md);
console.log(`${gesamt}: ${AUSGABE}\n  Dauer ${r1(tEnde * DS)} s Anzeige, Kontakte gerechnet ${kontakte.length} (${fehlerKontakt.length} zu weit), gezeigt ${gezeigteKontakte.length} (${fehlerGezeigt.length} zu weit), ${ereignisse.length - kontakte.length} Vorbeifahrten, Wächter ${Object.entries(waechter).map(([p, w]) => `${p}:${w.urteil.split(" ")[0]}`).join(" ")}, ${bilderErgebnis.aufgenommen.length} Bilder${bilderErgebnis.reproduziert ? `, Motor-Seite=Spur: ${bilderErgebnis.reproduziert.gleich}` : ""}`);
process.exit(gesamt === "ROT" ? 1 : 0);
