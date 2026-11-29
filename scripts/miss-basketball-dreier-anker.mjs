// BASKETBALL-DREIER-SHOOTOUT: ANKER UND VERTEILUNGEN AM MOTOR (29.11., docs/design/basketball-dreier-bau-29-11.md).
//
// Muster scripts/miss-hockey-shootout-anker.mjs, ueber den Node-Motor und die Kader-Familie live-save, auf einem EIGENEN Saatstrom
// (saat0 500000), damit die Rangtreue-Messung (miss-alle-disziplinen.mjs, saat0 1337) nicht auf den Saaten misst, an denen
// kalibriert wurde. Kein Torwart: alle sind Schuetzen, der Spielerwert ist bdWert (¼ Treffer-Punkte + ¾ Wurfguete).
//   --e1   Margen-Knoten fuer die Ergebnisskala E1 (Quantile der Siegmarge an den Lagen ERGEBNIS_LAGEN), Team-Score (Punkte) und
//          Solo-Duelle (gewonnene Duelle), je Feldgroesse und Disziplin-weit.
//   --pp   PPS-Referenz (iMittel = p50, iKrass = p99,5 der Spielerwerte je Feldgroesse) und daraus die C2-Anker rTop/rMed (Median
//          der Tagesbesten aus 16 Duellen bzw. Median aller Einsaetze, Modus "roh").
//   --json=datei   schreibt die Messung; danach `python3 scripts/basketball-dreier-anker-eintragen.py datei` traegt sie in
//                  data/generated/{ergebnis-skala-kalibrierung,pp-skala-kalibrierung,basketball-pps-referenz}.json ein.
//
//   OLY_FORM_MODUS=echt node scripts/miss-basketball-dreier-anker.mjs [spieleJeVariante=48] [--e1] [--pp] [--json=datei]
//        [--groessen=2,3,4,5,6] [--modus=<json>]   (--modus: Messhebel-Objekt, z. B. eigene Konstanten fuer einen Zwischenstand)
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ladeKaderFamilieAusDatei } from "./lib/rangtreue-messung.mjs";
import { oeffneNodeSeite } from "./lib/node-arena-seite.mjs";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const wert = (n) => { const a = args.find((x) => x.startsWith(`--${n}=`)); return a ? a.slice(n.length + 3) : null; };
const N = Number(args.find((a) => !a.startsWith("--")) || 48);
const GROESSEN = (wert("groessen") || "2,3,4,5,6").split(",").map(Number).filter(Boolean);
const ALLES = !args.some((a) => a === "--e1" || a === "--pp");
const E1 = ALLES || args.includes("--e1"), PP = ALLES || args.includes("--pp");
const MODUS = wert("modus");
const JSON_AUS = wert("json");
const SAAT0 = Number(wert("saat") ?? 500000);

const familie = ladeKaderFamilieAusDatei(path.join(WURZEL, "data/generated/kaderfamilie-live-save.json"));
const seite = await oeffneNodeSeite(path.join(WURZEL, "public/mockups"));
if (process.env.OLY_FORM_MODUS) await seite.evaluate((m) => window.__arena.formModusMessung(m), process.env.OLY_FORM_MODUS);

const esQuelle = readFileSync(path.join(WURZEL, "lib/resolve/ergebnis-skala.ts"), "utf8");
const LAGEN = JSON.parse((/ERGEBNIS_LAGEN[^=]*=\s*(?:Object\.freeze\()?(\[[^\]]+\])/.exec(esQuelle) || [])[1] || "null");
if (!Array.isArray(LAGEN)) throw new Error("ERGEBNIS_LAGEN nicht gefunden");
const ppQuelle = readFileSync(path.join(WURZEL, "lib/resolve/pp-skala.ts"), "utf8");
const lies = (name) => Number(new RegExp(`${name}\\s*=\\s*([0-9.]+)`).exec(ppQuelle)?.[1]);
const MAX = lies("PP_SKALA_ALT_MAX"), ANTEIL = lies("PP_SKALA_ALT_ANTEIL_MITTE");

const q = (l, p) => { const s = [...l].sort((a, b) => a - b); if (!s.length) return null; const i = Math.min(s.length - 1, Math.max(0, p * (s.length - 1))); const a = Math.floor(i), b = Math.ceil(i); return s[a] + (s[b] - s[a]) * (i - a); };
const r3 = (x) => Math.round(x * 1000) / 1000;
let z0 = 12345; const rnd = () => { z0 = (z0 * 1664525 + 1013904223) >>> 0; return z0 / 4294967296; };

const aus = { gemessenAm: new Date().toISOString(), spieleJeVariante: N, varianten: familie.familie.length, saat0: SAAT0, groessen: {} };
for (const wertung of E1 ? ["team", "solo"] : ["team"]) {
  for (const g of GROESSEN) {
    const modus = { ...(MODUS ? JSON.parse(MODUS) : {}), wertung };
    await seite.evaluate((m) => window.__arena.basketballFormat(m), modus);
    const x = await seite.evaluate(([n, fam, j, s0]) => window.__arena.disziplinProbe("basketball", { n, kaderFamilie: fam, jeSeite: j, dreierDiag: true, saat0: s0 }),
      [N, familie.familie, g, SAAT0]);
    const margen = [], punkte = [], werte = [], spiele = [];
    for (const v of x.varianten) for (const s of v.spiele) {
      for (const t of s.teilnehmer) werte.push(t.wert);
      spiele.push(s.teilnehmer.map((t) => t.wert));
      const m = Math.abs(s.bdSeiten[0] - s.bdSeiten[1]); if (m > 0) margen.push(m);
      punkte.push(s.bdPunkte[0] + s.bdPunkte[1]);
    }
    const e = (aus.groessen[g] ||= {});
    if (wertung === "team") {
      e.punkteJeSpiel = r3(punkte.reduce((a, b) => a + b, 0) / punkte.length);
      e.e1Team = { knoten: LAGEN.map((l) => r3(q(margen, l))), n: margen.length, remis: r3(1 - margen.length / spiele.length) };
      const ref = { iMittel: r3(q(werte, 0.5)), iKrass: r3(q(werte, 0.995)), quantile: Object.fromEntries([["p1", 0.01], ["p5", 0.05], ["p10", 0.1], ["p25", 0.25], ["p50", 0.5], ["p75", 0.75], ["p90", 0.9], ["p95", 0.95], ["p99", 0.99], ["p99_5", 0.995], ["p99_9", 0.999]].map(([k, p]) => [k, r3(q(werte, p))])), spielerwerte: werte.length, fixtures: spiele.length };
      e.referenz = ref;
      const gamma = Math.log(ANTEIL) / Math.log(ref.iMittel / ref.iKrass);
      const pp = (w) => (w <= 0 ? 0 : MAX * Math.pow(w / ref.iKrass, gamma));
      z0 = 12345 + g;
      const tagesbeste = [], alle = [];
      for (const s of spiele) for (const w of s) alle.push(pp(w));
      for (let tg = 0; tg < 400; tg += 1) { let best = 0; for (let i = 0; i < 16; i += 1) for (const w of spiele[Math.floor(rnd() * spiele.length)]) best = Math.max(best, pp(w)); tagesbeste.push(best); }
      e.c2 = { rTop: Math.round(q(tagesbeste, 0.5) * 100) / 100, rMed: Math.round(q(alle, 0.5) * 100) / 100 };
      console.log(`${g} je Seite (${spiele.length} Spiele): Punkte/Spiel ${e.punkteJeSpiel}  Remis ${(e.e1Team.remis * 100).toFixed(1)} %  Referenz p50 ${ref.iMittel} p99,5 ${ref.iKrass}  C2 rTop ${e.c2.rTop} rMed ${e.c2.rMed}`);
      console.log(`   E1 Team-Knoten ${e.e1Team.knoten.join(" ")}`);
    } else {
      e.e1Solo = { knoten: LAGEN.map((l) => r3(q(margen, l))), n: margen.length, remis: r3(1 - margen.length / spiele.length) };
      console.log(`${g} je Seite Solo-Duelle: Remis ${(e.e1Solo.remis * 100).toFixed(1)} %, Knoten ${e.e1Solo.knoten.join(" ")}`);
    }
  }
}
await seite.evaluate(() => window.__arena.basketballFormat(null));
if (JSON_AUS) writeFileSync(JSON_AUS, JSON.stringify(aus, null, 1));
seite.schliessen?.();
