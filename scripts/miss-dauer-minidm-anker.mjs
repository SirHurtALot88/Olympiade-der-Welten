// ===================================================================================
// DAUER-REGEL "neu2" FUER MINI-DM (01.12., docs/design/dauer-minidm-01-12.md): ANKER der langen Runden und des Finales.
//
// Die PP-Referenz (`mini-dm-ffa-referenz.json`), die C2-Anker und die E1-Anker sind auf die kurzen Runden (bis 12 Takte, kein Finale) gezogen. Mit "neu2" dauert eine
// Runde rund 20 Takte (der Beitrag je Kaempfer waechst) und das Finale legt Platz 1/2 fest (die Spanne der Rundenpunkte-Luecken schrumpft leicht). Dieses Skript misst
// auf der Kader-Familie (die zehn Teams, C(10,4) = 210 Vierergruppen, zwei Saatstroeme) je Kadergroesse k:
//   * `dauer-wert-faktor.json` -> `faktoren["mini-dm"][k]`: Quantile p1..p99,5 des Rundenbeitrags bei den kurzen Runden (`qAlt`, Dauer-Regel "neu") und bei den
//     langen (`qNeu`, "neu2"). Die Quantil-Abbildung fuehrt den Beitrag auf die Skala der Referenz zurueck (wie TDM und die Buehnen).
//   * `podSerie`-Verhaeltnis: Quantile der Rohspanne (Summe der Luecken Platz 1 bis 4 in Rundenpunkten) ohne und mit Finale; `--schreibe-e1` legt damit den
//     Anker `disziplinen["mini-dm"].podSerie` aus dem Anker `pod` an (Knoten je k mit dem Verhaeltnis neu2/neu skaliert, Leistungs-Anker unveraendert).
//
//   env -u NODE_OPTIONS OLY_FORM_MODUS=echt node scripts/miss-dauer-minidm-anker.mjs [Events je Gruppe=4] [--schreibe] [--schreibe-e1]
// ===================================================================================
import { fileURLToPath } from "node:url";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { oeffneNodeSeite } from "./lib/node-arena-seite.mjs";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const N = Number(args.find((a) => !a.startsWith("--")) ?? 4);
const SCHREIBE = args.includes("--schreibe");
const SCHREIBE_E1 = args.includes("--schreibe-e1");
const KS = [2, 3, 4, 5, 6];
const STROEME = [0, 10000000];
const QP = [0.01, 0.05, 0.1, 0.25, 0.5, 0.75, 0.9, 0.95, 0.99, 0.995];
const LAGEN = [0.025, 0.05, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 0.95, 0.975];

const familie = JSON.parse(readFileSync(path.join(WURZEL, "data/generated/kaderfamilie-live-save.json"), "utf8"));
const teamsNachName = new Map();
for (const v of familie.varianten) {
  if (!teamsNachName.has(v.heimName)) teamsNachName.set(v.heimName, v.heim);
  if (!teamsNachName.has(v.gastName)) teamsNachName.set(v.gastName, v.gast);
}
const KADER = [...teamsNachName.values()];
const GRUPPEN = [];
for (let a = 0; a < 10; a++) for (let b = a + 1; b < 10; b++) for (let c = b + 1; c < 10; c++) for (let d = c + 1; d < 10; d++) GRUPPEN.push([a, b, c, d]);

const seite = await oeffneNodeSeite(path.join(WURZEL, "public/mockups"));
if (process.env.OLY_FORM_MODUS) await seite.evaluate((m) => window.__arena.formModusMessung(m), process.env.OLY_FORM_MODUS);
await seite.evaluate(() => window.__arena.kampfRegel("neu"));

const quantil = (arr, p) => { const s = [...arr].sort((a, b) => a - b); const i = (s.length - 1) * p; const lo = Math.floor(i); return s[lo] + (s[Math.min(lo + 1, s.length - 1)] - s[lo]) * (i - lo); };
const runde = (x, n = 3) => Math.round(x * 10 ** n) / 10 ** n;
const mittel = (a) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);

async function messe(k, dauer) {
  const werte = [], spannen = [], takte = [], finaleTakte = [];
  for (const versatz of STROEME) {
    const ev = (await seite.evaluate(([kader, gruppen, n, versatz, k, dauer]) => {
      const A = window.__arena, st = window.setTimeout; window.setTimeout = () => 0;
      try { return A.miniDmFfaSonde(kader, { gruppen, n, versatz, k, dauer }).events; }
      finally { window.setTimeout = st; }
    }, [KADER, GRUPPEN, N, versatz, k, dauer]));
    for (const e of ev) {
      for (const r of e.runden) { takte.push(r.takte); for (const t of r.teilnehmer) werte.push(t.wert); }
      if (e.finale) finaleTakte.push(e.finale.takte);
      // Rohspanne wie in `berechneMiniDmFfaPodOverride`: Summe der Luecken (Rundenpunkte, plus Beitrags-Bruchteil) zum Naechstbesseren, nach Event-Platz sortiert.
      const sortiert = e.teams.slice().sort((a, b) => a.eventPlatz - b.eventPlatz || a.side - b.side);
      let summe = 0;
      for (let i = 1; i < sortiert.length; i++) summe += Math.max(0, sortiert[i - 1].rundenPunkte - sortiert[i].rundenPunkte + (sortiert[i - 1].beitrag - sortiert[i].beitrag) / 1e6);
      spannen.push(summe);
    }
  }
  return { werte, spannen, takte, finaleTakte };
}

const faktor = {}, spanneVerhaeltnis = {};
for (const k of KS) {
  const alt = await messe(k, "neu"), neu = await messe(k, "neu2");
  faktor[k] = {
    qAlt: QP.map((p) => runde(quantil(alt.werte, p))),
    qNeu: QP.map((p) => runde(quantil(neu.werte, p))),
    p50: runde(quantil(neu.werte, 0.5) / quantil(alt.werte, 0.5)),
    p995: runde(quantil(neu.werte, 0.995) / quantil(alt.werte, 0.995)),
    marge: 1,
  };
  spanneVerhaeltnis[k] = {
    alt: LAGEN.map((u) => runde(quantil(alt.spannen, u))),
    neu: LAGEN.map((u) => runde(quantil(neu.spannen, u))),
  };
  console.log(`k=${k}  Beitrag p50 x${faktor[k].p50}  p99,5 x${faktor[k].p995}  Takte je Runde ${runde(mittel(alt.takte), 1)} -> ${runde(mittel(neu.takte), 1)}  Finale ${runde(mittel(neu.finaleTakte), 1)} Takte  Spanne Median ${runde(quantil(alt.spannen, 0.5), 2)} -> ${runde(quantil(neu.spannen, 0.5), 2)}  Mittel ${runde(mittel(alt.spannen), 2)} -> ${runde(mittel(neu.spannen), 2)}`);
}
seite.schliessen();

if (SCHREIBE) {
  const pw = path.join(WURZEL, "data/generated/dauer-wert-faktor.json");
  const w = JSON.parse(readFileSync(pw, "utf8"));
  w.faktoren["mini-dm"] = faktor;
  writeFileSync(pw, JSON.stringify(w, null, 1) + "\n");
  console.log('geschrieben: dauer-wert-faktor.json ("mini-dm").');
}
if (SCHREIBE_E1) {
  const pe = path.join(WURZEL, "data/generated/ergebnis-skala-kalibrierung.json");
  const e = JSON.parse(readFileSync(pe, "utf8"));
  const pod = e.disziplinen["mini-dm"].pod;
  // Knoten (Rohspanne an den Lagen) mit dem je Lage gemessenen Verhaeltnis neu2/neu skaliert; mindestens die Luecke bleibt aufsteigend.
  const skaliere = (knoten, alt, neu) => {
    let letzter = -Infinity;
    return knoten.map((x, i) => { const f = alt[i] > 0 ? neu[i] / alt[i] : 1; const v = Math.round(x * f * 1000) / 1000; letzter = Math.max(letzter, v); return letzter; });
  };
  const podSerie = JSON.parse(JSON.stringify(pod));
  const gesamtAlt = [], gesamtNeu = [];
  for (const k of KS) {
    const f = podSerie.feldgroessen?.[String(k)];
    if (f) f.knoten = skaliere(f.knoten, spanneVerhaeltnis[k].alt, spanneVerhaeltnis[k].neu);
    gesamtAlt.push(spanneVerhaeltnis[k].alt); gesamtNeu.push(spanneVerhaeltnis[k].neu);
  }
  const mitt = (m) => LAGEN.map((_, i) => mittel(m.map((z) => z[i])));
  podSerie.knoten = skaliere(pod.knoten, mitt(gesamtAlt), mitt(gesamtNeu));
  e.disziplinen["mini-dm"].podSerie = podSerie;
  writeFileSync(pe, JSON.stringify(e, null, 2) + "\n");
  console.log('geschrieben: ergebnis-skala-kalibrierung.json (disziplinen["mini-dm"].podSerie).');
}
