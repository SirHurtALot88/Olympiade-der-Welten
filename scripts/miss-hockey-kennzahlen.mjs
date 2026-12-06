// HOCKEY: STAR UND PAARTREUE NEBEN RHO (01.12., docs/design/hockey-kuerzer-01-12.md). Die ehrlichere Abnahme aus CLAUDE.md
// („Die Abnahme jeder Disziplin“): steht der Star oben, und werden Paare mit Abstand richtig geordnet -- nicht nur die nackte Rangkorrelation.
// Je Spiel der Kader-Familie (live-save, Node-Motor, OLY_FORM_MODUS wie miss-alle-disziplinen.mjs):
//   rho        Spearman Eignung gegen Spielerwert, alle Teilnehmer bzw. nur Feldspieler (Mittel je Spiel, Median ueber die Paarungen)
//   Star       der eignungsbeste Teilnehmer (alle 12) bzw. Feldspieler: Anteil der Spiele auf Wertrang 1, in den ersten zwei, auf dem letzten Rang
//   Paartreue  Anteil richtig geordneter Paare mit mindestens 5 / 10 / 15 Eignungspunkten Abstand (alle Teilnehmer, alle Spiele)
// Aufruf: OLY_FORM_MODUS=echt node scripts/miss-hockey-kennzahlen.mjs [spiele=48] [--je-seite=6] [--saat0=1337] [--spielzeit=alt|kurz|<json>]
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ladeKaderFamilieAusDatei, rho } from "./lib/rangtreue-messung.mjs";
import { oeffneNodeSeite } from "./lib/node-arena-seite.mjs";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const arg = (n) => (process.argv.find((a) => a.startsWith(`--${n}=`)) ?? "").slice(n.length + 3) || null;
const SPIELE = Number(process.argv.slice(2).find((a) => !a.startsWith("--")) || 48);
const JE_SEITE = Number(arg("je-seite") || 6);
const SAAT0 = arg("saat0") ? Number(arg("saat0")) : null;
const SPIELZEIT = arg("spielzeit");
const familie = ladeKaderFamilieAusDatei(path.join(WURZEL, "data/generated/kaderfamilie-live-save.json")).familie;
const seite = await oeffneNodeSeite(path.join(WURZEL, "public/mockups"));
if (process.env.OLY_FORM_MODUS) await seite.evaluate((m) => window.__arena.formModusMessung(m), process.env.OLY_FORM_MODUS);
if (SPIELZEIT) await seite.evaluate((w) => window.__arena.spielzeit(w), SPIELZEIT.startsWith("{") ? JSON.parse(SPIELZEIT) : SPIELZEIT);
const x = await seite.evaluate(([n, fam, j, s0]) => window.__arena.disziplinProbe("hockey", { n, kaderFamilie: fam, jeSeite: j, ...(s0 != null ? { saat0: s0 } : {}) }),
  [SPIELE, familie, JE_SEITE, SAAT0]);
seite.schliessen();

const median = (l) => { const s = [...l].sort((a, b) => a - b); return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };
const mittel = (l) => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length);
const rhoJe = (nurFeld) => median(x.varianten.map((v) => mittel(v.spiele.map((s) => rho(s.teilnehmer.filter((t) => !(nurFeld && t.torwart)))).filter((r) => !Number.isNaN(r)))));
const star = (nurFeld) => {
  let n = 0, r1 = 0, r2 = 0, letzt = 0;
  for (const v of x.varianten) for (const s of v.spiele) {
    const ts = s.teilnehmer.filter((t) => !(nurFeld && t.torwart));
    if (ts.length < 2) continue;
    const st = ts.reduce((a, b) => (b.eig > a.eig ? b : a));
    const rang = 1 + ts.filter((t) => t.wert > st.wert).length;
    n += 1; r1 += rang === 1; r2 += rang <= 2; letzt += rang === ts.length;
  }
  return { rang1: r1 / n, ersteZwei: r2 / n, letzter: letzt / n };
};
const paar = (abstand) => {
  let ok = 0, alle = 0;
  for (const v of x.varianten) for (const s of v.spiele) {
    const ts = s.teilnehmer;
    for (let i = 0; i < ts.length; i += 1) for (let j = i + 1; j < ts.length; j += 1) {
      const d = ts[i].eig - ts[j].eig;
      if (Math.abs(d) < abstand) continue;
      alle += 1; ok += (d > 0) === (ts[i].wert - ts[j].wert > 0);
    }
  }
  return ok / Math.max(1, alle);
};
const p = (z) => (z * 100).toFixed(1).padStart(5) + " %";
const sa = star(false), sf = star(true);
console.log(`Hockey, ${SPIELE} Spiele je Paarung, ${x.varianten.length} Paarungen, ${JE_SEITE} je Seite${SPIELZEIT ? `, Spielzeit ${SPIELZEIT}` : ""}${SAAT0 != null ? `, saat0 ${SAAT0}` : ""}`);
console.log(`rho je Spiel        alle ${rhoJe(false).toFixed(3)}   nur Feldspieler ${rhoJe(true).toFixed(3)}`);
console.log(`Star (alle)         Rang 1 ${p(sa.rang1)}   erste zwei ${p(sa.ersteZwei)}   letzter ${p(sa.letzter)}`);
console.log(`Star (Feldspieler)  Rang 1 ${p(sf.rang1)}   erste zwei ${p(sf.ersteZwei)}   letzter ${p(sf.letzter)}`);
console.log(`Paartreue           >=5 ${p(paar(5))}   >=10 ${p(paar(10))}   >=15 ${p(paar(15))}`);
