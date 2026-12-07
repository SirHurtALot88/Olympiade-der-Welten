// ===================================================================================
// SONDEN-GAST-SYMMETRIE (07.12., docs/design/sonden-gast-symmetrie-07-12.md)
//
// Frage der Projektleitung: Sind die Abnahmezahlen (rho in EINEM Spiel) verzerrt, weil der
// Aufstellungs-Rueckfall der Engine ohne gesetzte Aufstellung Heim nach Disziplinwert sortiert
// (beste n), Gast aber die ersten n im Array nimmt? Gemessen wird dieselbe Kader-Familie mit
// denselben Saaten in zwei Bedingungen:
//   alt    = wie miss-alle-disziplinen.mjs heute (Gastkader in Array-Reihenfolge)
//   mix    = (nur mit --bedingungen=...,mix) dieselben besten n wie `sym`, aber in einer festen, saatgebundenen
//            Zufallsreihenfolge: trennt die AUSWAHL (wer tritt an) von der PAARUNG (Brett i gegen Brett i)
//   sym    = --gast-sortiert (Gastkader nach Disziplinwert, s. familieGastSortiert in
//            scripts/lib/rangtreue-messung.mjs); der unveraenderte Rueckfall stellt dann auf
//            beiden Seiten die besten n
//
// Ausgabe je Disziplin und Bedingung: rho je Spiel (Median ueber die Paarungen = die Abnahmezahl
// von miss-alle-disziplinen.mjs, dazu Mittel ueber alle Spiele mit Standardfehler), Star auf
// Rang 1 / in den ersten zwei, Paartreue ab 15 Eignungspunkten (Definition wie
// miss-star-paartreue.mjs; Hockey ohne Torwart wie dort) und als Kontrolle, welcher Anteil der
// Gast-Starter zu den besten n des Gastkaders gehoert und wie gross die mittlere
// Eignungsdifferenz Heim- minus Gast-Starter ist.
//
//   node scripts/miss-sonden-gast-symmetrie.mjs [spiele] [disziplin ...] [--json=<datei>]
//
// Node-Motor, Messcache (scripts/lib/messcache.mjs) je Disziplin und Bedingung. Wertung und Engine
// werden nicht angefasst.
// ===================================================================================
import { fileURLToPath } from "node:url";
import { writeFileSync } from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import {
  auswerten, ohneTorwart, hatTorwart, median, rho, ladeKaderFamilieAusDatei, familieGastSortiert,
} from "./lib/rangtreue-messung.mjs";
import { messSchluessel, messeMitCache, cacheSchalterAusArgs, IST_CACHE_SCHALTER } from "./lib/messcache.mjs";
import { oeffneNodeSeite } from "./lib/node-arena-seite.mjs";

const MESSSKRIPT_VERSION = "miss-sonden-gast-symmetrie/1";
const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MOCKUPS = path.join(WURZEL, "public/mockups");
const args = process.argv.slice(2);
const CACHE_SCHALTER = cacheSchalterAusArgs(args);
const JSON_PFAD = args.find((a) => a.startsWith("--json="))?.slice("--json=".length) ?? null;
const pos = args.filter((a) => !a.startsWith("--") && !IST_CACHE_SCHALTER(a));
const SPIELE = Number(pos[0] || 24);
const BEDINGUNGEN = (args.find((a) => a.startsWith("--bedingungen="))?.slice("--bedingungen=".length) || "alt,sym").split(",");
const geladen = ladeKaderFamilieAusDatei(process.env.OLY_KADER_FAMILIE || path.join(WURZEL, "data/generated/kaderfamilie-live-save.json"));
if (!geladen) { console.error("Kader-Familie fehlt (data/generated/kaderfamilie-live-save.json)"); process.exit(1); }
const FAMILIE = geladen.familie;

const seite = await oeffneNodeSeite(MOCKUPS);
const NUR = pos.slice(1).length ? pos.slice(1) : await seite.evaluate(() => window.__arena.motoren());

function jeSpiel(teilnehmer) {
  if (teilnehmer.length < 2) return null;
  const star = teilnehmer.reduce((a, b) => (b.eig > a.eig ? b : a));
  let rang = 1;
  for (const t of teilnehmer) if (t !== star && t.wert > star.wert) rang++;
  let pg = 0, pr = 0;
  for (let i = 0; i < teilnehmer.length; i++) for (let j = i + 1; j < teilnehmer.length; j++) {
    const a = teilnehmer[i], b = teilnehmer[j], de = a.eig - b.eig;
    if (Math.abs(de) < 15) continue;
    pg++;
    const h = de > 0 ? a : b, t = de > 0 ? b : a;
    if (h.wert >= t.wert) pr++;
  }
  return { rang1: rang === 1, top2: rang <= 2, pg, pr };
}

function auswertung(d, x, familie) {
  const varianten = x.varianten.map((v, vi) => {
    const pop = hatTorwart(v.spiele) ? ohneTorwart(v.spiele) : v.spiele;
    const e = auswerten(pop);
    const eAlle = auswerten(v.spiele);
    const rhos = pop.map((s) => rho(s.teilnehmer)).filter((r) => !Number.isNaN(r));
    // Kontrolle Aufstellung: Gast-Starter (seite 1) gegen die besten n des Gastkaders dieser Paarung.
    const gastKader = familie[vi].gast, heimKader = familie[vi].heim;
    const dw = (p) => (p.d && p.d[d]) || 0;
    let treffer = 0, gesamt = 0, eigDiff = 0, eigDiffN = 0;
    for (const s of v.spiele) {
      const g = s.teilnehmer.filter((t) => t.seite === 1).map((t) => t.n);
      const h = s.teilnehmer.filter((t) => t.seite === 0).map((t) => t.n);
      if (!g.length) continue;
      const besteG = new Set([...gastKader].sort((a, b) => dw(b) - dw(a)).slice(0, g.length).map((p) => p.n));
      treffer += g.filter((n) => besteG.has(n)).length; gesamt += g.length;
      const mittel = (namen, kader) => namen.reduce((a, n) => a + dw(kader.find((p) => p.n === n) || {}), 0) / namen.length;
      if (h.length && g.length) { eigDiff += mittel(h, heimKader) - mittel(g, gastKader); eigDiffN++; }
    }
    let r1 = 0, t2 = 0, pg = 0, pr = 0, k = 0;
    for (const s of pop) { const j = jeSpiel(s.teilnehmer); if (!j) continue; k++; r1 += j.rang1; t2 += j.top2; pg += j.pg; pr += j.pr; }
    return { label: v.label, spiel: e.spiel, spielAlle: eAlle.spiel, saison: e.saison, rhos, r1, t2, k, pg, pr,
      gastBesteAnteil: gesamt ? treffer / gesamt : null, eigDiff: eigDiffN ? eigDiff / eigDiffN : null };
  });
  const alle = varianten.flatMap((v) => v.rhos);
  const mittel = alle.reduce((a, b) => a + b, 0) / alle.length;
  const sd = Math.sqrt(alle.reduce((a, b) => a + (b - mittel) ** 2, 0) / Math.max(1, alle.length - 1));
  const summe = (f) => varianten.reduce((a, v) => a + f(v), 0);
  const k = summe((v) => v.k), pg = summe((v) => v.pg);
  return {
    d, chassis: x.chassis, spiele: alle.length,
    rhoMedian: median(varianten.map((v) => v.spiel)), rhoMedianAlle: median(varianten.map((v) => v.spielAlle)), rhoMittel: mittel, rhoSE: sd / Math.sqrt(alle.length),
    rhoSaisonMedian: median(varianten.map((v) => v.saison)),
    starRang1: summe((v) => v.r1) / k, starTop2: summe((v) => v.t2) / k,
    paartreue: pg ? summe((v) => v.pr) / pg : null, paare: pg,
    gastBesteAnteil: summe((v) => (v.gastBesteAnteil ?? 0)) / varianten.length,
    eigDiff: summe((v) => (v.eigDiff ?? 0)) / varianten.length,
    jePaarung: varianten.map((v) => ({ label: v.label, spiel: v.spiel, saison: v.saison })),
  };
}

// "mix": die besten n je Paarung (n aus der alt-Messung) in einer festen Pseudozufallsreihenfolge vorne, der Rest dahinter.
function familieGastBesteGemischt(familie, d, nJe) {
  if (!nJe) throw new Error("mix braucht vorher die Bedingung alt (fuer n je Paarung)");
  const sortiert = familieGastSortiert(familie, d);
  return sortiert.map((v, vi) => {
    const n = nJe[vi], vorn = v.gast.slice(0, n), hinten = v.gast.slice(n);
    let z = 987654321 + vi * 7919;
    const zufall = () => ((z = (z * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let i = vorn.length - 1; i > 0; i--) { const j = Math.floor(zufall() * (i + 1)); [vorn[i], vorn[j]] = [vorn[j], vorn[i]]; }
    return { ...v, gast: [...vorn, ...hinten] };
  });
}

const ergebnisse = [];
try {
  for (const d of NUR) {
    const zeile = { d };
    let nGast = null;
    for (const bed of BEDINGUNGEN) {
      const familie = bed === "sym" ? familieGastSortiert(FAMILIE, d) : bed === "mix" ? familieGastBesteGemischt(FAMILIE, d, nGast) : FAMILIE;
      const schluessel = messSchluessel({
        disziplin: d, motor: "node", skriptVersion: MESSSKRIPT_VERSION, mockupVerzeichnis: MOCKUPS,
        parameter: { spiele: SPIELE, bedingung: bed, kader: createHash("sha256").update(JSON.stringify(familie)).digest("hex") },
      });
      const t0 = Date.now();
      const { ergebnis: x, ausCache } = await messeMitCache({ disziplin: `${d}#gast-${bed}`, schluessel, schalter: CACHE_SCHALTER },
        () => seite.evaluate(([d, n, f]) => window.__arena.disziplinProbe(d, { n, kaderFamilie: f }), [d, SPIELE, familie]));
      if (x.fehler) { zeile[bed] = { fehler: x.fehler }; continue; }
      if (bed === "alt") nGast = x.varianten.map((v) => (v.spiele[0] ? v.spiele[0].teilnehmer.filter((t) => t.seite === 1).length : 0));
      zeile[bed] = { ...auswertung(d, x, familie), sekunden: ausCache ? 0 : Math.round((Date.now() - t0) / 1000) };
    }
    ergebnisse.push(zeile);
    const f = (z) => z.fehler ? `FEHLER ${z.fehler}` : `rho ${z.rhoMedian.toFixed(3)} (Mittel ${z.rhoMittel.toFixed(3)} ± ${z.rhoSE.toFixed(3)}) `
      + `Star1 ${(z.starRang1 * 100).toFixed(0)} % Top2 ${(z.starTop2 * 100).toFixed(0)} % Paar ${z.paartreue == null ? "—" : (z.paartreue * 100).toFixed(1) + " %"} `
      + `GastBeste ${(z.gastBesteAnteil * 100).toFixed(0)} % ΔEig ${z.eigDiff.toFixed(1)} [${z.sekunden}s]`;
    for (const bed of BEDINGUNGEN) console.log(`${(bed === BEDINGUNGEN[0] ? d : "").padEnd(16)} ${bed}: ${f(zeile[bed])}`);
  }
} finally { seite.schliessen(); }
if (JSON_PFAD) writeFileSync(path.resolve(JSON_PFAD), JSON.stringify({ spiele: SPIELE, kaderQuelle: geladen.quelle, ergebnisse }, null, 2) + "\n");
