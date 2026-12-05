// ===================================================================================
// BEST OF 3 (01.12., docs/design/dauer-tdm-minidm-01-12.md): ANKER fuer TDM als Serie von Gefechten.
//
// Die PP-Referenz (`tdm-pps-referenz.json`), die C2-Anker und die E1-Anker sind auf EIN Gefecht gezogen. Mit der Serie (Motor `TDM_SERIE`) summiert sich der
// Beitrag je Kaempfer ueber zwei bis drei Gefechte (engere Streuung des Anteils) und der Seitenstand ist die Zahl gewonnener Gefechte (Marge 1 bis 2).
// Dieses Skript misst auf derselben Kader-Familie (alle 45 Paare der zehn Teams, zwei Saatstroeme) je Kadergroesse k:
//   * `dauer-wert-faktor.json` -> `faktoren.tdm[k]`: Quantile p1..p99,5 des Anteils (`wert`) bei EINEM Gefecht (`qAlt`) und bei der Serie (`qNeu`) -- die
//     Quantil-Abbildung fuehrt den Serien-Wert auf die Skala der Referenz zurueck (wie bei den Buehnen, lib/resolve/dauer-nach-kadergroesse.ts);
//   Die E1-Anker (`duellSerie`) zieht danach `scripts/werte-dauer-tdm-anker.ts` (braucht die PP-Abbildung aus der TS-Bibliothek).
//
//   env -u NODE_OPTIONS OLY_FORM_MODUS=echt node scripts/miss-dauer-tdm-anker.mjs [Gefechte je Paar=6] [--schreibe]
// ===================================================================================
import { fileURLToPath } from "node:url";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { oeffneNodeSeite } from "./lib/node-arena-seite.mjs";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const N = Number(args.find((a) => !a.startsWith("--")) ?? 6);
const SCHREIBE = args.includes("--schreibe");
const KS = [2, 3, 4, 5, 6];
const STROEME = [0, 10000000];
const QP = [0.01, 0.05, 0.1, 0.25, 0.5, 0.75, 0.9, 0.95, 0.99, 0.995];

const familie = JSON.parse(readFileSync(path.join(WURZEL, "data/generated/kaderfamilie-live-save.json"), "utf8"));
const teamsNachName = new Map();
for (const v of familie.varianten) {
  if (!teamsNachName.has(v.heimName)) teamsNachName.set(v.heimName, v.heim);
  if (!teamsNachName.has(v.gastName)) teamsNachName.set(v.gastName, v.gast);
}
const KADER = [...teamsNachName.values()];
const PAARE = [];
for (let a = 0; a < KADER.length; a++) for (let b = a + 1; b < KADER.length; b++) PAARE.push([a, b]);

const seite = await oeffneNodeSeite(path.join(WURZEL, "public/mockups"));
if (process.env.OLY_FORM_MODUS) await seite.evaluate((m) => window.__arena.formModusMessung(m), process.env.OLY_FORM_MODUS);

// Quantil mit Interpolation.
const quantil = (arr, p) => { const s = [...arr].sort((a, b) => a - b); const i = (s.length - 1) * p; const lo = Math.floor(i); return s[lo] + (s[Math.min(lo + 1, s.length - 1)] - s[lo]) * (i - lo); };
const runde = (x, n = 3) => Math.round(x * 10 ** n) / 10 ** n;

async function messe(k, serie) {
  const werte = [], margen = [], takte = [], gefechte = [];
  for (const versatz of STROEME) {
    const roh = await seite.evaluate(([kader, paare, n, versatz, k, serie]) => {
      const A = window.__arena, st = window.setTimeout; window.setTimeout = () => 0;
      const vorher = A.tdmSerie(serie);
      try { return A.tdmGefechtSonde(kader, { gruppen: paare, n, versatz, jeSeite: k }); }
      finally { A.tdmSerie(vorher); window.setTimeout = st; }
    }, [KADER, PAARE, N, versatz, k, serie]);
    for (const ev of roh.events) {
      for (const t of ev.teilnehmer) werte.push(t.wert);
      margen.push(Math.abs(ev.teams[0].punkte - ev.teams[1].punkte));
      takte.push(ev.dauer);
    }
  }
  return { werte, margen, takte };
}

const faktor = {};
const zaehle = (arr, v) => arr.filter((x) => x === v).length;
for (const k of KS) {
  const alt = await messe(k, false), neu = await messe(k, true);
  faktor[k] = {
    qAlt: QP.map((p) => runde(quantil(alt.werte, p))),
    qNeu: QP.map((p) => runde(quantil(neu.werte, p))),
    p50: runde(quantil(neu.werte, 0.5) / quantil(alt.werte, 0.5)),
    p995: runde(quantil(neu.werte, 0.995) / quantil(alt.werte, 0.995)),
    marge: 1,
  };
  const mittel = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  console.log(`k=${k}  Wert p50 x${faktor[k].p50}  p99,5 x${faktor[k].p995}  Takte ${runde(mittel(alt.takte), 1)} -> ${runde(mittel(neu.takte), 1)}  Serien ${neu.margen.length}: 2:1 ${zaehle(neu.margen, 1)}, 3:0 ${zaehle(neu.margen, 3)}`);
}
seite.schliessen();

if (SCHREIBE) {
  const pw = path.join(WURZEL, "data/generated/dauer-wert-faktor.json");
  const w = JSON.parse(readFileSync(pw, "utf8"));
  w.faktoren.tdm = faktor;
  writeFileSync(pw, JSON.stringify(w, null, 1) + "\n");
    console.log("geschrieben: dauer-wert-faktor.json (tdm). Weiter mit: npx tsx scripts/werte-dauer-tdm-anker.ts --schreibe (E1-Anker duellSerie)");
}
