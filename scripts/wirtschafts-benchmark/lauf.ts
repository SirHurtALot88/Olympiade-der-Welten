/**
 * WIRTSCHAFTS-BENCHMARK (Chris, 20.12.): die ganze Welt (40 unsere Teams + 160 Auslandsklubs) über viele Saisons, ohne Arena, ohne API.
 *
 *   npx tsx scripts/wirtschafts-benchmark/lauf.ts [--saisons 30] [--seeds 1] [--preis abloese|konzept] [--handgeld heute|staffel]
 *       [--apron oly|alle|aus] [--pool-erloes 0.36] [--pool-abfindung 0.5] [--vertragsende-erloes vk] [--ohne-alter] [--ohne-wiedergeburt] [--ohne-sponsor-konzept] [--out ordner] [--stumm]
 *
 * Schreibt `bericht.md`, `kennzahlen.json` und `ligen-saisons.csv` nach `--out` (Standard `outputs/wirtschafts-benchmark`, nicht im Repo).
 * 30 Saisons mit einer Saat dauern etwa eine halbe Minute. Regel zum Aktuellhalten: `docs/regeln/wirtschafts-benchmark.md`.
 */
import fs from "node:fs";
import path from "node:path";

import { ECHT_ODER_SCHALTER, fuehreBenchmarkAus, ladeSpielerliste, STANDARD, type Ergebnis, type LigaZeile, type Parameter, type WeltZeile } from "./modell";

function arg(name: string): string | null {
  const i = process.argv.indexOf(name);
  return i >= 0 ? (process.argv[i + 1] ?? null) : null;
}
const hat = (name: string) => process.argv.includes(name);

const saisons = Number(arg("--saisons") ?? STANDARD.saisons);
const seeds = Number(arg("--seeds") ?? 1);
const seed0 = Number(arg("--seed") ?? 1);
const ausgabe = path.resolve(arg("--out") ?? "outputs/wirtschafts-benchmark");
const roh = ladeSpielerliste();

const extra: Partial<Parameter> = {
  saisons,
  preis: (arg("--preis") ?? STANDARD.preis) as Parameter["preis"],
  handgeld: (arg("--handgeld") ?? STANDARD.handgeld) as Parameter["handgeld"],
  apron: (arg("--apron") ?? STANDARD.apron) as Parameter["apron"],
  poolErloes: Number(arg("--pool-erloes") ?? STANDARD.poolErloes),
  poolAbfindung: Number(arg("--pool-abfindung") ?? STANDARD.poolAbfindung),
  vertragsendeErloes: (arg("--vertragsende-erloes") ?? STANDARD.vertragsendeErloes) as Parameter["vertragsendeErloes"],
  alter: !hat("--ohne-alter"),
  wiedergeburt: !hat("--ohne-wiedergeburt"),
  sponsor: hat("--ohne-sponsor-konzept") ? null : STANDARD.sponsor,
};

const laeufe: Ergebnis[] = [];
for (let i = 0; i < seeds; i++) laeufe.push(fuehreBenchmarkAus({ ...extra, seed: seed0 + i }, roh));

const mittel = (f: (z: WeltZeile) => number | null, s: number) => {
  const l = laeufe.map((e) => e.zeilen[s - 1]).filter((z): z is WeltZeile => !!z).map(f).filter((x): x is number => x != null && Number.isFinite(x));
  return l.length ? l.reduce((a, b) => a + b, 0) / l.length : null;
};
const mittelL = (liga: string, f: (z: LigaZeile) => number | null, s: number) => mittel((z) => f(z.ligen[liga]!), s);
const f = (x: number | null, d = 1) => (x == null ? "-" : x.toFixed(d));
const p = (x: number | null, d = 1) => (x == null ? "-" : (100 * x).toFixed(d));

const LIGEN = ["OLY-1", "OLY-2", "AUR-1", "AUR-2", "SOL-1", "SOL-2", "BRU-1", "BRU-2", "VES-1", "VES-2"];
const zeigeSaisons = [...new Set([1, 2, 3, 5, 10, 15, 20, 25, saisons].filter((s) => s >= 1 && s <= saisons))];

const md: string[] = [];
md.push(`# Wirtschafts-Benchmark, Lauf`);
md.push(``);
md.push(`${saisons} Saisons, Saaten ${seed0} bis ${seed0 + seeds - 1} (Mittel), Preis \`${extra.preis}\`, Handgeld \`${extra.handgeld}\`, Apron \`${extra.apron}\`, Alter ${extra.alter ? "an" : "aus"}, Wiedergeburt ${extra.wiedergeburt ? "an" : "aus"}. Rechenzeit ${laeufe.map((e) => e.sekunden.toFixed(1)).join(" + ")} s.`);
md.push(``);
md.push(`## Welt je Saison (200 Klubs)`);
md.push(``);
md.push(`| S | Kasse Σ | Kasse-Gini | Rating Ø | MW Ø | MW-Infl. % | MW-Infl. ges. % | Gehalt Ø | Geh.-Infl. % | Lohnindex | Pleiten | Notkredite | im Minus | Wechsel | davon Klub↔Klub | Ablöse÷MW | Verl.-Quote % | Laufzeit neu | Laufzeit Rest | Kader Ø (min–max) | Top-100-Gini | Alter Ø | Geld aus dem Nichts | Rest |`);
md.push(`|${" ---:|".repeat(24)}`);
for (let s = 1; s <= saisons; s++) {
  md.push(
    `| ${s} | ${f(mittel((z) => z.kasseSumme, s), 0)} | ${f(mittel((z) => z.kasseGini, s), 2)} | ${f(mittel((z) => z.ratingMittel, s))} | ${f(mittel((z) => z.mwMittel, s))} | ${p(mittel((z) => z.mwInflation, s))} | ${p(mittel((z) => z.mwInflationGesamt, s))} | ${f(mittel((z) => z.gehaltMittel, s), 2)} | ${p(mittel((z) => z.gehaltInflation, s))} | ${f(mittel((z) => z.lohnIndex, s), 2)} | ${f(mittel((z) => z.pleiten, s))} | ${f(mittel((z) => z.notkredite, s))} | ${f(mittel((z) => z.imMinus, s))} | ${f(mittel((z) => z.wechsel.gesamt, s), 0)} | ${f(mittel((z) => z.wechsel.unterKlubs, s), 0)} | ${f(mittel((z) => z.abloeseZuMw, s), 2)} | ${p(mittel((z) => z.verlaengerungsquote, s), 0)} | ${f(mittel((z) => z.laufzeitNeu, s), 2)} | ${f(mittel((z) => z.laufzeitRest, s), 2)} | ${f(mittel((z) => z.kaderMittel, s))} (${f(mittel((z) => z.kaderMin, s), 0)}–${f(mittel((z) => z.kaderMax, s), 0)}) | ${f(mittel((z) => z.top100Gini, s), 2)} | ${f(mittel((z) => z.alterMittel, s))} | ${f(mittel((z) => z.geldAusNichts, s), 0)} | ${f(mittel((z) => Math.abs(z.rest), s), 6)} |`,
  );
}
md.push(``);
md.push(`## Marktwert-Entwicklung über ${saisons} Saisons`);
md.push(``);
md.push(`| S | MW Ø alle | gegen Start % | MW Ø Top-100 | Rating Ø | Gehalt Ø (Kader) | gegen Start % | Wiedergeborene (Rentner) | Alter Ø Kader |`);
md.push(`|${" ---:|".repeat(9)}`);
for (const s of zeigeSaisons) {
  md.push(`| ${s} | ${f(mittel((z) => z.mwMittel, s))} | ${p(mittel((z) => z.mwInflationGesamt, s))} | ${f(mittel((z) => z.top100Mw, s))} | ${f(mittel((z) => z.ratingMittel, s))} | ${f(mittel((z) => z.gehaltMittel, s), 2)} | ${p(mittel((z) => z.gehaltInflationGesamt, s))} | ${f(mittel((z) => z.rentner, s), 0)} | ${f(mittel((z) => z.alterMittel, s))} |`);
}
md.push(``);
md.push(`## Top-100 nach Marktwert, Verteilung auf die Kontinente`);
md.push(``);
md.push(`| S | OLY | AUR | SOL | BRU | VES | Klubs mit Top-100 | Ø Alter Top-100 | Rentner | Pool | Pool MW≥40 |`);
md.push(`|${" ---:|".repeat(11)}`);
for (const s of zeigeSaisons) {
  md.push(`| ${s} | ${["OLY", "AUR", "SOL", "BRU", "VES"].map((k) => f(mittel((z) => z.top100JeKontinent[k as "OLY"], s), 0)).join(" | ")} | ${f(mittel((z) => z.top100Klubs, s), 0)} | ${f(mittel((z) => z.alterTop100, s))} | ${f(mittel((z) => z.rentner, s), 0)} | ${f(mittel((z) => z.pool, s), 0)} | ${f(mittel((z) => z.poolMw40, s), 0)} |`);
}
md.push(``);
md.push(`## Je Liga (Mittel je Team)`);
for (const s of zeigeSaisons) {
  md.push(``);
  md.push(`### Saison ${s}`);
  md.push(``);
  md.push(`| Liga | Einn. | Gehalts-quote | Kasse Ø | Median | min | max | Gini | Schuld | im Minus | Notkredite | Investor | Kader (min–max) | Kader-MW | Top 6 | Alter | Gehalt Ø | Top100 | Zugänge | Käufe | Ablöse÷MW | Handgeld | Abfindung | Apron | TBudget | kann Stamm % |`);
  md.push(`|${" ---:|".repeat(26)}`);
  for (const L of LIGEN) {
    const g = (fn: (z: LigaZeile) => number | null, d = 1) => f(mittelL(L, fn, s), d);
    md.push(`| ${L} | ${g((z) => z.einnahmen)} | ${g((z) => z.gehaltsquote, 2)} | ${g((z) => z.kasse)} | ${g((z) => z.kasseMedian)} | ${g((z) => z.kasseMin, 0)} | ${g((z) => z.kasseMax, 0)} | ${g((z) => z.kasseGini, 2)} | ${g((z) => z.schuld)} | ${g((z) => z.imMinus)} | ${g((z) => z.notkredite)} | ${g((z) => z.investorRettungen)} | ${g((z) => z.kader)} (${g((z) => z.kaderMin, 0)}–${g((z) => z.kaderMax, 0)}) | ${g((z) => z.kaderMw, 0)} | ${g((z) => z.top6, 0)} | ${g((z) => z.alter)} | ${g((z) => z.gehalt, 2)} | ${g((z) => z.top100, 1)} | ${g((z) => z.zugaenge)} | ${g((z) => z.kaeufe)} | ${g((z) => z.abloeseZuMw, 2)} | ${g((z) => z.handgeld, 2)} | ${g((z) => z.abfindung, 2)} | ${g((z) => z.apronAbgabe, 2)} | ${g((z) => z.transferBudget)} | ${g((z) => z.kannStammspieler, 0)} |`);
  }
}
md.push(``);
md.push(`## Was in diesem Lauf echt ist und was Schalter`);
md.push(``);
md.push(`| Baustein | Art | Quelle |`);
md.push(`| --- | --- | --- |`);
for (const e of ECHT_ODER_SCHALTER) md.push(`| ${e.baustein} | ${e.art} | ${e.quelle} |`);
md.push(``);

fs.mkdirSync(ausgabe, { recursive: true });
fs.writeFileSync(path.join(ausgabe, "bericht.md"), md.join("\n"));
fs.writeFileSync(path.join(ausgabe, "kennzahlen.json"), JSON.stringify(laeufe.map((e) => ({ parameter: e.parameter, zeilen: e.zeilen })), null, 1));
const csvKopf = ["saison", "liga", ...Object.keys(laeufe[0]!.zeilen[0]!.ligen["OLY-1"]!).filter((k) => k !== "liga")];
const csv = [csvKopf.join(";")];
for (const e of laeufe) for (const z of e.zeilen) for (const L of LIGEN) csv.push([z.saison, L, ...csvKopf.slice(2).map((k) => ((z.ligen[L] as unknown as Record<string, number | null>)[k] ?? "").toString().replace(".", ","))].join(";"));
fs.writeFileSync(path.join(ausgabe, "ligen-saisons.csv"), csv.join("\n"));
if (!hat("--stumm")) console.log(md.slice(0, 6 + saisons + 4).join("\n") + `\n\nVolle Tabellen: ${path.join(ausgabe, "bericht.md")}`);
