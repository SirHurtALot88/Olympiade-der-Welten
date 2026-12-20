/**
 * APRON-WIRKUNG (Chris, 20.12.): Was zahlen die Aprons wirklich, wer zahlt, wer bekommt, wie liegen die Kassen?
 *
 *   npx tsx scripts/wirtschafts-benchmark/apron-wirkung.ts [--saisons 40] [--seeds 3] [--ab 6] [--out ordner]
 *
 * Rechnet im Wirtschafts-Benchmark (echtes `computeApronSettlement`, siehe `docs/regeln/wirtschafts-benchmark.md`) mehrere Linien-Varianten
 * und schreibt `bericht.md` + `zahlen.json`. Ausgewertet werden unsere 40 Teams (zwei Ligen zu 20), Saisons ab `--ab` (eingeschwungen).
 * Nur Messung: nichts davon ist im Spiel geändert. Die Sätze (0,8/1,6) und der Deckel bleiben wie im Spiel, es wandern nur die Linien.
 */
import fs from "node:fs";
import path from "node:path";

import { fuehreBenchmarkAus, gini, ladeSpielerliste, type ApronLogZeile, type Ergebnis, type Parameter } from "./modell";

function arg(name: string): string | null {
  const i = process.argv.indexOf(name);
  return i >= 0 ? (process.argv[i + 1] ?? null) : null;
}
const saisons = Number(arg("--saisons") ?? 40);
const seeds = Number(arg("--seeds") ?? 3);
const ab = Number(arg("--ab") ?? 6);
const ausgabe = path.resolve(arg("--out") ?? "outputs/wirtschafts-benchmark/apron-wirkung");

type Variante = { id: string; name: string; extra: Partial<Parameter> };
const spielF = { apronFaktor: "welt" as const, apronProtokoll: true };
const VARIANTEN: Variante[] = [
  { id: "A0", name: "Aus (kein Apron)", extra: { ...spielF, apron: "aus" } },
  { id: "A1", name: "Ist: 1,20 / 1,40", extra: { ...spielF, apron: "oly", apronLinien: [1.2, 1.4] } },
  { id: "A2", name: "Linien 1,10 / 1,30", extra: { ...spielF, apron: "oly", apronLinien: [1.1, 1.3] } },
  { id: "A3", name: "Linien 1,05 / 1,20", extra: { ...spielF, apron: "oly", apronLinien: [1.05, 1.2] } },
  { id: "A4", name: "Linien 1,00 / 1,15", extra: { ...spielF, apron: "oly", apronLinien: [1.0, 1.15] } },
  { id: "A5", name: "Linien 1,05 / 1,20, Apron auch im Ausland", extra: { ...spielF, apronLinien: [1.05, 1.2], apron: "alle" } },
];

const mittel = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const med = (a: number[]) => {
  const s = [...a].sort((x, y) => x - y);
  return s.length ? (s.length % 2 ? s[(s.length - 1) / 2]! : (s[s.length / 2 - 1]! + s[s.length / 2]!) / 2) : 0;
};
const f = (x: number, n = 1) => x.toFixed(n).replace(".", ",");

type Kenn = Record<string, number>;
function werte(laeufe: Ergebnis[]): Kenn {
  const sammel: Record<string, number[]> = {};
  const add = (k: string, v: number) => (sammel[k] ??= []).push(v);
  for (const e of laeufe) {
    const log = e.apronLog!;
    for (let s = ab; s <= saisons; s++) {
      const z = e.zeilen[s - 1]!;
      for (const liga of ["OLY-1", "OLY-2"]) {
        const l = log.filter((r) => r.saison === s && r.liga === liga);
        const zahler = l.filter((r) => r.abgabe > 0);
        const top5Z = [...l].sort((a, b) => b.lohn - a.lohn).slice(0, 5);
        add("zahler1", l.filter((r) => r.zone === 1).length);
        add("zahler2", l.filter((r) => r.zone === 2).length);
        add("zahlerAbg", zahler.length);
        add("topf", l.reduce((t, r) => t + r.abgabe, 0));
        add("topfAnteilEinn", l.reduce((t, r) => t + r.abgabe, 0) / l.reduce((t, r) => t + r.einnahmen, 0));
        add("top5Abgabe", mittel(top5Z.map((r) => r.abgabe)));
        add("top5AbgabeProzent", mittel(top5Z.map((r) => (100 * r.abgabe) / r.einnahmen)));
        add("top5Lohn", mittel(top5Z.map((r) => r.lohn)));
        add("top5Linie2", mittel(top5Z.map((r) => r.line2)));
        add("deckelGreift", l.filter((r) => r.roh > r.abgabe + 1e-9).length);
        const emp = l.filter((r) => r.empfaenger);
        add("empfaenger", emp.length);
        add("ausgleich", mittel(emp.map((r) => r.ausgleich)));
        add("ausgleichProzent", mittel(emp.map((r) => (100 * r.ausgleich) / r.einnahmen)));
        // Kassen
        const ks = [...l].sort((a, b) => b.kasse - a.kasse);
        const summeK = l.reduce((t, r) => t + Math.max(0, r.kasse), 0);
        add("kasseTop5", mittel(ks.slice(0, 5).map((r) => r.kasse)));
        add("kasseRestMedian", med(ks.slice(5).map((r) => r.kasse)));
        add("kasseTop5Anteil", summeK > 0 ? (100 * ks.slice(0, 5).reduce((t, r) => t + Math.max(0, r.kasse), 0)) / summeK : 0);
        add("kasseGini", gini(l.map((r) => r.kasse)));
        add("notkreditOly", l.filter((r) => r.notkredit).length);
        // Überschneidung: Top 5 Gehalt gegen Top 5 Kasse
        const ids = new Set(ks.slice(0, 5).map((r) => r.klub));
        add("top5Ueberschneidung", top5Z.filter((r) => ids.has(r.klub)).length);
        add("kasseTop5Gehalt", mittel(top5Z.map((r) => r.kasse)));
        // Reiche Top-Teams: die fünf mit dem höchsten Ruf (Sponsorrang)
        const rufTop = [...l].sort((a, b) => b.ruf - a.ruf).slice(0, 5);
        add("kasseRufTop5", mittel(rufTop.map((r) => r.kasse)));
        add("lohnRufTop5", mittel(rufTop.map((r) => r.lohn / r.line1 * (r.line1 > 0 ? 1 : 0))));
      }
      const nk = (ids: string[]) => ids.reduce((t, id) => t + (z.ligen[id]?.notkredite ?? 0), 0);
      add("notkreditWelt", nk(Object.keys(z.ligen)));
      add("notkreditOlyGesamt", nk(["OLY-1", "OLY-2"]));
      add("notkreditAusland", nk(Object.keys(z.ligen).filter((k) => !k.startsWith("OLY"))));
      add("weltKasse", z.kasseSumme);
      add("weltGini", z.kasseGini);
      add("mwInfl", z.mwInflationGesamt);
    }
  }
  return Object.fromEntries(Object.entries(sammel).map(([k, v]) => [k, mittel(v)]));
}

const roh = ladeSpielerliste();
const ergebnisse: Record<string, Kenn> = {};
for (const v of VARIANTEN) {
  const laeufe: Ergebnis[] = [];
  for (let sd = 1; sd <= seeds; sd++) laeufe.push(fuehreBenchmarkAus({ ...v.extra, saisons, seed: sd }, roh));
  // Varianten ohne Apron haben kein Protokoll mit Zonen, aber Kassen: das Protokoll läuft trotzdem (apronProtokoll true).
  ergebnisse[v.id] = werte(laeufe);
  process.stderr.write(`${v.id} ${v.name} fertig\n`);
}

const K = (id: string, k: string) => ergebnisse[id]![k] ?? 0;
const spalten = VARIANTEN.map((v) => v.id);
const zeile = (titel: string, k: string, n = 1, mal = 1) => `| ${titel} | ${spalten.map((id) => f(K(id, k) * mal, n)).join(" | ")} |`;
const md: string[] = [];
md.push(`# Apron-Wirkung (Messung ${new Date().toISOString().slice(0, 10)})`);
md.push("");
md.push(`${saisons} Saisons, ${seeds} Saaten, ausgewertet Saison ${ab} bis ${saisons}, unsere 40 Teams (zwei Ligen zu 20, je Liga gerechnet, dann Mittel). Sätze 0,8 / 1,6 und Deckel wie im Spiel, Salary-Faktor = Weltfaktor der Saison (Hebel greift nur über 0,88). Nur die Linien wandern.`);
md.push("");
md.push(`| Kennzahl je Liga und Saison | ${VARIANTEN.map((v) => `${v.id} ${v.name}`).join(" | ")} |`);
md.push(`|---|${spalten.map(() => "---").join("|")}|`);
md.push(zeile("Teams zwischen den Linien (zahlen 1. Apron)", "zahler1"));
md.push(zeile("Teams über der 2. Linie (zahlen 2. Apron)", "zahler2"));
md.push(zeile("Teams, die wirklich etwas zahlen", "zahlerAbg"));
md.push(zeile("Davon vom Deckel gekappt", "deckelGreift"));
md.push(zeile("Topf je Liga (C)", "topf"));
md.push(zeile("Topf in % der Ligaeinnahmen", "topfAnteilEinn", 1, 100));
md.push(zeile("Top-5-Gehalt: Ø Abgabe je Team (C)", "top5Abgabe"));
md.push(zeile("Top-5-Gehalt: Abgabe in % der Einnahmen", "top5AbgabeProzent"));
md.push(zeile("Empfänger je Liga", "empfaenger"));
md.push(zeile("Ø Ausgleich je Empfänger (C)", "ausgleich", 2));
md.push(zeile("Ausgleich in % der Einnahmen", "ausgleichProzent", 2));
md.push(zeile("Kasse Top 5 (Ø, C)", "kasseTop5", 0));
md.push(zeile("Kasse der übrigen 15 (Median, C)", "kasseRestMedian", 0));
md.push(zeile("Anteil der Top 5 an der Liga-Kasse (%)", "kasseTop5Anteil", 0));
md.push(zeile("Kassen-Gini der Liga", "kasseGini", 2));
md.push(zeile("Kasse der 5 Teuersten im Gehalt (Ø, C)", "kasseTop5Gehalt", 0));
md.push(zeile("Kasse der 5 mit dem höchsten Ruf (Ø, C)", "kasseRufTop5", 0));
md.push(zeile("Schnitt: von den Top-5-Gehalt auch Top-5-Kasse", "top5Ueberschneidung"));
md.push(zeile("Notkredite je Saison, unsere 2 Ligen zusammen", "notkreditOlyGesamt", 1));
md.push(zeile("Notkredite je Saison, Ausland (8 Ligen)", "notkreditAusland", 1));
md.push(zeile("Notkredite je Saison, ganze Welt", "notkreditWelt", 1));
md.push(zeile("Weltkasse (C)", "weltKasse", 0));
md.push(zeile("Kassen-Gini Welt", "weltGini", 2));
md.push("");
fs.mkdirSync(ausgabe, { recursive: true });
fs.writeFileSync(path.join(ausgabe, "bericht.md"), md.join("\n"));
fs.writeFileSync(path.join(ausgabe, "zahlen.json"), JSON.stringify({ saisons, seeds, ab, varianten: VARIANTEN.map((v) => ({ id: v.id, name: v.name })), ergebnisse }, null, 2));
console.log(md.join("\n"));
