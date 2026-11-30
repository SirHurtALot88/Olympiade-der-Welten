// ===================================================================================
// DAUER NACH KADERGROESSE (30.11., docs/design/dauer-nach-kadergroesse-30-11.md): WERT-FAKTOREN je Disziplin und Kadergroesse k.
//
// Die PP-Referenz (`<d>-pps-referenz.json`), die C2-Anker und die E1-Anker sind auf die Blockzahl gezogen, die die Disziplin bei der Ziehung
// hatte (Showcase/Speed-Schach: drei Bloecke, Eiskunstlauf/Fechten/Tennis: einer). Mit der Blockzahl nach k wachsen die Roh-Summen eines Spiels.
// Dieses Skript misst das Verhaeltnis (Dauer-Regel "neu" gegen "alt") auf derselben Kader-Familie und denselben Saaten:
//   qAlt / qNeu Quantile p1..p99,5 der Spieler-Werte (`wert`) je Regel -> Quantil-Abbildung neu -> alt (die PP-Verteilung bleibt gleich,
//               auch wenn mehr Bloecke die Streuung verengen); p50 / p995 sind die Verhaeltnisse der beiden Anker (Rueckfall, Anzeige)
//   marge       Median |Seitenstand-Differenz| -> skaliert die E1-Marge (nur Punkte-Margen: Showcase, Eiskunstlauf im Team-Score)
// und schreibt data/generated/dauer-wert-faktor.json.
//
//   env -u NODE_OPTIONS OLY_FORM_MODUS=echt node scripts/miss-dauer-wert-faktor.mjs [spiele=24] [--schreibe]
// ===================================================================================
import { fileURLToPath } from "node:url";
import { writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import { ladeKaderFamilieAusDatei } from "./lib/rangtreue-messung.mjs";
import { oeffneNodeSeite } from "./lib/node-arena-seite.mjs";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const SPIELE = Number(args.find((a) => !a.startsWith("--")) ?? 24);
const SCHREIBE = args.includes("--schreibe");
const DISZ = ["showcase", "speed-schach", "eiskunstlauf", "fechten", "tennis"];
const KS = [2, 3, 4, 5, 6];
const fam = ladeKaderFamilieAusDatei(process.env.OLY_KADER_FAMILIE ?? path.join(WURZEL, "data/generated/kaderfamilie-live-save.json"));
if (!fam) throw new Error("Kader-Familie fehlt");

const seite = await oeffneNodeSeite(path.join(WURZEL, "public/mockups"));
if (process.env.OLY_FORM_MODUS) await seite.evaluate((m) => window.__arena.formModusMessung(m), process.env.OLY_FORM_MODUS);
const quantil = (arr, p) => { const s = [...arr].sort((a, b) => a - b); const i = (s.length - 1) * p; const lo = Math.floor(i); return s[lo] + (s[Math.min(lo + 1, s.length - 1)] - s[lo]) * (i - lo); };
const runde = (x) => Math.round(x * 1000) / 1000;

async function messe(d, k, regel) {
  return seite.evaluate(({ d, k, regel, n, familie }) => {
    const A = window.__arena; A.dauerBloecke(regel);
    try {
      const x = A.disziplinProbe(d, { n, kaderFamilie: familie, jeSeite: k, seitenDiag: true });
      const alle = x.varianten ? x.varianten.flatMap((v) => v.spiele) : x.spiele;
      return {
        werte: alle.flatMap((s) => s.teilnehmer.map((t) => t.wert)),
        margen: alle.map((s) => Math.abs(s.seiten[0] - s.seiten[1])),
      };
    } finally { A.dauerBloecke(null); }
  }, { d, k, regel, n: SPIELE, familie: fam.familie });
}

const ergebnis = { gemessen: new Date().toISOString().slice(0, 10), spiele: SPIELE, kaderFamilie: fam.quelle, faktoren: {} };
for (const d of DISZ) {
  ergebnis.faktoren[d] = {};
  for (const k of KS) {
    const alt = await messe(d, k, "alt"), neu = await messe(d, k, "neu");
    const QP = [0.01, 0.05, 0.1, 0.25, 0.5, 0.75, 0.9, 0.95, 0.99, 0.995];
    const f = {
      qAlt: QP.map((p) => runde(quantil(alt.werte, p))),
      qNeu: QP.map((p) => runde(quantil(neu.werte, p))),
      p50: runde(quantil(neu.werte, 0.5) / quantil(alt.werte, 0.5)),
      p995: runde(quantil(neu.werte, 0.995) / quantil(alt.werte, 0.995)),
      marge: runde(quantil(neu.margen, 0.5) / Math.max(1e-9, quantil(alt.margen, 0.5))),
    };
    ergebnis.faktoren[d][k] = f;
    console.log(`${d.padEnd(14)} k=${k}  p50 x${f.p50}  p99,5 x${f.p995}  marge x${f.marge}`);
  }
}
seite.schliessen();
if (SCHREIBE) {
  writeFileSync(path.join(WURZEL, "data/generated/dauer-wert-faktor.json"), JSON.stringify(ergebnis, null, 1) + "\n");
  console.log("geschrieben: data/generated/dauer-wert-faktor.json");
}
