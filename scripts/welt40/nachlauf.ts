/**
 * NACHLAUF (22.12.) mit Chris' Entscheidungen vom Morgen, gegen den ersten Lauf (Variante A in lauf.ts):
 * Wiedergeborene 62 bis 68 % ihres Datenbank-Schnitts, Wachstum nach der Kurve aus PR #2950 (reine Attribute), Auslandsklubs bieten aggressiv
 * auf unsere Spieler, unsere Ligen 2 : 1,25 und zum Vergleich 2 : 1,5.
 * Aufruf: npx tsx scripts/welt40/nachlauf.ts [--starts 12] [--saisons 40] [--aus /pfad/nachlauf]
 */
import fs from "node:fs";

import { ladeStart, mittel, REGELN_NEU, simuliere, type Lauf, type Regeln, type SaisonWert } from "@/scripts/welt40/modell";
import { NEU_2 } from "@/scripts/welt40/nachlauf-regeln";

const arg = (name: string, sonst: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1]! : sonst;
};
const STARTS = Number(arg("starts", "12"));
const SAISONS = Number(arg("saisons", "40"));
const AUS = arg("aus", "/tmp/welt40-nachlauf");

const VARIANTEN: Array<{ key: string; titel: string; regeln: Regeln }> = [
  { key: "erster", titel: "Erster Lauf", regeln: REGELN_NEU },
  { key: "erster-rel", titel: "Erster Lauf, Marktwert relativ", regeln: { ...REGELN_NEU, mwRelativ: true } },
  { key: "N125", titel: "Neu, Schere 2 zu 1,25", regeln: NEU_2 },
  { key: "N150", titel: "Neu, Schere 2 zu 1,5", regeln: { ...NEU_2, liga2Anteil: { ...NEU_2.liga2Anteil, OLY: 0.75 } } },
  { key: "ruhig", titel: "Neu 2 zu 1,25, ohne aggressive Auslandsgebote", regeln: { ...NEU_2, auslandBieten: null } },
  { key: "wild", titel: "Neu 2 zu 1,25, Auslandsgebote bis doppelter Wert", regeln: { ...NEU_2, auslandBieten: { bis: 1.0, anteilUns: 0.8 } } },
  { key: "ohne-bau", titel: "Neu 2 zu 1,25, ohne Gebäude", regeln: { ...NEU_2, bau: "keins" } },
];

const PUNKTE = [1, 5, 10, 20, 30, 40].filter((p) => p <= SAISONS);
const z = (x: number, n = 0) => x.toLocaleString("de-DE", { minimumFractionDigits: n, maximumFractionDigits: n });
const tabelle = (kopf: string[], zeilen: string[][]) => [`| ${kopf.join(" | ")} |`, `|${kopf.map(() => "---").join("|")}|`, ...zeilen.map((r) => `| ${r.join(" | ")} |`)].join("\n");

const start = ladeStart();
const laeufe = Object.fromEntries(VARIANTEN.map((v) => [v.key, Array.from({ length: STARTS }, (_, i) => simuliere(start, v.regeln, SAISONS, i + 1))])) as Record<string, Lauf[]>;
const je = (key: string, f: (s: SaisonWert) => number) => Array.from({ length: SAISONS }, (_, s) => mittel(laeufe[key]!.map((l) => f(l.saisons[s]!))));
const groesster = (key: string, f: (s: SaisonWert) => number) => Array.from({ length: SAISONS }, (_, s) => Math.max(...laeufe[key]!.map((l) => f(l.saisons[s]!))));
const spaet = (w: number[]) => mittel(w.slice(Math.min(9, w.length - 1)));

type Kennzahl = [string, (s: SaisonWert) => number, number, boolean];
const KENNZAHLEN: Kennzahl[] = [
  ["Geld aller Klubs", (s) => s.weltGeld, 0, false],
  ["Marktwert aller Spieler", (s) => s.mwSumme, 0, false],
  ["Gehälter aller Klubs je Saison", (s) => s.fluss.gehalt, 0, false],
  ["Wechsel mit Ablöse", (s) => s.wechselMitAbloese, 0, false],
  ["davon von uns ins Ausland", (s) => s.unsInsAusland, 0, false],
  ["davon vom Ausland zu uns", (s) => s.auslandZuUns, 0, false],
  ["Ablöse, die unterm Strich zu uns fließt", (s) => s.abloeseZuUns, 0, false],
  ["Wechsel ohne Ablöse", (s) => s.wechselFrei, 0, false],
  ["Schulden aller Klubs", (s) => s.weltKredit, 0, false],
  ["unsere Liga 1: Klubs mit Kredit", (s) => s.ligen.OLY1!.imKredit, 1, false],
  ["unsere Liga 2: Klubs mit Kredit", (s) => s.ligen.OLY2!.imKredit, 1, false],
  ["unsere Liga 1: Gehalt zu festen Einnahmen %", (s) => s.ligen.OLY1!.gehaltZuFest, 0, false],
  ["unsere Liga 2: Gehalt zu festen Einnahmen %", (s) => s.ligen.OLY2!.gehaltZuFest, 0, false],
  ["unsere Liga 1: Kasse je Klub", (s) => s.ligen.OLY1!.kasse, 0, false],
  ["unsere Liga 2: Kasse je Klub", (s) => s.ligen.OLY2!.kasse, 0, false],
  ["Pleiten", (s) => s.pleiten, 2, false],
  ["kleinster Kader unserer Liga 2", (s) => s.ligen.OLY2!.kaderMin, 1, false],
  ["Kadergröße unsere Liga 1", (s) => s.ligen.OLY1!.kader, 1, false],
  ["Gebäudestufen unsere Liga 1", (s) => s.ligen.OLY1!.bau, 1, false],
  ["Gebäudestufen unsere Liga 2", (s) => s.ligen.OLY2!.bau, 1, false],
  ["Weltschnitt (reine Attribute)", (s) => s.staerkeWelt, 1, true],
  ["höchster reiner Schnitt der Welt", (s) => s.hoechster, 1, true],
  ["Spieler ab 70", (s) => s.ab70, 0, true],
  ["Spieler ab 75", (s) => s.ab75, 0, true],
  ["Spieler über 80", (s) => s.ueber80, 1, true],
];

const teile = [`# Nachlauf, ${STARTS} Zufallsstarts`];
for (const [titel, f, n, nurNeu] of KENNZAHLEN) {
  teile.push(
    `### ${titel}\n` +
      tabelle(
        ["Variante", ...PUNKTE.map((p) => `S${p}`), "Mittel S10 bis 40"],
        VARIANTEN.filter((v) => !nurNeu || v.regeln.reineAttribute).map((v) => {
          const w = je(v.key, f);
          return [v.titel, ...PUNKTE.map((p) => z(w[p - 1]!, n)), z(spaet(w), n)];
        }),
      ),
  );
}
teile.push("### Höchster reiner Schnitt, schlechtester Zufallsstart je Saison\n" + tabelle(["Saison", ...VARIANTEN.filter((v) => v.regeln.reineAttribute).map((v) => v.titel)], Array.from({ length: SAISONS }, (_, i) => i + 1).map((p) => [String(p), ...VARIANTEN.filter((v) => v.regeln.reineAttribute).map((v) => z(groesster(v.key, (s) => s.hoechster)[p - 1]!, 1))])));
const rest = Math.max(...Object.values(laeufe).flatMap((ls) => ls.flatMap((l) => l.saisons.map((x) => Math.abs(x.rest)))));
teile.push(`Prüfrest Geld (größter Betrag): ${z(rest, 2)}`);
fs.writeFileSync(`${AUS}.md`, teile.join("\n\n") + "\n");
console.log(`geschrieben: ${AUS}.md`);
