// HOCKEY-ROLLEN: ANKER-NAEHERUNG JE REGEL (28.11., docs/design/hockey-rollen-bau-28-11.md Abschnitt 5). Dieselbe Bauform wie
// scripts/miss-basketball-anker-proxy.mjs und miss-basketball-marge.mjs in einem: die vollstaendige Nachmessung der C2-/E1-Anker
// laeuft ueber frische Battle-Saves (Stunden); Hockey steht nur zweimal je Saison im Plan, das Rauschen des Bestands liegt ueber
// jeder Regel-Verschiebung. Diese Sonde rechnet deshalb die VERHAELTNISSE neu/alt direkt am Motor nach:
//   - PP: Spieltage aus 16 Duellen der Kader-Familie, je Einsatz der rohe PP-Wert (Referenz p50/p99,5 aus hockey-pps-referenz.json
//     je Feldgroesse und Rolle, Modus "roh"), je Tag der Beste; rTop = Median der Tagesbesten, rMed = Median aller Einsaetze.
//   - E1: Quantile der Tor-Siegmarge (Median, p75, p90, p97,5).
// Ausgabe je Feldgroesse: alt -> neu und das Verhaeltnis. Aufruf:
//   OLY_FORM_MODUS=echt node scripts/miss-hockey-rollen-anker.mjs [spieleJeVariante=48] [tage=400] [groessen=2,3,4,5,6] [--json]
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ladeKaderFamilieAusDatei } from "./lib/rangtreue-messung.mjs";
import { oeffneNodeSeite } from "./lib/node-arena-seite.mjs";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const JSON_AUS = process.argv.includes("--json");
const SPIELE = Number(args[0] || 48);
const TAGE = Number(args[1] || 400);
const GROESSEN = String(args[2] || "2,3,4,5,6").split(",").map(Number);
const refJson = JSON.parse(readFileSync(path.join(WURZEL, "data/generated/hockey-pps-referenz.json"), "utf8"));
const kader = ladeKaderFamilieAusDatei(path.join(WURZEL, "data/generated/kaderfamilie-live-save.json"));
const seite = await oeffneNodeSeite(path.join(WURZEL, "public/mockups"));
if (process.env.OLY_FORM_MODUS) await seite.evaluate((m) => window.__arena.formModusMessung(m), process.env.OLY_FORM_MODUS);

const quelle = readFileSync(path.join(WURZEL, "lib/resolve/pp-skala.ts"), "utf8");
const lies = (name) => Number(new RegExp(`${name}\\s*=\\s*([0-9.]+)`).exec(quelle)?.[1]);
const MAX = lies("PP_SKALA_ALT_MAX"), ANTEIL = lies("PP_SKALA_ALT_ANTEIL_MITTE");
if (!(MAX > 0) || !(ANTEIL > 0)) throw new Error("PP_SKALA_ALT_MAX/ANTEIL_MITTE nicht gefunden");
// Torwart: mit der Regel "rollen" liegt seine Basis je Feldgroesse auf der Feldspieler-Skala, er liest dann dieselbe Referenz wie
// die Feldspieler (lib/resolve/arena-pp-referenz.ts, `ppFuerArenaBoxscoreEintrag`); ohne Rollen die eigene Torwart-Referenz.
const pp = (wert, g, torwart, rollen) => {
  const r = (torwart && !rollen ? refJson.feldgroessenTorwart : refJson.feldgroessen)[String(g)] ?? refJson.feldgroessen[String(g)];
  const gamma = Math.log(ANTEIL) / Math.log(r.iMittel / r.iKrass);
  return wert <= 0 ? 0 : MAX * Math.pow(wert / r.iKrass, gamma);
};
const q = (l, p) => { const s = [...l].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : null; };
let z = 12345; const rnd = () => { z = (z * 1664525 + 1013904223) >>> 0; return z / 4294967296; };

const ergebnis = {};
console.log(`PP_SKALA_ALT_MAX=${MAX} ANTEIL_MITTE=${ANTEIL}; ${SPIELE} Spiele je Kader-Variante, ${TAGE} Tage zu 16 Duellen`);
for (const g of GROESSEN) {
  const aus = {};
  for (const regel of ["alt", "neu"]) {
    await seite.evaluate((r) => window.__arena.hockeyRollen(r), regel === "alt" ? "alt" : null);
    const x = await seite.evaluate(([n, fam, j]) => window.__arena.disziplinProbe("hockey", { n, kaderFamilie: fam, jeSeite: j, hockeyRollenDiag: true }), [SPIELE, kader.familie, g]);
    const spiele = [], margen = [], tore = [], werte = [];
    for (const v of x.varianten) for (const s of v.spiele) {
      spiele.push(s.teilnehmer.map((t) => pp(t.wert, g, t.torwart, regel === "neu")));
      for (const t of s.teilnehmer) if (!t.torwart) werte.push(t.wert);
      const m = Math.abs(s.hkTore[0] - s.hkTore[1]); if (m > 0) margen.push(m);
      tore.push(s.hkTore[0] + s.hkTore[1]);
    }
    z = 12345 + g;
    const tagesbeste = [], alle = [];
    for (const s of spiele) for (const w of s) alle.push(w);
    for (let t = 0; t < TAGE; t += 1) {
      let best = 0;
      for (let i = 0; i < 16; i += 1) for (const w of spiele[Math.floor(rnd() * spiele.length)]) if (w > best) best = w;
      tagesbeste.push(best);
    }
    aus[regel] = { rTop: q(tagesbeste, 0.5), rMed: q(alle, 0.5), n: spiele.length, mMed: q(margen, 0.5), m75: q(margen, 0.75), m90: q(margen, 0.9),
      m975: q(margen, 0.975), mMittel: margen.reduce((a, b) => a + b, 0) / Math.max(1, margen.length), tore: tore.reduce((a, b) => a + b, 0) / tore.length,
      feldMed: q(werte, 0.5), feldP995: q(werte, 0.995) };
  }
  await seite.evaluate(() => window.__arena.hockeyRollen(null));
  const a = aus.alt, n = aus.neu;
  const r = (x, y) => `${x.toFixed(2)} -> ${y.toFixed(2)} (x${(y / x).toFixed(3)})`;
  console.log(`jeSeite ${g} (${a.n} Spiele): rTop ${r(a.rTop, n.rTop)}  rMed ${r(a.rMed, n.rMed)}  Feldwert p50 ${r(a.feldMed, n.feldMed)} p99,5 ${r(a.feldP995, n.feldP995)}`);
  console.log(`           Tor-Siegmarge Mittel ${r(a.mMittel, n.mMittel)}, Median ${a.mMed} -> ${n.mMed}, p75 ${a.m75} -> ${n.m75}, p90 ${a.m90} -> ${n.m90}, p97,5 ${a.m975} -> ${n.m975}; Tore je Spiel ${a.tore.toFixed(2)} -> ${n.tore.toFixed(2)}`);
  ergebnis[g] = { rTop: n.rTop / a.rTop, rMed: n.rMed / a.rMed, marge: n.mMittel / a.mMittel };
}
if (JSON_AUS) console.log(JSON.stringify(ergebnis));
seite.schliessen();
