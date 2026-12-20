/**
 * KONJUNKTUR-SZENARIO 40 SAISONS (Chris, 20.12.): ein festes, realistisches Faktor-Muster mit ruhigen und volatilen Phasen, mehreren Boomjahren
 * hintereinander, einer Krisenphase, Erholung und einem späten Abschwung. Der Faktor liegt immer in 0,82 bis 1,24 und ist im Mittel genau 1,00,
 * damit Läufe vergleichbar bleiben. Ausgewertet wird je Phase: Einnahmen, Gehälter, Ablöse, Kasse, Vermögen, Pleiten, Notkredite.
 *
 *   npx tsx scripts/wirtschafts-benchmark/konjunktur-40.ts [--seeds 3] [--out ordner]
 *
 * „neu“ = Stempel weltBoerse (Zuschauer 0,5, Marketing 2,0 runter und 1,0 hoch, Sponsor 1:1), „alt“ = Elastizität 0,7 für Fans und Marketing wie vorher.
 * Nur Modell, kein Messlauf am echten Spiel (Regel: docs/regeln/wirtschafts-benchmark.md).
 */
import fs from "node:fs";
import path from "node:path";

import { fuehreBenchmarkAus, ladeSpielerliste, type Parameter, type WeltZeile } from "./modell";

const arg = (n: string) => {
  const i = process.argv.indexOf(n);
  return i >= 0 ? (process.argv[i + 1] ?? null) : null;
};
const seeds = Number(arg("--seeds") ?? 3);
const ausgabe = path.resolve(arg("--out") ?? "outputs/wirtschafts-benchmark/konjunktur-40");

export const PHASEN: ReadonlyArray<{ name: string; faktoren: number[] }> = [
  { name: "ruhig", faktoren: [0.98, 0.99, 0.98, 0.99, 0.98, 1.0] },
  { name: "Boom (3 Jahre über 1,14)", faktoren: [1.1, 1.2, 1.24, 1.14] },
  { name: "volatil", faktoren: [1.0, 0.92, 1.05, 0.88, 1.08, 0.95] },
  { name: "ruhig", faktoren: [0.98, 0.99, 0.98, 0.97] },
  { name: "Krise", faktoren: [0.88, 0.82, 0.82, 0.84, 0.9] },
  { name: "Erholung", faktoren: [1.02, 1.06, 1.04, 1.02, 1.0] },
  { name: "ruhig", faktoren: [0.98, 1.0, 0.98, 0.99] },
  { name: "Boom spät (2 Jahre 1,24)", faktoren: [1.13, 1.24, 1.24] },
  { name: "Abschwung", faktoren: [0.94, 0.86, 0.84] },
];
const LISTE = PHASEN.flatMap((p) => p.faktoren);
const roh = ladeSpielerliste();

const NEU: Partial<Parameter> = { weltfaktor: LISTE.join(",") };
const ALT: Partial<Parameter> = { weltfaktor: LISTE.join(","), markt: { runter: 0, hoch: 0 }, fansElast: 0.7, fansTeil: null };
const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const f = (x: number, d = 1) => (Number.isFinite(x) ? x.toFixed(d) : "-");

type Lauf = WeltZeile[][];
const rechne = (extra: Partial<Parameter>): Lauf => Array.from({ length: seeds }, (_, i) => fuehreBenchmarkAus({ saisons: LISTE.length, ...extra, seed: 1 + i }, roh).zeilen);

const KLUBS = 200;
const ligenSumme = (z: WeltZeile, feld: "pleiten" | "notkredite" | "imMinus") => Object.values(z.ligen).reduce((s, l) => s + (l[feld] ?? 0), 0);
const ablMittel = (z: WeltZeile) => {
  const w = Object.values(z.ligen).map((l) => l.abloeseZuMw).filter((x): x is number => x != null && Number.isFinite(x));
  return mean(w);
};

const md: string[] = [];
const mittelFuer = (lauf: Lauf, a: number, b: number, g: (z: WeltZeile) => number) => mean(lauf.flatMap((zs) => zs.slice(a, b).map(g)));

const phasenTabelle = (titel: string, lauf: Lauf) => {
  md.push("", titel, "");
  md.push("| Phase | Saisons | Faktor Ø | Einnahmen je Klub | Gehälter je Klub | Gehalt je Spieler | Ablöse ÷ MW | Kasse je Klub am Ende | Vermögen je Klub (ohne Anlagen) | Pleiten je Saison | Notkredite je Saison |", "| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |");
  let s = 0;
  for (const p of PHASEN) {
    const a = s;
    const b = s + p.faktoren.length;
    s = b;
    md.push(
      `| ${p.name} | ${a + 1}–${b} | ${f(mean(p.faktoren), 2)} | ${f(mittelFuer(lauf, a, b, (z) => z.buchung.einn / KLUBS))} | ${f(mittelFuer(lauf, a, b, (z) => z.buchung.lohn / KLUBS))} | ${f(mittelFuer(lauf, a, b, (z) => z.gehaltMittel), 2)} | ${f(mittelFuer(lauf, a, b, ablMittel), 2)} | ${f(mean(lauf.map((zs) => zs[b - 1]!.kasseSumme / KLUBS)))} | ${f(mean(lauf.map((zs) => (zs[b - 1]!.vermoegen.gesamt - zs[b - 1]!.vermoegen.anlagen) / KLUBS)), 0)} | ${f(mittelFuer(lauf, a, b, (z) => ligenSumme(z, "pleiten")), 2)} | ${f(mittelFuer(lauf, a, b, (z) => ligenSumme(z, "notkredite")), 1)} |`,
    );
  }
};

const neu = rechne(NEU);
const alt = rechne(ALT);
md.push("# Konjunktur-Szenario 40 Saisons", "", `Faktor je Saison (Mittel ${f(mean(LISTE), 3)}, kleinster ${Math.min(...LISTE)}, größter ${Math.max(...LISTE)}): ${LISTE.join(", ")}.`, "", `${seeds} Saaten, 200 Klubs, Modell (kein Messlauf am Spiel). Geldwerte in C.`);
phasenTabelle("## Neu (Zuschauer 0,5, Marketing 2,0 runter und 1,0 hoch, Sponsor 1:1)", neu);
phasenTabelle("## Alt zum Vergleich (Fans und Marketing 0,7)", alt);

md.push("", "## Wohin fließt das Geld? (neu, Summe über die Phase je Klub)", "", "| Phase | Mehr Einnahmen gegen Phase mit Faktor 1 | Gehälter | Handgeld | Abfindung | Ausbau | Kasse Änderung |", "| --- | ---: | ---: | ---: | ---: | ---: | ---: |");
let s0 = 0;
for (const p of PHASEN) {
  const a = s0;
  const b = s0 + p.faktoren.length;
  s0 = b;
  const je = (g: (z: WeltZeile) => number) => mittelFuer(neu, a, b, g);
  md.push(`| ${p.name} (${a + 1}–${b}) | ${f(je((z) => (z.buchung.einn - z.buchung.einnBasis) / KLUBS), 1)} | ${f(je((z) => z.buchung.lohn / KLUBS))} | ${f(je((z) => z.buchung.hand / KLUBS))} | ${f(je((z) => z.buchung.abf / KLUBS))} | ${f(je((z) => z.buchung.ausbau / KLUBS))} | ${f(je((z) => z.buchung.kasseDelta / KLUBS))} |`);
}
md.push("", "Spalte 2 = Einnahmen mit Faktor minus Einnahmen mit Faktor 1 je Klub und Saison (Mittel der Phase); alle Spalten sind je Klub und Saison.");

const verlaufK = (lauf: Lauf) => LISTE.map((_, i) => mean(lauf.map((zs) => zs[i]!.kasseSumme / KLUBS)));
const verlaufV = (lauf: Lauf) => LISTE.map((_, i) => mean(lauf.map((zs) => (zs[i]!.vermoegen.gesamt - zs[i]!.vermoegen.anlagen) / KLUBS)));
md.push("", "## Verlauf je Saison", "", "| Saison | Faktor | Kasse je Klub neu | Kasse alt | Vermögen je Klub neu | Vermögen alt |", "| ---: | ---: | ---: | ---: | ---: | ---: |");
const kn = verlaufK(neu), ka = verlaufK(alt), vn = verlaufV(neu), va = verlaufV(alt);
LISTE.forEach((x, i) => md.push(`| ${i + 1} | ${f(x, 2)} | ${f(kn[i]!)} | ${f(ka[i]!)} | ${f(vn[i]!, 0)} | ${f(va[i]!, 0)} |`));
const bad = [...neu, ...alt].flatMap((zs) => zs.map((z) => Math.abs(z.rest)));
md.push("", `Größter Geldrest (muss 0 sein): ${Math.max(...bad).toExponential(1)}.`);

fs.mkdirSync(ausgabe, { recursive: true });
fs.writeFileSync(path.join(ausgabe, "konjunktur-40.md"), md.join("\n") + "\n");
console.log(md.join("\n"));
