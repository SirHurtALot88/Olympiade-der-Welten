// PRUEFUNG SHOWCASE DOPPELBUEHNE (S2, 18.12.): spielt je Kadergroesse k ein ganzes Spiel in der Motor-Seite (Chromium, 4x) und liest dabei den Lesestand window.__showcaseIsoQa():
//   * Runden und Dauer (Buehnenuhr bis Spielende; Ziel bei k=6 etwa 4 Minuten, 3 bis 5 erlaubt),
//   * Abstand Ensemble-Figur zu ihrem Act im eingerueckten Zustand (hoechstens 1,6 m: Bild = Wertung, Kontakt nur bei echter Naehe),
//   * jeder Platz hat eine sichtbare Aufgabe (Act, Ensemble oder Helfer), kein Fehler in der Konsole,
//   * Nachbesserung S2 (18.12.): MINDESTABSTAND der Fusspunkte ueber ALLE gezeichneten Bilder (Engine fuehrt Buch, `abstandGesamt`): Ensemble untereinander und Helfer mindestens 1,0 m, Ensemble zum Act mindestens 0,9 m
//     (bei grossen Figuren mehr: Koerperbreite, `reserve` >= 0), eingerueckt hoechstens 1,6 m; dazu der Lesestand des HUD-Kopfbands (`hudErlebnis().showcase`: eine Kachel je Runde, Stand wie der Seitenstand).
// Aufruf: flock /tmp/oly-aufnahme.lock node scripts/pruefe-showcase-doppel-s2.mjs [--k=2,3,4,5,6] [--saaten=0,1,2]
import { chromium } from "playwright";
import { existsSync, createReadStream, statSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { sendungsrahmenAus, warteAufAnpfiff } from "./lib/arena-anpfiff.mjs";
import { pruefKader } from "./lib/pruefkader.mjs";

const PUBLIC = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public");
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".webp": "image/webp", ".woff2": "font/woff2", ".otf": "font/otf", ".ttf": "font/ttf" };
const args = process.argv.slice(2);
const flag = (n, d) => { const a = args.find((x) => x.startsWith("--" + n + "=")); return a ? a.slice(n.length + 3) : d; };
const KS = flag("k", "2,3,4,5,6").split(",").map(Number);
// "Saat" = Kaderlage: Paarung S mod 4 aus der Pruefkader-Datei (andere Figuren, andere Groessen) und der Kader um S Plaetze gedreht (andere Spieler-Ids, damit andere Rollen- und Reihenfolge-Entscheidungen);
// der Motor der Testseite hat ohne echten Kader nur die eine Spielsaat 1337.
const SAATEN = flag("saaten", "0,1,2").split(",").map(Number);
const dreh = (l, n) => l.slice(n % l.length).concat(l.slice(0, n % l.length));
const MIN_ENS = 1.0, MIN_ACT = 0.9, MAX_ENS_ACT = 1.6, TOL = 0.002;
const fest = ["/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", "/opt/pw-browsers/chromium-1194/chrome-linux/chrome"].find(existsSync);
const server = await new Promise((res) => { const s = createServer((req, rs) => { const u = new URL(req.url, "http://x"); let p = path.join(PUBLIC, decodeURIComponent(u.pathname)); try { if (statSync(p).isDirectory()) p = path.join(p, "index.html"); rs.writeHead(200, { "Content-Type": MIME[path.extname(p)] || "application/octet-stream" }); createReadStream(p).pipe(rs); } catch { rs.writeHead(404); rs.end(); } }).listen(0, "127.0.0.1", () => res(s)); });
const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu"] });
const famVon = (S) => pruefKader({ AV_FAMILIE: String(S % 4) });
const bericht = [];
let rot = 0;
try {
  for (const K of KS) for (const SAAT of SAATEN) {
    const seite = await (await browser.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
    const konsole = [];
    seite.on("pageerror", (e) => konsole.push("pageerror: " + e.message));
    seite.on("console", (m) => { if (m.type() === "error" && !/404/.test(m.text())) konsole.push(m.text().slice(0, 200)); });
    await seite.addInitScript(() => { window.AudioContext = undefined; window.webkitAudioContext = undefined; });
    await seite.goto(`http://127.0.0.1:${server.address().port}/mockups/battle-mode.html`, { waitUntil: "domcontentloaded" });
    await seite.waitForFunction(() => window.__arena && window.__arena.setDisc, null, { timeout: 60000 });
    const fam = famVon(SAAT); fam.heim = dreh(fam.heim, SAAT); fam.gast = dreh(fam.gast, SAAT);
    await seite.evaluate(([k, fam]) => { const a = window.__arena; a.arenaKern("neu"); a.showcaseRegel("neu"); a.kaderSetzen({ heim: fam.heim.slice(0, k), gast: fam.gast.slice(0, k) }); a.setDisc("showcase"); a.buehneJeSeiteQa(k); }, [K, fam]);
    await sendungsrahmenAus(seite, { countdown: true, finale: true, nachlauf: true });
    await seite.waitForTimeout(800);
    await seite.evaluate(() => document.getElementById("play").click());
    await warteAufAnpfiff(seite);
    const tempo = () => seite.evaluate(() => (document.getElementById("spd").textContent || "").trim());
    for (let i = 0; i < 6 && !(await tempo()).includes("4×"); i++) await seite.evaluate(() => document.getElementById("spd").click());
    let maxEingerueckt = 0, rahmen = 0, fern = 0, plaetzeOhne = 0, letzte = null, runden = new Set(), rollen = { act: 0, ensemble: 0, helfer: 0 };
    let vorbei = false, tEnde = 0, hudFehler = [], fernFaelle = [], fernDump = null;
    for (let n = 0; n < 4000 && !vorbei; n++) {
      const r = await seite.evaluate(() => ({ q: window.__showcaseIsoQa ? window.__showcaseIsoQa() : null, v: window.__arena.vorbei(), h: window.__arena.hudErlebnis ? window.__arena.hudErlebnis().showcase : null }));
      if (r.h && n % 20 === 0) {
        const h = r.h;
        if (h.rundenZahl !== K || h.runden.length !== K) hudFehler.push(`Rundenzahl ${h.runden.length}/${h.rundenZahl} statt ${K}`);
        for (const x of h.runden) if ((x.status === "offen") !== (x.gunst == null)) hudFehler.push(`Runde ${x.r}: Status ${x.status} und Gunst ${JSON.stringify(x.gunst)} passen nicht`);
        const sumG = h.runden.reduce((a, x) => [a[0] + (x.gunst ? x.gunst[0] : 0), a[1] + (x.gunst ? x.gunst[1] : 0)], [0, 0]);
        if (Math.abs(sumG[0] - h.gunst[0]) > K || Math.abs(sumG[1] - h.gunst[1]) > K) hudFehler.push(`Gunst-Summe ${h.gunst} weicht von den Runden ${sumG} ab`);
      } else if (!r.h && n % 20 === 0 && r.q && r.q.doppel) hudFehler.push("hudErlebnis().showcase fehlt");
      vorbei = r.v; const q = r.q;
      if (q && q.doppel) {
        letzte = q; runden.add(q.doppel.runde); tEnde = q.t; rahmen += 1;
        const d = q.doppel;
        // eingerueckt: ab dem zweiten Durchgang der Runde (die Pause davor reicht zum Einruecken)
        for (const f of d.rollen) {
          if (f.rolle === "ensemble" && f.abstand != null && d.t >= 2) { maxEingerueckt = Math.max(maxEingerueckt, f.abstand); if (f.abstand > 1.6) { fern += 1; if (fernFaelle.length < 2) fernFaelle.push(`${f.n} Runde ${d.runde} Durchgang ${d.t}: ${f.abstand} m`); if (!fernDump) fernDump = d.rollen; } }
          if (!["act", "ensemble", "helfer"].includes(f.rolle)) plaetzeOhne += 1;
        }
        if (n % 40 === 0) for (const f of d.rollen) rollen[f.rolle] = (rollen[f.rolle] || 0) + 1;
      }
      await seite.waitForTimeout(120);
    }
    const stand = letzte && letzte.doppel;
    const ag = stand && stand.abstandGesamt;
    const abst = ag ? { ensEns: ag.ensEns, actEns: ag.actEns, helfer: ag.helfer, reserve: ag.reserve, maxEingerueckt: ag.maxEingerueckt, bilder: ag.bilder } : null;
    const abstFehler = [];
    if (!abst) abstFehler.push("kein Abstand gemessen");
    else {
      if (abst.ensEns != null && abst.ensEns < MIN_ENS - TOL) abstFehler.push(`Ensemble untereinander ${abst.ensEns} < ${MIN_ENS}`);
      if (abst.helfer != null && abst.helfer < MIN_ENS - TOL) abstFehler.push(`Helfer ${abst.helfer} < ${MIN_ENS}`);
      if (abst.actEns != null && abst.actEns < MIN_ACT - TOL) abstFehler.push(`Act-Ensemble ${abst.actEns} < ${MIN_ACT}`);
      if (abst.reserve != null && abst.reserve < -TOL) abstFehler.push(`Koerperbreite unterschritten (Reserve ${abst.reserve})`);
      if (abst.maxEingerueckt > MAX_ENS_ACT + TOL) abstFehler.push(`eingerueckt ${abst.maxEingerueckt} > ${MAX_ENS_ACT}`);
    }
    const zeile = { k: K, saat: SAAT, abstand: abst, abstandFehler: abstFehler.slice(0, 4), hudFehler: [...new Set(hudFehler)].slice(0, 4), runden: [...runden].length, buehnenuhrS: Math.round(tEnde), maxEnsembleAbstandM: maxEingerueckt, rahmenZuFern: fern, fernFaelle, ...(process.env.PR_DUMP && fernDump ? { fernDump } : {}), plaetzeOhneAufgabe: plaetzeOhne, gunstEnde: stand && stand.gunst, rundenSieger: stand && stand.runden.map((r) => r.sieger), konsole: konsole.slice(0, 3) };
    bericht.push(zeile);
    if (fern > 0 || plaetzeOhne > 0 || konsole.length || [...runden].length !== K || abstFehler.length || hudFehler.length) rot += 1;
    console.log(JSON.stringify(zeile));
    await seite.context().close();
  }
} finally { await browser.close(); server.close(); }
console.log(rot ? `ROT: ${rot} Faelle` : "alles gruen");
process.exit(rot ? 1 : 0);
