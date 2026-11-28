// E1-ANKER FUER FECHTEN NACH BAHNEN (Wertung "Ein Mass", 0b, 28.11., docs/design/wertung-ein-mass-28-11.md).
//
// Mit der Regel "neu" bucht Fechten die Bahnen (1/½/0 je Bahn) statt der kumulierten Treffer. Die E1-Anker der
// Ergebnisskala (data/generated/ergebnis-skala-kalibrierung.json, `disziplinen.fechten.duell`) lagen auf Treffer-Margen
// (Median 7) -- eine Bahnen-Marge (0,5 bis 6) faende darin kaum einen Platz. Dieses Skript leitet die Margen-Knoten fuer
// die Bahnen-Wertung aus dem Motor ab (Node-Motor, Kaderfamilie live-save, Feldgroessen 2..6), wie die Breaking-/Hockey-
// Rueckweg-Anker "aus dem Motor abgeleitet" wurden. Die Leistungs-Anker (lP5/lP50/lP95) haengen nur an den Spieler-PP und
// bleiben die gemessenen Werte des bisherigen Eintrags (die Regel aendert keine Spieler-PP).
//
// Aufruf: node scripts/leite-wertung-ein-mass-anker-ab.mjs [spiele-je-paarung=40] [--schreibe]
//   --schreibe  verschiebt den bisherigen Eintrag nach `duellEinMassAlt` (Rueckweg fuer schon "alt" gebuchte Spieltage) und
//               schreibt den neuen `duell`-Eintrag. Idempotent: existiert `duellEinMassAlt` schon, bleibt es unangetastet.
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { oeffneNodeSeite } from "./lib/node-arena-seite.mjs";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const SCHREIBE = args.includes("--schreibe");
const N = Number(args.find((a) => /^\d+$/.test(a)) ?? 40);
const LAGEN = [0.025, 0.05, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 0.95, 0.975];
const MIN_JE_FELD = 12;
const q = (s, p) => { const i = (s.length - 1) * p, u = Math.floor(i), o = Math.ceil(i); return u === o ? s[u] : s[u] * (1 - (i - u)) + s[o] * (i - u); };
const runde = (x, n = 3) => Number(x.toFixed(n));

const familie = JSON.parse(readFileSync(path.join(WURZEL, "data/generated/kaderfamilie-live-save.json"), "utf8")).varianten;
const seite = await oeffneNodeSeite(path.join(WURZEL, "public", "mockups"));
const margenJeFeld = {};
const remisJeFeld = {}, spieleJeFeld = {};
let remis = 0, gesamt = 0;
try {
  for (let vi = 0; vi < familie.length; vi += 1) {
    for (const dreh of [false, true]) {
      const heim = dreh ? familie[vi].gast : familie[vi].heim;
      const gast = dreh ? familie[vi].heim : familie[vi].gast;
      for (let feld = 2; feld <= 6; feld += 1) {
        const r = await seite.evaluate(({ heim, gast, feld, N, basis }) => {
          const A = window.__arena;
          A.kaderSetzen({ heim: heim.slice(0, feld), gast: gast.slice(0, feld) });
          A.wertungEinMass("neu");
          const aus = [];
          try { for (let i = 0; i < N; i += 1) aus.push(A.spieleBuehneDuell("fechten", basis + i * 7919).seiten); }
          finally { A.wertungEinMass(null); }
          return aus;
        }, { heim, gast, feld, N, basis: 1337 + vi * 100003 + (dreh ? 50021 : 0) + feld * 1009 });
        for (const [a, b] of r) {
          gesamt += 1; spieleJeFeld[feld] = (spieleJeFeld[feld] ?? 0) + 1;
          if (a === b) { remis += 1; remisJeFeld[feld] = (remisJeFeld[feld] ?? 0) + 1; continue; }
          (margenJeFeld[feld] ??= []).push(Math.abs(a - b));
        }
      }
    }
  }
} finally {
  seite.schliessen();
}

const kalibPfad = path.join(WURZEL, "data/generated/ergebnis-skala-kalibrierung.json");
const kalib = JSON.parse(readFileSync(kalibPfad, "utf8"));
const alt = kalib.disziplinen.fechten.duellEinMassAlt ?? kalib.disziplinen.fechten.duell;
const alle = Object.values(margenJeFeld).flat().sort((x, y) => x - y);
const knoten = (m) => LAGEN.map((u) => runde(q(m, u)));
const neu = {
  margeQuelle: "marge",
  knoten: knoten(alle),
  lP5: alt.lP5, lP50: alt.lP50, lP95: alt.lP95,
  n: alle.length,
  feldgroessen: Object.fromEntries(Object.entries(margenJeFeld)
    .filter(([, m]) => m.length >= MIN_JE_FELD)
    .map(([feld, m]) => {
      const s = [...m].sort((x, y) => x - y);
      const altFeld = alt.feldgroessen?.[feld] ?? {};
      return [feld, { knoten: knoten(s), ...(altFeld.lP5 != null ? { lP5: altFeld.lP5, lP50: altFeld.lP50, lP95: altFeld.lP95 } : {}), n: s.length }];
    })),
};
console.log(`Fechten nach Bahnen: ${gesamt} Spiele, Remis ${remis} (${(100 * remis / gesamt).toFixed(1)} %), Siege ${alle.length}`);
console.log("Knoten (alle):", neu.knoten.join(" "));
for (const [feld, e] of Object.entries(neu.feldgroessen)) console.log(`  Feld ${feld}: ${e.knoten.join(" ")} (n=${e.n}, Remis ${(100 * (remisJeFeld[feld] ?? 0) / spieleJeFeld[feld]).toFixed(1)} %)`);
if (SCHREIBE) {
  if (!kalib.disziplinen.fechten.duellEinMassAlt) kalib.disziplinen.fechten.duellEinMassAlt = kalib.disziplinen.fechten.duell;
  kalib.disziplinen.fechten.duell = neu;
  kalib.wertungEinMassQuellen = {
    gemessenAm: new Date().toISOString().slice(0, 10),
    hinweis: "fechten.duell = Bahnen-Margen (Regel 'Ein Mass', Node-Motor, Kaderfamilie live-save, Feld 2..6, " + N + " Spiele je Paarung, beide Seiten); fechten.duellEinMassAlt = bisherige Treffer-Anker fuer schon 'alt' gebuchte Spieltage. Gezogen mit scripts/leite-wertung-ein-mass-anker-ab.mjs --schreibe.",
  };
  writeFileSync(kalibPfad, JSON.stringify(kalib, null, 2) + "\n");
  console.log("geschrieben:", path.relative(WURZEL, kalibPfad));
}
