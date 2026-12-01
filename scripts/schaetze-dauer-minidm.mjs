// ===================================================================================
// DAUER-REGEL "neu2" FUER MINI-DM (01.12., docs/design/dauer-minidm-01-12.md): SCHAETZUNG DER SHOW-DAUER AUS DEM PROTOKOLL (ohne Browser).
//
// Die Rundenshow (`renderMiniDmFfa` in public/mockups/battle-mode.engine.js) spielt das fertige Protokoll Takt fuer Takt ab; die Dauer eines Taktes folgt aus den Laufwegen
// (`mdffaBuehne.takt`: laufD = Weg / LANG_TEMPO, begrenzt, plus Schlagphase) und der Mindestpause. Dieses Skript rechnet dieselbe Formel nach und addiert die festen Pausen der
// Kette (Titelkarte, Tafel mit vier Zeilen, Summe, Finale-Banner). Es ersetzt NICHT die Wanduhr-Messung (`scripts/miss-spieldauer-gebucht.mjs`), sondern erlaubt, die
// Parameter (Takte je Runde, Finale) in Sekunden schnell einzustellen.
//
//   node scripts/schaetze-dauer-minidm.mjs [k=6] [Events=60] [--dauer=neu|neu2] [--lang='{"stand":210}']
// ===================================================================================
import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";
import path from "node:path";
import { oeffneNodeSeite } from "./lib/node-arena-seite.mjs";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const pos = args.filter((a) => !a.startsWith("--"));
const K = Number(pos[0] ?? 6);
const N = Number(pos[1] ?? 60);
const wert = (n) => { const a = args.find((x) => x.startsWith(`--${n}=`)); return a ? a.slice(n.length + 3) : null; };
const DAUER = wert("dauer") ?? "neu2";
const LANG = wert("lang") ? JSON.parse(wert("lang")) : null;
// Konstanten der Buehne (mdffaBuehne) und der Kette (renderMiniDmFfa): hier gespiegelt, ein Wachter-Test haelt sie gegen den Motor.
const BUEHNE = { tempoLang: 255, schlagLang: 1.2, laufMinLang: 0.35, laufMaxLang: 1.6, tempoKurz: 420, schlagKurz: 0.24, laufMinKurz: 0.12, laufMaxKurz: 0.9, mindestPause: 0.25 };
const KETTE = { titel: 1.5, tafelZeile: 0.55, tafelNach: 1.6, summeNach: 1.5, finaleNach: 2.4 };

const familie = JSON.parse(readFileSync(path.join(WURZEL, "data/generated/kaderfamilie-live-save.json"), "utf8"));
const teamsNachName = new Map();
for (const v of familie.varianten) {
  if (!teamsNachName.has(v.heimName)) teamsNachName.set(v.heimName, v.heim);
  if (!teamsNachName.has(v.gastName)) teamsNachName.set(v.gastName, v.gast);
}
const KADER = [...teamsNachName.values()];
const seite = await oeffneNodeSeite(path.join(WURZEL, "public/mockups"));
if (process.env.OLY_FORM_MODUS) await seite.evaluate((m) => window.__arena.formModusMessung(m), process.env.OLY_FORM_MODUS);
await seite.evaluate(([d, l]) => { window.__arena.kampfRegel("neu"); window.__arena.dauerBloecke(d); if (l) window.__arena.miniDmFfaLang(l); }, [DAUER, LANG]);

const ereignisse = await seite.evaluate(([kader, k, n]) => {
  const out = [];
  const gruppen = [[0, 1, 2, 3], [4, 5, 6, 7], [0, 2, 4, 6], [1, 3, 5, 7], [2, 3, 8, 9], [0, 5, 8, 9]];
  for (let i = 0; i < n; i++) {
    const gr = gruppen[i % gruppen.length];
    const teams = gr.map((ix) => kader[ix]);
    out.push(window.__arena.miniDmFfaEvent(teams, 7001 + i * 104729, undefined, { k }));
  }
  return out;
}, [KADER, K, N]);
seite.schliessen();

const lang = DAUER === "neu2";
const B = BUEHNE;
const ort = (o) => ({ x: o.x * 1.9, y: o.y * 0.75 });
function rundenDauer(r) {
  let sek = 0;
  const pos = new Map((r.start || []).map((s) => [s.side, ort(s)]));
  for (const tk of r.takte) {
    let weit = 0;
    for (const s of tk.stand) {
      if (s.x == null) continue;
      const nach = ort(s), von = pos.get(s.side) ?? nach;
      weit = Math.max(weit, Math.hypot(nach.x - von.x, nach.y - von.y));
      pos.set(s.side, nach);
    }
    const laufD = lang ? Math.max(B.laufMinLang, Math.min(B.laufMaxLang, weit / B.tempoLang)) : Math.max(B.laufMinKurz, Math.min(B.laufMaxKurz, weit / B.tempoKurz));
    const schlag = lang ? B.schlagLang : B.schlagKurz;
    sek += Math.max(B.mindestPause, laufD + schlag);
  }
  return sek;
}
const mittel = (a) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
const q = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(s.length * p))]; };
const gesamt = [], rundenS = [], finaleS = [], takteJeRunde = [];
for (const e of ereignisse) {
  let t = 0;
  for (const r of e.runden) {
    const s = rundenDauer(r);
    rundenS.push(s); takteJeRunde.push(r.takte.length);
    t += KETTE.titel + s + 4 * KETTE.tafelZeile + KETTE.tafelNach + KETTE.summeNach;
  }
  if (e.finale) { const s = rundenDauer(e.finale); finaleS.push(s); t += KETTE.titel + s + KETTE.finaleNach; }
  gesamt.push(t);
}
const f = (x, n = 1) => Math.round(x * 10 ** n) / 10 ** n;
console.log(`k=${K} ${DAUER}${LANG ? " " + JSON.stringify(LANG) : ""}  Events ${ereignisse.length}`);
console.log(`  Takte je Runde ${f(mittel(takteJeRunde))}  Sekunden je Takt ${f(mittel(rundenS) / mittel(takteJeRunde), 2)}  Runde ${f(mittel(rundenS))} s`);
if (finaleS.length) console.log(`  Finale ${f(mittel(finaleS))} s`);
console.log(`  Show gesamt: Mittel ${f(mittel(gesamt))} s  p10 ${f(q(gesamt, 0.1))}  Median ${f(q(gesamt, 0.5))}  p90 ${f(q(gesamt, 0.9))}  (ohne Anpfiff und Endstand-Nachlauf)`);
