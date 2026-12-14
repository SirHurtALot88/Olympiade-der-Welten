// Streckentypen im Zeitfahren (14.12., arena-engine/61-11): wie stark verschiebt jeder Typ das Ergebnis gegen die Klassik-Strecke bei gleichen Spielen?
// Je Spiel (gleiche Saat, gleicher Kader) werden die zwoelf Laeuferwerte der Klassik mit denen des Typs verglichen: Rangkorrelation (Spearman),
// mittlere Platzverschiebung, Anteil der Spiele mit anderem Sieger, und wer gewinnt (Klassik vs. Typ) im Mittel nach Teamsumme. Node-Motor.
// Aufruf: env -u NODE_OPTIONS node scripts/miss-zeitfahren-typen.mjs [spiele]
import path from "node:path";
import { fileURLToPath } from "node:url";
const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const { oeffneNodeSeite } = await import("./lib/node-arena-seite.mjs");
const spiele = Number(process.argv.slice(2).find((a) => /^\d+$/.test(a)) ?? 40);
// optional: --ueber='{"kopfstein":{"pflasterKosten":0.3}}' (nur Kalibrierung): Felder je Typ ueberschreiben
const ueberArg = process.argv.find((a) => a.startsWith("--ueber=")); const UEBER = ueberArg ? JSON.parse(ueberArg.slice(8)) : {};
const seite = await oeffneNodeSeite(path.join(WURZEL, "public/mockups"));
const ergebnis = await seite.evaluate(([n, ueber]) => {
  const A = window.__arena, typen = ["klassisch", "flach", "bergig", "kopfstein", "dirt"], aus = {};
  for (const t of typen) {
    A.zeitfahrenTyp(ueber[t] ? { typ: t, ueber: ueber[t] } : t); aus[t] = [];
    for (let s = 0; s < n; s += 1) { const x = A.spieleBahn("time-trial", 7000 + s * 13); aus[t].push({ seiten: x.seiten, werte: x.boxscore.map((b) => b.wert) }); }
  }
  A.zeitfahrenTyp(null);
  return aus;
}, [spiele, UEBER]);
const rang = (v) => { const o = v.map((w, i) => [w, i]).sort((a, b) => b[0] - a[0]); const r = new Array(v.length); o.forEach(([, i], k) => { r[i] = k + 1; }); return r; };
const spearman = (a, b) => { const ra = rang(a), rb = rang(b), n = a.length; let d = 0; for (let i = 0; i < n; i += 1) d += (ra[i] - rb[i]) ** 2; return 1 - (6 * d) / (n * (n * n - 1)); };
console.log(`Streckentypen gegen Klassik, ${spiele} Spiele, 12 Laeufer (Node-Motor)`);
console.log("Typ         Spearman  Platzverschiebung  anderer Sieger  Seite A gewinnt  Seitensumme A/B");
for (const t of Object.keys(ergebnis)) {
  let sp = 0, vs = 0, sieger = 0, aGewinnt = 0, sa = 0, sb = 0;
  ergebnis[t].forEach((e, i) => {
    const k = ergebnis.klassisch[i], ra = rang(e.werte), rk = rang(k.werte);
    sp += spearman(e.werte, k.werte); vs += ra.reduce((a, r, j) => a + Math.abs(r - rk[j]), 0) / ra.length;
    if (ra.indexOf(1) !== rk.indexOf(1)) sieger += 1;
    if (e.seiten[0] > e.seiten[1]) aGewinnt += 1; sa += e.seiten[0]; sb += e.seiten[1];
  });
  const n = ergebnis[t].length;
  console.log(`${t.padEnd(11)} ${(sp / n).toFixed(3).padStart(8)}  ${(vs / n).toFixed(2).padStart(17)}  ${((100 * sieger) / n).toFixed(0).padStart(13)} %  ${((100 * aGewinnt) / n).toFixed(0).padStart(14)} %  ${(sa / n).toFixed(1)}/${(sb / n).toFixed(1)}`);
}
seite.schliessen();
