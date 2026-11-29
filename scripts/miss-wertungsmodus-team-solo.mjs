// WERTUNGSMODUS TEAM-SCORE / SOLO-DUELLE (28.11., docs/design/wertungsmodus-team-solo-28-11.md): Messung je Disziplin und Modus
// plus die E1-Anker des jeweils ANDEREN Modus.
//
// Je Disziplin mit beiden Modi (`window.__arena.wertungsModusTabelle().beide`), je Modus (heute / anders), je Feldgroesse 2..6
// und je Paarung der Kaderfamilie (live-save, beide Seiten) N Spiele ueber den produktiven Einstieg (dieselbe Funktion, die die
// Buchung ruft). Gemessen wird
//   - Remisquote je Feldgroesse (Seitenstand gleich -> Remis, 1 : 1 Punkte),
//   - Team-Treue: Anteil der entschiedenen Spiele, die die nach Eignung staerkere Seite gewinnt (Mittel der Disziplin-Eignung
//     `d[disziplin]` der Aufgestellten; Paarungen mit weniger als 1 Punkt Abstand ausgenommen),
//   - die Siegmargen fuer die E1-Knoten (wie scripts/leite-wertung-ein-mass-anker-ab.mjs).
// Die Spieler-Rangtreue (rho je Spiel) und die Pp-Abweichung haengen NICHT am Modus (`wert()` bleibt unberuehrt) -- dafuer
// scripts/miss-alle-disziplinen.mjs --node.
//
// Aufruf: node scripts/miss-wertungsmodus-team-solo.mjs [spiele-je-paarung=8] [disziplin ...] [--schreibe] [--json=<datei>]
//   --schreibe  schreibt je Disziplin den Eintrag `duellModusAnders` (Margen des anderen Modus, Leistungs-Anker aus `duell`) in
//               data/generated/ergebnis-skala-kalibrierung.json. Nur die gemessenen Disziplinen werden angefasst.
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { oeffneNodeSeite } from "./lib/node-arena-seite.mjs";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const SCHREIBE = args.includes("--schreibe");
const JSON_AUS = args.find((a) => a.startsWith("--json="))?.split("=")[1] ?? null;
const N = Number(args.find((a) => /^\d+$/.test(a)) ?? 8);
const NUR = args.filter((a) => !a.startsWith("--") && !/^\d+$/.test(a));
const LAGEN = [0.025, 0.05, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 0.95, 0.975];
const MIN_JE_FELD = 12;
const q = (s, p) => { const i = (s.length - 1) * p, u = Math.floor(i), o = Math.ceil(i); return u === o ? s[u] : s[u] * (1 - (i - u)) + s[o] * (i - u); };
const runde = (x, n = 3) => Number(x.toFixed(n));
const prozent = (a, b) => (b > 0 ? Math.round((1000 * a) / b) / 10 : null);

const AUS = args.find((a) => a.startsWith("--aus="))?.split("=")[1] ?? null;
const familie = JSON.parse(readFileSync(path.join(WURZEL, "data/generated/kaderfamilie-live-save.json"), "utf8")).varianten;
const ergebnisse = {};
if (AUS) {
  // Zusammenfuehren mehrerer paralleler Laeufe (je --json=<datei>), ohne neu zu messen.
  for (const datei of AUS.split(",")) Object.assign(ergebnisse, JSON.parse(readFileSync(datei, "utf8")).ergebnisse);
}
const seite = AUS ? null : await oeffneNodeSeite(path.join(WURZEL, "public", "mockups"));
if (seite) try {
  const tabelle = await seite.evaluate(() => window.__arena.wertungsModusTabelle());
  const disziplinen = tabelle.beide.filter((d) => NUR.length === 0 || NUR.includes(d));
  for (const d of disziplinen) {
    const heute = tabelle.heute[d];
    const anders = heute === "team" ? "solo" : "team";
    ergebnisse[d] = { heute, anders, modi: {} };
    for (const modus of [heute, anders]) {
      const je = {};
      for (let vi = 0; vi < familie.length; vi += 1) {
        for (const dreh of [false, true]) {
          const heim = dreh ? familie[vi].gast : familie[vi].heim;
          const gast = dreh ? familie[vi].heim : familie[vi].gast;
          for (let feld = 2; feld <= 6; feld += 1) {
            const h = heim.slice(0, feld), g = gast.slice(0, feld);
            const eig = (k) => k.reduce((a, p) => a + (p.d?.[d] ?? 0), 0) / k.length;
            const abstand = eig(h) - eig(g);
            const r = await seite.evaluate(({ d, h, g, N, basis, anders }) => {
              const A = window.__arena;
              A.kaderSetzen({ heim: h, gast: g });
              A.wertungsModus(anders ? "anders" : null);
              const aus = [];
              const art = ["spurt", "climbing", "time-trial"].includes(d) ? "bahn" : d === "gewichtheben" ? "heben" : ["tennis", "fechten"].includes(d) ? "duell" : "auftritt";
              const e = art === "bahn" ? A.spieleBahn : art === "heben" ? A.spieleBuehneHeben : art === "duell" ? A.spieleBuehneDuell : A.spieleBuehneAuftritt;
              try { for (let i = 0; i < N; i += 1) aus.push(e(d, basis + i * 7919).seiten); }
              finally { A.wertungsModus(null); }
              return aus;
            }, { d, h, g, N, basis: 1337 + vi * 100003 + (dreh ? 50021 : 0) + feld * 1009, anders: modus !== heute });
            const f = (je[feld] ??= { spiele: 0, remis: 0, margen: [], entschieden: 0, staerkerGewinnt: 0, halbe: 0 });
            for (const [a, b] of r) {
              f.spiele += 1;
              if (!Number.isInteger(a * 1) || !Number.isInteger(b * 1)) f.halbe += 1;
              if (a === b) { f.remis += 1; continue; }
              f.margen.push(Math.abs(a - b));
              if (Math.abs(abstand) >= 1) {
                f.entschieden += 1;
                if ((a > b) === (abstand > 0)) f.staerkerGewinnt += 1;
              }
            }
          }
        }
      }
      const alleSpiele = Object.values(je).reduce((s, f) => s + f.spiele, 0);
      const alleRemis = Object.values(je).reduce((s, f) => s + f.remis, 0);
      const alleEnt = Object.values(je).reduce((s, f) => s + f.entschieden, 0);
      const alleStark = Object.values(je).reduce((s, f) => s + f.staerkerGewinnt, 0);
      ergebnisse[d].modi[modus] = {
        spiele: alleSpiele,
        remisProzent: prozent(alleRemis, alleSpiele),
        teamTreueProzent: prozent(alleStark, alleEnt),
        feld: Object.fromEntries(Object.entries(je).map(([feld, f]) => [feld, {
          spiele: f.spiele, remisProzent: prozent(f.remis, f.spiele), teamTreueProzent: prozent(f.staerkerGewinnt, f.entschieden),
          margen: f.margen,
        }])),
      };
      const m = ergebnisse[d].modi[modus];
      console.log(`${d.padEnd(13)} ${modus.padEnd(5)}${modus === heute ? " (heute)" : " (anders)"}  Remis ${m.remisProzent} %  Team-Treue ${m.teamTreueProzent} %  | je Feld 2..6 Remis: ${[2, 3, 4, 5, 6].map((k) => m.feld[k]?.remisProzent).join(" / ")}`);
    }
  }
} finally {
  seite.schliessen();
}

if (JSON_AUS) {
  writeFileSync(JSON_AUS, JSON.stringify({ gemessenAm: new Date().toISOString().slice(0, 10), spieleJePaarung: N, ergebnisse }) + "\n");
}

if (SCHREIBE) {
  const kalibPfad = path.join(WURZEL, "data/generated/ergebnis-skala-kalibrierung.json");
  const kalib = JSON.parse(readFileSync(kalibPfad, "utf8"));
  const knoten = (m) => LAGEN.map((u) => runde(q(m, u)));
  for (const [d, e] of Object.entries(ergebnisse)) {
    const basis = kalib.disziplinen?.[d]?.duell;
    if (!basis) { console.log(`ohne duell-Anker, uebersprungen: ${d}`); continue; }
    const feld = e.modi[e.anders].feld;
    const alle = Object.values(feld).flatMap((f) => f.margen).sort((x, y) => x - y);
    kalib.disziplinen[d].duellModusAnders = {
      modus: e.anders,
      margeQuelle: "marge",
      knoten: knoten(alle),
      lP5: basis.lP5, lP50: basis.lP50, lP95: basis.lP95,
      n: alle.length,
      feldgroessen: Object.fromEntries(Object.entries(feld)
        .filter(([, f]) => f.margen.length >= MIN_JE_FELD)
        .map(([k, f]) => {
          const s = [...f.margen].sort((x, y) => x - y);
          const b = basis.feldgroessen?.[k] ?? {};
          return [k, { knoten: knoten(s), ...(b.lP5 != null ? { lP5: b.lP5, lP50: b.lP50, lP95: b.lP95 } : {}), n: s.length }];
        })),
    };
  }
  kalib.wertungsModusQuellen = {
    gemessenAm: new Date().toISOString().slice(0, 10),
    hinweis: "<d>.duellModusAnders = Siegmargen im jeweils ANDEREN Wertungsmodus (Team-Score bzw. Solo-Duelle, Node-Motor, Kaderfamilie live-save, Feld 2..6, " + N + " Spiele je Paarung, beide Seiten); Leistungs-Anker aus <d>.duell (der Modus aendert keine Spieler-PP). Gezogen mit scripts/miss-wertungsmodus-team-solo.mjs --schreibe.",
  };
  writeFileSync(kalibPfad, JSON.stringify(kalib, null, 2) + "\n");
  console.log("geschrieben:", path.relative(WURZEL, kalibPfad));
}
process.exit(0);
