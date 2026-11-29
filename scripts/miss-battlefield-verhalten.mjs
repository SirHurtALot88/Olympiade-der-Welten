// ===================================================================================
// BATTLEFIELD-VERHALTENS-SONDE (28.11., Stufe 0 aus docs/design/battlefield-konzept-28-11.md, Messung
// docs/design/battlefield-bau-28-11.md): WAS die Kaempfer im Fuenf-Punkte-Pod tun, nicht nur wer gewinnt.
//
// Je Feldgroesse ein Vier-Team-Pod je Vierergruppe (dieselbe Gruppenauswahl wie
// scripts/miss-battlefield-pod-ffa-abnahme.mjs, Kader-Familie live-save), Format waehlbar. Aus dem Takt-Protokoll
// (`spieleBattlefieldPod(..., {protokoll:true}).gefecht`) wird fuer jeden Kaempfer und Takt der Zustand ZUR
// TAKTENDE gelesen (Schnappschuss nach Kampf und Planung -- dieselbe Sicht wie die Tabelle in Abschnitt 1 des Konzepts,
// dort war ein K.o. im selben Takt schon "raus") und zusaetzlich zur HANDLUNGSZEIT rekonstruiert (nach Respawn und
// Ankunft, vor Kampf und Planung; Spalte "HZ"):
//   kampf      am Ort mit mindestens einem Gegner
//   ruhig      am EIGENEN Ort ohne Gegner und ohne fremden Eroberungsbalken ("steht auf eroberten Punkten")
//   erobern    am fremden/neutralen Ort ohne Gegner (oder Abwehr eines fremden Balkens)
//   unterwegs  zwischen Orten oder an der Ecke (auch direkt nach dem Respawn)
//   raus       ausgeschaltet, wartet auf den Respawn
// dazu je Pod: Mitte besetzt (Anteil der Takte mit einer Figur an der Mitte), Mitte besetzt / in Besitz bis Takt 5,
// erster Takt in Besitz, Ort-Zeit mit Kampf / mit drei oder mehr Teams, K.o. und Besitzwechsel je Spiel, Dauer,
// Ende, Schneeball (Platz 1 mit mehr als doppelt so vielen Punkten wie Platz 2) und der Kampfrichterwert je Rolle.
//
//   node scripts/miss-battlefield-verhalten.mjs [--format=domination5|domination5frei] [--je-seite=2..6]
//        [--gruppen=30] [--versatz=0] [--d5='{...}'] [--d5frei='{...}'] [--chromium] [--json=<datei>]
//
// Standard: Node-Motor (kein Browser); OLY_FORM_MODUS=echt wie in der Abnahme.
// ===================================================================================
import { fileURLToPath, pathToFileURL } from "node:url";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const wert = (name) => { const a = args.find((x) => x.startsWith(`--${name}=`)); return a ? a.slice(name.length + 3) : null; };
const hat = (name) => args.includes(`--${name}`);
function parseListe(roh) {
  if (!roh) return [2, 3, 4, 5, 6];
  const b = roh.match(/^(\d+)\.\.(\d+)$/);
  if (b) return Array.from({ length: Number(b[2]) - Number(b[1]) + 1 }, (_, i) => Number(b[1]) + i);
  return roh.split(",").map(Number);
}
const FORMAT = wert("format") || "domination5";
const JE_SEITE = parseListe(wert("je-seite"));
const GRUPPEN_ANZAHL = Number(wert("gruppen") || 30);
const VERSATZ = Number(wert("versatz") || 0);
const D5 = wert("d5");
const D5F = wert("d5frei");
const JSON_AUS = wert("json");
const MITTE = 2;

const familie = JSON.parse(readFileSync(path.join(WURZEL, "data/generated/kaderfamilie-live-save.json"), "utf8"));
const teamsNachName = new Map();
for (const v of familie.varianten) {
  if (!teamsNachName.has(v.heimName)) teamsNachName.set(v.heimName, v.heim);
  if (!teamsNachName.has(v.gastName)) teamsNachName.set(v.gastName, v.gast);
}
const KADER = [...teamsNachName.values()];
const T = KADER.length;
const ALLE4 = [];
for (let a = 0; a < T; a++) for (let b = a + 1; b < T; b++) for (let c = b + 1; c < T; c++) for (let d = c + 1; d < T; d++) ALLE4.push([a, b, c, d]);
const schritt = Math.max(1, Math.floor(ALLE4.length / Math.max(1, GRUPPEN_ANZAHL)));
const GRUPPEN4 = ALLE4.filter((_, i) => i % schritt === 0).slice(0, GRUPPEN_ANZAHL);

let seite, schliessen;
if (hat("chromium")) {
  const { chromium } = await import("playwright");
  const fest = "/opt/pw-browsers/chromium-1194/chrome-linux/chrome";
  const browser = await chromium.launch(existsSync(fest) ? { executablePath: fest } : {});
  seite = await browser.newPage();
  await seite.addInitScript(() => { window.AudioContext = undefined; });
  await seite.goto(pathToFileURL(path.join(WURZEL, "public/mockups/battle-mode.html")).href);
  await seite.waitForFunction(() => window.__arena && window.__arena.spieleBattlefieldPod, null, { timeout: 60000 });
  schliessen = () => browser.close();
} else {
  const { oeffneNodeSeite } = await import("./lib/node-arena-seite.mjs");
  seite = await oeffneNodeSeite(path.join(WURZEL, "public", "mockups"));
  schliessen = () => seite.schliessen();
}

// Zustand jedes Kaempfers zur Handlungszeit von Takt t (s. Kopfkommentar).
function zustaende(g, ti) {
  const vor = ti === 0 ? g.start : g.takte[ti - 1];
  const tk = g.takte[ti];
  const respawn = new Set(), ankunft = new Map();
  for (const e of tk.ereignisse) {
    if (e.typ === "respawn") respawn.add(e.wer);
    if (e.typ === "ankunft") ankunft.set(e.wer, e.ort);
  }
  const ort = vor.k.map((k, i) => {
    if (k.raus) return respawn.has(i) ? "unterwegs" : "raus";
    if (k.ort != null) return k.ort;
    if (k.nach != null) return ankunft.has(i) ? ankunft.get(i) : "unterwegs";
    return "unterwegs";
  });
  return { vor, ort };
}

function auswertenPod(e, kaempferSeiten) {
  const g = e.gefecht;
  const zeit = { kampf: 0, ruhig: 0, erobern: 0, unterwegs: 0, raus: 0 };
  const zeitHz = { kampf: 0, ruhig: 0, erobern: 0, unterwegs: 0, raus: 0 };
  const zuordnen = (z, ort, orte) => {
    const seitenAm = Array.from({ length: 5 }, () => new Set());
    ort.forEach((o, i) => { if (typeof o === "number") seitenAm[o].add(kaempferSeiten[i]); });
    ort.forEach((o, i) => {
      if (typeof o !== "number") { z[o]++; return; }
      const s = kaempferSeiten[i], st = orte[o];
      if ([...seitenAm[o]].some((x) => x !== s)) z.kampf++;
      else if (st.besitz === s && !(st.erobertVon != null && st.erobertVon !== s && st.fortschritt > 0)) z.ruhig++;
      else z.erobern++;
    });
    return seitenAm;
  };
  let mitteBesitz = 0, mitteBesetzt = 0, mitteErstBesetzt = null, mitteErstBesitz = null, ortKampf = 0, ortDrei = 0, ortZeit = 0, kos = 0, wechsel = 0;
  for (let ti = 0; ti < g.takte.length; ti++) {
    const { vor, ort } = zustaende(g, ti);
    const seitenAm = zuordnen(zeitHz, ort, vor.orte);
    const tk = g.takte[ti];
    zuordnen(zeit, tk.k.map((k) => (k.raus ? "raus" : k.ort != null ? k.ort : "unterwegs")), tk.orte);
    if (seitenAm[MITTE].size > 0) { mitteBesetzt++; if (mitteErstBesetzt == null) mitteErstBesetzt = ti + 1; }
    if (g.takte[ti].orte[MITTE].besitz != null) mitteBesitz++;
    if (mitteErstBesitz == null && g.takte[ti].orte[MITTE].besitz != null) mitteErstBesitz = ti + 1;
    for (const sa of seitenAm) { ortZeit++; if (sa.size >= 2) ortKampf++; if (sa.size >= 3) ortDrei++; }
    for (const ev of g.takte[ti].ereignisse) { if (ev.typ === "ko") kos++; if (ev.typ === "erobert") wechsel++; }
  }
  const summe = Object.values(zeit).reduce((a, b) => a + b, 0) || 1;
  const summeHz = Object.values(zeitHz).reduce((a, b) => a + b, 0) || 1;
  const pkt = e.teams.map((t) => t.punkte).sort((a, b) => b - a);
  return {
    anteil: Object.fromEntries(Object.entries(zeit).map(([k, v]) => [k, v / summe])),
    anteilHz: Object.fromEntries(Object.entries(zeitHz).map(([k, v]) => [k, v / summeHz])),
    mitteBesetzt: mitteBesetzt / Math.max(1, g.takte.length), mitteBesitz: mitteBesitz / Math.max(1, g.takte.length),
    mitteBis5: mitteErstBesetzt != null && mitteErstBesetzt <= 5, mitteBesitzBis5: mitteErstBesitz != null && mitteErstBesitz <= 5,
    mitteErstBesitz, ortKampf: ortKampf / Math.max(1, ortZeit), ortDrei: ortDrei / Math.max(1, ortZeit), kos, wechsel,
    dauer: e.dauer, ende: e.ende, schneeball: pkt[1] > 0 ? pkt[0] > 2 * pkt[1] : pkt[0] > 0,
    rollen: e.boxscore.map((b) => ({ slot: b.slot, wert: b.wert })),
  };
}

const ergebnis = [];
try {
  if (process.env.OLY_FORM_MODUS) await seite.evaluate((m) => window.__arena.formModusMessung(m), process.env.OLY_FORM_MODUS);
  if (D5) await seite.evaluate((j) => window.__arena.battlefieldD5(JSON.parse(j)), D5);
  if (D5F) await seite.evaluate((j) => window.__arena.battlefieldD5frei(JSON.parse(j)), D5F);
  for (const js of JE_SEITE) {
    const pods = [];
    for (let gi = 0; gi < GRUPPEN4.length; gi++) {
      const teams = GRUPPEN4[gi].map((i) => KADER[i]);
      const saat = (1337 + VERSATZ + gi * 104729) >>> 0;
      const e = await seite.evaluate(([teams, saat, js, format]) => {
        const st = window.setTimeout; window.setTimeout = () => 0;
        try {
          const r = window.__arena.spieleBattlefieldPod(teams, saat, null, { formSaat: saat, jeSeite: js, format, protokoll: true });
          const g = r.gefecht;
          return { dauer: r.dauer, ende: r.ende, teams: r.teams, boxscore: r.boxscore,
            seiten: g.kaempfer.map((k) => k.side),
            gefecht: { start: { k: g.start.k, orte: g.start.orte }, takte: g.takte.map((t) => ({ ereignisse: t.ereignisse, k: t.k, orte: t.orte })) } };
        } finally { window.setTimeout = st; }
      }, [teams, saat, js, FORMAT]);
      pods.push(auswertenPod(e, e.seiten));
    }
    const m = (f) => pods.reduce((a, p) => a + f(p), 0) / pods.length;
    const rollen = {};
    for (const p of pods) for (const r of p.rollen) { const x = (rollen[r.slot] ||= { s: 0, n: 0 }); x.s += r.wert; x.n++; }
    const gesamtMittel = 100 / (4 * js);
    ergebnis.push({
      jeSeite: js, pods: pods.length,
      kampf: m((p) => p.anteil.kampf), ruhig: m((p) => p.anteil.ruhig), erobern: m((p) => p.anteil.erobern),
      unterwegs: m((p) => p.anteil.unterwegs), raus: m((p) => p.anteil.raus),
      kampfHz: m((p) => p.anteilHz.kampf), ruhigHz: m((p) => p.anteilHz.ruhig), rausHz: m((p) => p.anteilHz.raus),
      mitteBesetzt: m((p) => p.mitteBesetzt), mitteBesitz: m((p) => p.mitteBesitz), mitteBis5: m((p) => (p.mitteBis5 ? 1 : 0)), mitteBesitzBis5: m((p) => (p.mitteBesitzBis5 ? 1 : 0)),
      mitteNie: pods.filter((p) => p.mitteErstBesitz == null).length,
      mitteErstBesitz: (() => { const l = pods.map((p) => p.mitteErstBesitz).filter((x) => x != null).sort((a, b) => a - b); return l.length ? l[Math.floor(l.length / 2)] : null; })(),
      ortKampf: m((p) => p.ortKampf), ortDrei: m((p) => p.ortDrei), kos: m((p) => p.kos), wechsel: m((p) => p.wechsel),
      dauer: m((p) => p.dauer), endeLimit: m((p) => (p.ende === "limit" ? 1 : 0)), schneeball: m((p) => (p.schneeball ? 1 : 0)),
      rollen: Object.fromEntries(Object.entries(rollen).map(([k, x]) => [k, +(x.s / x.n / gesamtMittel).toFixed(2)])),
    });
  }
} finally {
  await schliessen();
}

const p = (v) => (100 * v).toFixed(0).padStart(3) + " %";
console.log(`Battlefield-Verhalten, Format ${FORMAT}, ${GRUPPEN4.length} Vier-Team-Pods je Feldgroesse, Strom ${VERSATZ}${process.env.OLY_FORM_MODUS ? ", Form " + process.env.OLY_FORM_MODUS : ""}`);
console.log("k  Kampf  ruhig  erobern unterw.  raus | HZ: Kampf ruhig  raus | Mitte besetzt  bis T5  Besitz<=T5  erster Besitz (Median, nie)  Besitz-Anteil | Ort Kampf  >=3 Teams | K.o.  Wechsel  Dauer  Limit  Schneeball | Wert je Rolle (1 = Mittel)");
for (const r of ergebnis) {
  console.log(`${r.jeSeite}  ${p(r.kampf)}  ${p(r.ruhig)}  ${p(r.erobern)}  ${p(r.unterwegs)}  ${p(r.raus)} |   ${p(r.kampfHz)} ${p(r.ruhigHz)} ${p(r.rausHz)} |    ${p(r.mitteBesetzt)}   ${p(r.mitteBis5)}     ${p(r.mitteBesitzBis5)}    Takt ${String(r.mitteErstBesitz ?? "—").padStart(2)} (nie ${r.mitteNie})   ${p(r.mitteBesitz)}   |   ${p(r.ortKampf)}     ${p(r.ortDrei)} | ${r.kos.toFixed(0).padStart(4)}  ${r.wechsel.toFixed(1).padStart(6)}  ${r.dauer.toFixed(0).padStart(4)} s ${p(r.endeLimit)}   ${p(r.schneeball)}  | ${Object.entries(r.rollen).map(([k, v]) => k + " " + v).join(", ")}`);
}
if (JSON_AUS) writeFileSync(JSON_AUS, JSON.stringify({ format: FORMAT, versatz: VERSATZ, ergebnis }, null, 2));
process.exit(0);
