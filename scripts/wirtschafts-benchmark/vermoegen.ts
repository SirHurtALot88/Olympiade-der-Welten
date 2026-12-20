/**
 * VERMÖGEN GEGEN WELTFAKTOR (Chris, 20.12.): Der Weltfaktor ist die Stellschraube für das Vermögen der Welt (Kasse − Schulden + Marktwerte der Kader + Anlagen).
 * Ziel: ein Jahr bei 0,82 senkt es um etwa 12 bis 15 %, bei 0,9 um etwa 10 %, bei 1,24 hebt es um etwa 24 %; über die Jahre nur leichte Inflation.
 *
 *   npx tsx scripts/wirtschafts-benchmark/vermoegen.ts [--seeds 3] [--saisons 30] [--out ordner]
 *
 * Schreibt `vermoegen.md` nach `--out` (Standard `outputs/wirtschafts-benchmark/vermoegen`). Nur Messung am Modell (Regel: docs/regeln/wirtschafts-benchmark.md).
 * Läufe: „neu“ = Stempel weltBoerse (Börse, Marktwerte folgen dem Faktor, Fans/Marketing voll), „alt“ = Würfel wie vor dem Stempel, „aus“ = Faktor immer 1 (Grunddrift).
 */
import fs from "node:fs";
import path from "node:path";

import { fuehreBenchmarkAus, ladeSpielerliste, type Ergebnis, type Parameter } from "./modell";

const arg = (n: string) => {
  const i = process.argv.indexOf(n);
  return i >= 0 ? (process.argv[i + 1] ?? null) : null;
};
const seeds = Number(arg("--seeds") ?? 3);
const saisons = Number(arg("--saisons") ?? 30);
const ausgabe = path.resolve(arg("--out") ?? "outputs/wirtschafts-benchmark/vermoegen");
const roh = ladeSpielerliste();

const ALT: Partial<Parameter> = { weltfaktor: "spiel", markt: { runter: 0, hoch: 0 }, fansElast: 0.7, fansTeil: null };
const NEU: Partial<Parameter> = {};
const AUS: Partial<Parameter> = { weltfaktor: "aus", markt: { runter: 0, hoch: 0 } };

const lauf = (extra: Partial<Parameter>, n = saisons): Ergebnis[] => Array.from({ length: seeds }, (_, i) => fuehreBenchmarkAus({ saisons: n, ...extra, seed: 1 + i }, roh));
const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const sd = (a: number[]) => {
  const m = mean(a);
  return Math.sqrt(mean(a.map((x) => (x - m) ** 2)));
};
const f = (x: number | null | undefined, d = 1) => (x == null || !Number.isFinite(x) ? "-" : x.toFixed(d));
const pc = (x: number, d = 1) => `${x >= 0 ? "+" : ""}${(100 * x).toFixed(d)} %`;

const md: string[] = [];
const h = (t: string) => md.push("", t, "");
const tab = (kopf: string[], zeilen: string[][]) => {
  md.push(`| ${kopf.join(" | ")} |`, `|${kopf.map(() => " ---: |").join("")}`);
  for (const z of zeilen) md.push(`| ${z.join(" | ")} |`);
};

const neu = lauf(NEU);
const alt = lauf(ALT);
const aus = lauf(AUS);

/** Vermögen am Ende einer Saison ohne den Marktsprung zur nächsten (`vor`), Anlagen auf Wunsch weggelassen (Hauptzahl: Kasse − Schulden + Marktwerte). */
type VermoegenQuelle = { vorSprung: number; anlagen: number };
const wert = (v: VermoegenQuelle, mitAnlagen: boolean) => v.vorSprung - (mitAnlagen ? 0 : v.anlagen);
const MIT_ANLAGEN = process.argv.includes("--mit-anlagen");

/** Jahresänderung des Reinvermögens je Saison und Saat, gegen die Vorsaison (Saison 1 fehlt). */
type Jahr = { faktor: number; delta: number; grund: number; saat: number; saison: number };
const jahre = (ls: Ergebnis[], liga?: string): Jahr[] =>
  ls.flatMap((e, saat) =>
    e.zeilen
      .filter((z) => z.saison >= 2)
      .map((z, i) => {
        const vor = e.zeilen[i]!;
        const jetzt = wert(liga ? z.ligen[liga]!.vermoegen : z.vermoegen, MIT_ANLAGEN);
        const davor = wert(liga ? vor.ligen[liga]!.vermoegen : vor.vermoegen, MIT_ANLAGEN);
        return { faktor: z.weltFaktor, delta: jetzt / davor - 1, grund: 0, saat, saison: z.saison };
      }),
  );
const grundDrift = (liga?: string) => {
  const a = jahre(aus, liga);
  const m = new Map<string, number>();
  for (const j of a) m.set(`${j.saat}:${j.saison}`, j.delta);
  return m;
};
const mitGrund = (js: Jahr[], liga?: string): Jahr[] => {
  const g = grundDrift(liga);
  return js.map((j) => ({ ...j, grund: g.get(`${j.saat}:${j.saison}`) ?? 0 }));
};

md.push(`# Weltfaktor und Vermögen (Lauf ${new Date().toISOString().slice(0, 10)})`);
md.push("", `${saisons} Saisons, ${seeds} Saaten, 200 Klubs. Vermögen = Kasse − Schulden + Marktwerte der Kader (Hauptzahl; mit \`--mit-anlagen\` zusätzlich Anlagen = Ausbau zum Anschaffungswert, im Modell ohne Obergrenze und Abschreibung). „neu“ = Stempel weltBoerse, „alt“ = Würfel wie vorher, „aus“ = Faktor immer 1 (zeigt die Grunddrift aus Alterung und Wiedergeburt, die vom Faktor unabhängig ist). Nur Modell, kein Messlauf am echten Spiel.`);

// ── 1. Ein Jahr mit festem Faktor ───────────────────────────────────────────────────────────────────────────────────────────────────
h("## 1. Ein Jahr mit festem Faktor (zehn ruhige Jahre mit Faktor 1, dann ein Jahr F)");
{
  const faktoren = [0.82, 0.9, 1.0, 1.1, 1.24];
  const zeilen: string[][] = [];
  for (const F of faktoren) {
    const folge = [...Array(10).fill(1), F, 1, 1].join(",");
    const lsNeu = lauf({ ...NEU, weltfaktor: folge }, 12);
    const lsAlt = lauf({ ...ALT, weltfaktor: folge }, 12);
    const lsAus = lauf({ ...AUS }, 12);
    const d = (ls: Ergebnis[]) => mean(ls.map((e) => wert(e.zeilen[10]!.vermoegen, MIT_ANLAGEN) / wert(e.zeilen[9]!.vermoegen, MIT_ANLAGEN) - 1));
    const dAus = d(lsAus);
    const dNeu = d(lsNeu);
    const dAlt = d(lsAlt);
    zeilen.push([f(F, 2), pc(F - 1, 0), pc(dNeu - dAus), pc(dAlt - dAus), pc(dNeu), pc(dAus)]);
  }
  tab(["Faktor F", "Ziel (Chris)", "neu: Vermögen im Jahr (ohne Grunddrift)", "alt: dasselbe", "neu roh", "Grunddrift (Faktor 1)"], zeilen);
  md.push("", "Ziel nach Chris: 0,82 → etwa −12 bis −15 %, 0,9 → etwa −10 %, 1,24 → etwa +24 %. „Im Jahr“ = Vermögen am Ende des Jahres gegen das Vermögen am Ende des Vorjahres, die Marktwerte also ohne den Sprung zur nächsten Saison.");
}

// ── 2. Über alle Jahre des Laufs ────────────────────────────────────────────────────────────────────────────────────────────────────
h("## 2. Faktor gegen Vermögensänderung über den ganzen Lauf (Wirkung = Änderung minus Grunddrift derselben Saat und Saison)");
const klassen: Array<[string, number, number]> = [
  ["unter 0,85", 0, 0.85],
  ["0,85 bis 0,95", 0.85, 0.95],
  ["0,95 bis 1,05", 0.95, 1.05],
  ["1,05 bis 1,15", 1.05, 1.15],
  ["über 1,15", 1.15, 9],
];
const klassenTabelle = (ls: Ergebnis[], liga?: string) => {
  const js = mitGrund(jahre(ls, liga), liga);
  return klassen.map(([name, lo, hi]) => {
    const sel = js.filter((j) => j.faktor >= lo && j.faktor < hi);
    const fa = mean(sel.map((j) => j.faktor));
    const wirk = mean(sel.map((j) => j.delta - j.grund));
    return { name, n: sel.length, fa, wirk, roh: mean(sel.map((j) => j.delta)), streu: sd(sel.map((j) => j.delta - j.grund)) };
  });
};
for (const [titel, ls] of [["neu (Stempel weltBoerse)", neu], ["alt (Würfel wie vorher)", alt]] as const) {
  md.push(`**${titel}**`, "");
  tab(
    ["Faktor", "Jahre", "Ø Faktor", "Ziel (F−1)", "Wirkung auf Vermögen", "roh", "Streuung"],
    klassenTabelle(ls).map((k) => [k.name, String(k.n), f(k.fa, 2), pc(k.fa - 1), pc(k.wirk), pc(k.roh), pc(k.streu)]),
  );
  md.push("");
}
{
  const js = mitGrund(jahre(neu));
  const x = js.map((j) => j.faktor - 1);
  const y = js.map((j) => j.delta - j.grund);
  const mx = mean(x), my = mean(y);
  const steig = x.reduce((s, v, i) => s + (v - mx) * (y[i]! - my), 0) / x.reduce((s, v) => s + (v - mx) ** 2, 0);
  md.push(`Steigung (neu, alle Jahre): Vermögensänderung = ${f(steig, 2)} × (Faktor − 1) ${my - steig * mx >= 0 ? "+" : "−"} ${f(Math.abs(my - steig * mx) * 100, 1)} Prozentpunkte. Ziel: 1,0.`);
}

// ── 3. Je Liga ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
h("## 3. Je Liga: Wirkung auf das Vermögen je Faktorklasse (neu)");
{
  const ligen = ["OLY-1", "OLY-2", "AUR-1", "AUR-2", "SOL-1", "SOL-2", "BRU-1", "BRU-2", "VES-1", "VES-2"];
  const zeilen = ligen.map((L) => {
    const t = klassenTabelle(neu, L);
    return [L, ...t.map((k) => pc(k.wirk))];
  });
  tab(["Liga", ...klassen.map(([n]) => n)], zeilen);
}

// ── 4. Inflation und Aufbau des Vermögens ──────────────────────────────────────────────────────────────────────────────────────────
h("## 4. Vermögen der Welt über die Saisons (Mittel der Saaten)");
{
  const zeigen = [1, 5, 10, 15, 20, 25, saisons].filter((s, i, a) => s <= saisons && a.indexOf(s) === i);
  const v = (ls: Ergebnis[], s: number, k: "gesamt" | "kasse" | "kaderMw" | "anlagen") => mean(ls.map((e) => e.zeilen[s - 1]!.vermoegen[k]));
  tab(
    ["Saison", "Faktor Ø", "neu: Vermögen", "davon Kasse", "davon Kader-MW", "davon Anlagen", "Marktindex", "alt: Vermögen", "aus: Vermögen"],
    zeigen.map((s) => [String(s), f(mean(neu.map((e) => e.zeilen[s - 1]!.weltFaktor)), 2), f(v(neu, s, "gesamt"), 0), f(v(neu, s, "kasse"), 0), f(v(neu, s, "kaderMw"), 0), f(v(neu, s, "anlagen"), 0), f(mean(neu.map((e) => e.zeilen[s - 1]!.marktIndex)), 2), f(v(alt, s, "gesamt"), 0), f(v(aus, s, "gesamt"), 0)]),
  );
  const fl = neu.flatMap((e) => e.zeilen.map((z) => z.weltFaktor));
  md.push("", `Faktor (neu): Mittel ${f(mean(fl), 3)}, Streuung ${f(sd(fl), 3)}, tiefster ${f(Math.min(...fl), 2)}, höchster ${f(Math.max(...fl), 2)}; Marktindex nach ${saisons} Saisons ${f(mean(neu.map((e) => e.zeilen[saisons - 1]!.marktIndex)), 2)} (Spanne der Saaten ${f(Math.min(...neu.map((e) => e.zeilen[saisons - 1]!.marktIndex)), 2)} bis ${f(Math.max(...neu.map((e) => e.zeilen[saisons - 1]!.marktIndex)), 2)}); Inflation je Jahr im Mittel ${pc(Math.pow(mean(neu.map((e) => e.zeilen[saisons - 1]!.marktIndex)), 1 / saisons) - 1)}.`);
}

// ── 5. Gesundheit der Welt ──────────────────────────────────────────────────────────────────────────────────────────────────────────
h("## 5. Bricht dabei etwas? (Saisons 5 bis Ende, Mittel je Saison)");
{
  const z = (ls: Ergebnis[]) => ls.flatMap((e) => e.zeilen.filter((r) => r.saison >= 5));
  const zeile = (name: string, ls: Ergebnis[]) => {
    const r = z(ls);
    return [name, f(mean(r.map((x) => x.notkredite)), 2), f(mean(r.map((x) => x.pleiten)), 2), f(mean(r.map((x) => x.imMinus)), 1), f(mean(r.map((x) => x.sanierung)), 1), f(mean(r.map((x) => x.kaderMittel)), 2), f(mean(r.map((x) => x.wechsel.gesamt)), 0), pc(mean(r.map((x) => x.horter)), 0), f(Math.max(...r.map((x) => Math.abs(x.rest))), 6)];
  };
  tab(["Lauf", "Notkredite/Saison", "Pleiten/Saison", "im Minus", "Sanierung", "Kader Ø", "Wechsel/Saison", "Horter", "größter Rest (muss 0)"], [zeile("neu", neu), zeile("alt", alt), zeile("aus", aus)]);
}

fs.mkdirSync(ausgabe, { recursive: true });
fs.writeFileSync(path.join(ausgabe, "vermoegen.md"), md.join("\n") + "\n");
console.log(md.join("\n"));
