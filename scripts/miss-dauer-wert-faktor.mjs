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
//   env -u NODE_OPTIONS OLY_FORM_MODUS=echt node scripts/miss-dauer-wert-faktor.mjs [spiele=24] [--schreibe] [--saaten=4]
// `--saaten=N` wirft die Spiele aus N unabhaengigen Saatstroemen zusammen (Standard 1 = wie bisher); "i-spy-ruhe" ist mit 4 gemessen.
// ===================================================================================
import { fileURLToPath } from "node:url";
import { writeFileSync, existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { ladeKaderFamilieAusDatei } from "./lib/rangtreue-messung.mjs";
import { oeffneNodeSeite } from "./lib/node-arena-seite.mjs";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const SPIELE = Number(args.find((a) => !a.startsWith("--")) ?? 24);
const SCHREIBE = args.includes("--schreibe");
// 01.12. (docs/design/dauer-breaking-ispy-01-12.md): dazu i-spy, breaking (Tag-Team) und breaking-gauntlet. Fuer sie heisst "alt" die Regel "neu" (Stand 30.11.),
// "neu" die Regel "neu2". `--nur=a,b` misst nur diese Schluessel und mischt sie in die vorhandene Datei (die anderen Eintraege bleiben unveraendert).
const NUR_ARG = args.find((a) => a.startsWith("--nur="));
// 07.12. (docs/design/tennis-rho-sym-07-12.md): "tennis-neu2" = Tennis "alt" gegen "neu2" (Wurfstreuung nur unter neu2); "tennis" bleibt "alt" gegen "neu".
// 27.12. (docs/regeln/ispy-ruhig.md): "i-spy-ruhe" = I-Spy "neu" (Referenz) gegen "neu2" mit ruhiger Schatzsuche (Regel ispyRuhe).
// "i-spy-gemeinsam" (docs/regeln/ispy-gemeinsam.md): dieselbe Referenz gegen ruhig mit gemeinsamen Raetseln (Regel ispyGemeinsam).
const ALLE = ["showcase", "speed-schach", "eiskunstlauf", "fechten", "tennis", "i-spy", "i-spy-ruhe", "i-spy-gemeinsam", "breaking", "breaking-gauntlet", "tennis-neu2"];
const DISZ = NUR_ARG ? NUR_ARG.slice(6).split(",") : ALLE;
const NEU2 = { "i-spy": 1, "i-spy-ruhe": 1, "i-spy-gemeinsam": 1, breaking: 1, "breaking-gauntlet": 1 };
const SAATEN = Number(args.find((a) => a.startsWith("--saaten="))?.slice(9) ?? 1);
const DATEI = path.join(WURZEL, "data/generated/dauer-wert-faktor.json");
const KS = [2, 3, 4, 5, 6];
const fam = ladeKaderFamilieAusDatei(process.env.OLY_KADER_FAMILIE ?? path.join(WURZEL, "data/generated/kaderfamilie-live-save.json"));
if (!fam) throw new Error("Kader-Familie fehlt");

const seite = await oeffneNodeSeite(path.join(WURZEL, "public/mockups"));
if (process.env.OLY_FORM_MODUS) await seite.evaluate((m) => window.__arena.formModusMessung(m), process.env.OLY_FORM_MODUS);
const quantil = (arr, p) => { const s = [...arr].sort((a, b) => a - b); const i = (s.length - 1) * p; const lo = Math.floor(i); return s[lo] + (s[Math.min(lo + 1, s.length - 1)] - s[lo]) * (i - lo); };
const runde = (x) => Math.round(x * 1000) / 1000;

async function messe(schluessel, k, regelAlt) {
  const d = schluessel === "breaking-gauntlet" ? "breaking" : schluessel === "tennis-neu2" ? "tennis" : schluessel === "i-spy-ruhe" || schluessel === "i-spy-gemeinsam" ? "i-spy" : schluessel;
  const gemeinsam = schluessel === "i-spy-gemeinsam" && regelAlt !== "alt";
  const ruhe = (schluessel === "i-spy-ruhe" && regelAlt !== "alt") || gemeinsam;
  const regel = NEU2[schluessel] ? (regelAlt === "alt" ? "neu" : "neu2") : schluessel === "tennis-neu2" ? (regelAlt === "alt" ? "alt" : "neu2") : regelAlt;
  const strom = (saat0) => seite.evaluate(({ d, k, regel, n, familie, gauntlet, ruhe, gemeinsam, saat0 }) => {
    const A = window.__arena; A.dauerBloecke(regel); if (gauntlet) A.breakingFormat("gauntlet");
    if (d === "i-spy") { A.ispyRuhe(ruhe); A.ispyGemeinsam(gemeinsam); A.ispyDirtySport(gemeinsam); }
    try {
      const x = A.disziplinProbe(d, { n, saat0, kaderFamilie: familie, jeSeite: k, seitenDiag: true });
      const alle = x.varianten ? x.varianten.flatMap((v) => v.spiele) : x.spiele;
      return {
        werte: alle.flatMap((s) => s.teilnehmer.map((t) => t.wert)),
        margen: alle.map((s) => Math.abs(s.seiten[0] - s.seiten[1])),
      };
    } finally { A.dauerBloecke(null); if (gauntlet) A.breakingFormat(null); if (d === "i-spy") { A.ispyRuhe(null); A.ispyGemeinsam(null); A.ispyDirtySport(null); } }
  }, { d, k, regel, n: SPIELE, familie: fam.familie, gauntlet: schluessel === "breaking-gauntlet", ruhe, gemeinsam, saat0 });
  const alle = { werte: [], margen: [] };
  for (let j = 0; j < SAATEN; j++) {
    const x = await strom(1337 + j * 1000003);
    alle.werte.push(...x.werte);
    alle.margen.push(...x.margen);
  }
  return alle;
}

const ergebnis = NUR_ARG && existsSync(DATEI)
  ? JSON.parse(readFileSync(DATEI, "utf8"))
  : { gemessen: new Date().toISOString().slice(0, 10), spiele: SPIELE, kaderFamilie: fam.quelle, faktoren: {} };
if (NUR_ARG) ergebnis.gemessen2 = new Date().toISOString().slice(0, 10);
if (SAATEN > 1) ergebnis.saaten = { ...ergebnis.saaten, ...Object.fromEntries(DISZ.map((d) => [d, SAATEN])) };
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
  writeFileSync(DATEI, JSON.stringify(ergebnis, null, 1) + "\n");
  console.log("geschrieben: data/generated/dauer-wert-faktor.json");
}
