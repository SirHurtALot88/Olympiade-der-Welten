// SPIELZEIT-REGEL: ANKER FUER "kurz" ABLEITEN UND SCHREIBEN (30.11., docs/design/lange-disziplinen-kuerzen-30-11.md Abschnitt 6).
// Liest die Ausgaben von scripts/miss-spielzeit-anker-proxy.mjs (--json) und schreibt in
//   data/generated/pp-skala-kalibrierung.json        `<d>SpielzeitAlt` = bisheriger Eintrag, `<d>` = rTop/rMed mit den Motor-Verhaeltnissen je Feldgroesse,
//   data/generated/ergebnis-skala-kalibrierung.json  `duellSpielzeitAlt` = bisheriges Duell, `duell` = Margen-Knoten mit dem Verhaeltnis der Siegmarge
//                                                    (nur Basketball: Punkte; Gewichtheben zaehlt Duelle, dort aendert sich die Marge nicht).
// Muster wie docs/design/basketball-puste-22-11.md Abschnitt 5 (aus dem Motor abgeleitet, nicht aus Battle-Saves). Idempotent: die Alt-Eintraege werden nur
// einmal angelegt; `kurz` wird immer aus dem Alt-Eintrag neu gerechnet.
// Aufruf: node scripts/schreibe-spielzeit-anker.mjs <anker-basketball.json> [<anker-gewichtheben.json>]
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { oeffneNodeSeite } from "./lib/node-arena-seite.mjs";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PP = path.join(WURZEL, "data/generated/pp-skala-kalibrierung.json");
const E1 = path.join(WURZEL, "data/generated/ergebnis-skala-kalibrierung.json");
const pp = JSON.parse(readFileSync(PP, "utf8"));
const e1 = JSON.parse(readFileSync(E1, "utf8"));
const r2 = (x) => Math.round(x * 100) / 100;
const mittel = (l) => l.reduce((a, b) => a + b, 0) / l.length;
const heute = new Date().toISOString().slice(0, 10);

for (const datei of process.argv.slice(2)) {
  const m = JSON.parse(readFileSync(datei, "utf8"));
  const d = m.disziplin;
  const g = m.aus; // je Feldgroesse
  const verhTop = (n) => g[n]?.verhaeltnisTop;
  const verhMed = (n) => g[n]?.verhaeltnisMed;
  const alle = Object.keys(g);
  const gesamtTop = mittel(alle.map((n) => verhTop(n))), gesamtMed = mittel(alle.map((n) => verhMed(n)));
  // --- REFERENZ (iMittel/iKrass/Quantile je Feldgroesse): die alte bleibt als `feldgroessenSpielzeitAlt`, `feldgroessen` ist die der kurzen Spielzeit ---
  const refPfad = path.join(WURZEL, "data/generated", `${d}-pps-referenz.json`);
  const refJson = JSON.parse(readFileSync(refPfad, "utf8"));
  if (!refJson.feldgroessenSpielzeitAlt) refJson.feldgroessenSpielzeitAlt = JSON.parse(JSON.stringify(refJson.feldgroessen));
  const seite = await oeffneNodeSeite(path.join(WURZEL, "public/mockups"));
  if (process.env.OLY_FORM_MODUS) await seite.evaluate((mo) => window.__arena.formModusMessung(mo), process.env.OLY_FORM_MODUS);
  for (const n of alle) {
    const alteRef = refJson.feldgroessenSpielzeitAlt[n];
    if (!alteRef) continue;
    const nr = g[n].neueReferenz;
    const neuRef = { ...alteRef, quantile: nr.quantile, iMittel: nr.iMittel, iKrass: nr.iKrass };
    // Drift-Wert des Demokaders (tests/basketball-pps-referenz-drift.test.ts): Median der Spielerwerte von 24 Spielen im Demokader mit der kurzen Spielzeit.
    if (d === "basketball") {
      const w = await seite.evaluate(([j]) => window.__arena.feldspielProbe("basketball", { n: 24, jeSeite: j }).spiele.flatMap((sp) => sp.spieler.map((x) => x.wert)), [Number(n)]);
      const so = [...w].sort((a, b) => a - b);
      neuRef.demoKaderMedianFuerDriftpruefung = so.length % 2 ? so[(so.length - 1) / 2] : (so[so.length / 2 - 1] + so[so.length / 2]) / 2;
      neuRef.demoKaderMedianFuerDriftpruefung = Math.round(neuRef.demoKaderMedianFuerDriftpruefung * 100) / 100;
    }
    refJson.feldgroessen[n] = neuRef;
  }
  refJson.spielzeitHinweis = `${heute} Spielzeit-Regel kurz (docs/design/lange-disziplinen-kuerzen-30-11.md): \`feldgroessen\` = alte Referenz mal das Verhaeltnis kurz/alt der Motor-Quantile (scripts/miss-spielzeit-anker-proxy.mjs), \`feldgroessenSpielzeitAlt\` = die Referenz bis zum 30.11.`;
  writeFileSync(refPfad, JSON.stringify(refJson, null, 1) + "\n");
  seite.schliessen?.();
  // --- PP (C2) ---
  const alt = pp.disziplinen[`${d}SpielzeitAlt`] ?? JSON.parse(JSON.stringify(pp.disziplinen[d]));
  pp.disziplinen[`${d}SpielzeitAlt`] = alt;
  const neu = JSON.parse(JSON.stringify(alt));
  for (const [n, f] of Object.entries(neu.feldgroessen ?? {})) {
    f.rTop = r2(f.rTop * (verhTop(n) ?? gesamtTop));
    f.rMed = r2(f.rMed * (verhMed(n) ?? gesamtMed));
  }
  neu.rTop = r2(alt.rTop * gesamtTop);
  neu.rMed = r2(alt.rMed * gesamtMed);
  neu.faktor = Math.round((5 / neu.rTop) * 10000) / 10000;
  neu.medianTagesbester = neu.rTop;
  neu.abgeleitet = `${heute} Spielzeit-Regel kurz: aus ${d}SpielzeitAlt mit den Motor-Verhaeltnissen je Feldgroesse (scripts/miss-spielzeit-anker-proxy.mjs, ${m.spiele} Spiele je Kader-Variante, ${m.tage} Tage), docs/design/lange-disziplinen-kuerzen-30-11.md`;
  pp.disziplinen[d] = neu;
  pp[`${d}SpielzeitQuellen`] = { gemessenAm: heute, verhaeltnisTop: Object.fromEntries(alle.map((n) => [n, r2(verhTop(n))])), verhaeltnisMed: Object.fromEntries(alle.map((n) => [n, r2(verhMed(n))])) };
  console.log(`${d} PP: rTop ${alt.rTop} -> ${neu.rTop}, rMed ${alt.rMed} -> ${neu.rMed}, Feldgroessen ${JSON.stringify(neu.feldgroessen)}`);
  // --- E1 (Siegmarge), nur Basketball ---
  const e = e1.disziplinen[d];
  if (e?.duell) {
    if (!e.duellSpielzeitAlt) e.duellSpielzeitAlt = JSON.parse(JSON.stringify(e.duell));
    if (d === "basketball" || d === "hockey") {
      const margen = alle.map((n) => g[n].verhaeltnisMarge).filter((x) => x != null);
      const gm = mittel(margen);
      const dn = JSON.parse(JSON.stringify(e.duellSpielzeitAlt));
      const skaliere = (knoten, f) => knoten.map((k) => Math.round(k * f * 1000) / 1000);
      dn.knoten = skaliere(dn.knoten, gm);
      for (const [n, f] of Object.entries(dn.feldgroessen ?? {})) f.knoten = skaliere(f.knoten, g[n]?.verhaeltnisMarge ?? gm);
      dn.abgeleitet = `${heute} Spielzeit-Regel kurz: Margen-Knoten der alten Spielzeit mal Verhaeltnis der Siegmarge (Median) je Feldgroesse, scripts/miss-spielzeit-anker-proxy.mjs`;
      e.duell = dn;
      e1[`${d}SpielzeitQuellen`] = { gemessenAm: heute, verhaeltnisMarge: Object.fromEntries(alle.map((n) => [n, r2(g[n].verhaeltnisMarge)])) };
      console.log(`${d} E1: Verhaeltnis Siegmarge ${margen.map(r2).join("/")}, Mittel ${r2(gm)}`);
    } else {
      e.duell = JSON.parse(JSON.stringify(e.duellSpielzeitAlt));
      console.log(`${d} E1: Duell-Zaehlung, Anker unveraendert (duellSpielzeitAlt = duell)`);
    }
  }
}
writeFileSync(PP, JSON.stringify(pp, null, 2) + "\n");
writeFileSync(E1, JSON.stringify(e1, null, 2) + "\n");
