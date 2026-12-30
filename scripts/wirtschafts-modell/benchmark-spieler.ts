/**
 * Benchmark-Spieler (W0b, Chris 19.12.): Wie stark ändert sich der Marktwert, wenn sich ein echter Spieler krass verbessert oder verschlechtert?
 *
 *   npx tsx scripts/wirtschafts-modell/benchmark-spieler.ts [--out ordner]
 *
 * Rechnet mit der ECHTEN Marktwert-Kette des Spiels (nicht mit der Kurve des Modells): zwölf Attribute → Rohwert je Disziplin (offizielle Matrix) →
 * Rang in der Liga je Disziplin → Disziplin-Wert → Rang → Marktwert je Disziplin (`rank-to-discipline-market-value.json`) → Summe über 20 Disziplinen.
 * Der Rest der Liga (2.983 Spieler) bleibt dabei unverändert; im Spiel entwickeln sich die anderen auch (Ränge schieben sich), das hier ist also
 * die Wirkung der eigenen Veränderung allein. Ohne Verkaufsfaktor: reiner Marktwert. Das Potenzial kommt aus der Modell-Formel (`potenzialRating`), nicht aus einem Spielstand.
 * Ergebnis: `benchmark.md`, `benchmark.json`, `benchmark.csv` im Ausgabeordner (Standard `outputs/wirtschafts-modell/benchmark`).
 */
import fs from "node:fs";
import path from "node:path";

import { buildLeagueDisciplineRatingsForOverride, buildLeagueDisciplineRatingsWithAttributeOverrides, buildLeagueRankContext } from "@/lib/player-formulas/discipline-rating-engine";
import { officialDisciplineWeightOrder } from "@/lib/player-generator/official-discipline-weights";
import mwTabelle from "@/references/formulas/rank-to-discipline-market-value.json";

import { erzeugeWelt, modellMwFuer, potenzialRating, STANDARD } from "./kern";

type Roh = { id: string; name: string; className: string; rating: number; marketValue: number; coreStats: { pow: number; spe: number; men: number; soc: number }; attributeSheetStats: Record<string, number | null>; disciplineRatings: Record<string, number> };
const ATTR = ["power", "health", "stamina", "intelligence", "awareness", "determination", "speed", "dexterity", "charisma", "will", "spirit", "torment"] as const;
type Attr = Record<(typeof ATTR)[number], number>;

function arg(name: string): string | null { const i = process.argv.indexOf(name); return i >= 0 ? (process.argv[i + 1] ?? null) : null; }
const ausgabe = path.resolve(arg("--out") ?? "outputs/wirtschafts-modell/benchmark");
const spieler = JSON.parse(fs.readFileSync("data/generated/oly-player-stats.json", "utf8")) as Roh[];
const mwJeRang = (mwTabelle as Array<{ rank: number; disciplineMarketValue: number }>).map((x) => x.disciplineMarketValue);

// Grundlage: Ligaränge je Disziplin neu gerechnet (wie das Spiel am Saisonende), Rest der Liga bleibt stehen
const grund = buildLeagueDisciplineRatingsWithAttributeOverrides(spieler as never, "alt", {});
const stat = new Map(spieler.map((p) => [p.id, grund.get(p.id) ?? p.disciplineRatings] as const));
const ctx = buildLeagueRankContext(spieler as never, "alt")!;
const sortiert: Record<string, number[]> = {};
for (const d of officialDisciplineWeightOrder) sortiert[d] = spieler.map((p) => stat.get(p.id)![d] ?? -1).sort((a, b) => b - a);
const zaehleGroesser = (liste: number[], x: number) => { let lo = 0; let hi = liste.length; while (lo < hi) { const m = (lo + hi) >>> 1; if (liste[m]! > x) lo = m + 1; else hi = m; } return lo; };

function attr(p: Roh): Attr { return Object.fromEntries(ATTR.map((a) => [a, p.attributeSheetStats[a] ?? 0])) as Attr; }
const mittel = (a: Attr) => ATTR.reduce((s, k) => s + a[k], 0) / ATTR.length;
const klemme = (a: Attr): Attr => Object.fromEntries(ATTR.map((k) => [k, Math.max(0, Math.min(100, a[k]))])) as Attr;

/** Marktwert eines Spielers mit diesen Attributen (Rest der Liga unverändert). */
function mwFuer(p: Roh, a: Attr): number {
  const neu = buildLeagueDisciplineRatingsForOverride(ctx, p.id, a as never)!;
  const alt = stat.get(p.id)!;
  let summe = 0;
  for (const d of officialDisciplineWeightOrder) {
    const x = neu[d];
    if (x == null) continue;
    let rang = zaehleGroesser(sortiert[d]!, x) + 1;
    if ((alt[d] ?? -1) > x) rang -= 1; // er selbst steht in der Liste
    summe += mwJeRang[Math.min(rang, mwJeRang.length) - 1] ?? 0;
  }
  return Math.round(summe * 100) / 100;
}

// ── Modell-Welt für den Vergleich mit der Kurve und das Potenzial ──
const welt = erzeugeWelt({ ...STANDARD, saisons: 1 });
const modell = new Map(welt.spieler.map((s) => [s.id, s] as const));
const pot = (p: Roh) => potenzialRating(p.id, p.rating, p.coreStats);
const mwHeute = new Map(spieler.map((p) => [p.id, mwFuer(p, attr(p))] as const));

// ── Auswahl (deterministisch aus den Daten) ──
const mitte = (lo: number, hi: number) => spieler.filter((p) => p.marketValue >= lo && p.marketValue <= hi);
const luft = (p: Roh) => pot(p) - p.rating;
const streuung = (p: Roh) => { const a = attr(p); const m = mittel(a); return Math.sqrt(ATTR.reduce((s, k) => s + (a[k] - m) ** 2, 0) / ATTR.length); };
const maxVon = <T,>(l: T[], f: (x: T) => number) => l.reduce((b, x) => (f(x) > f(b) ? x : b), l[0]!);
const minVon = <T,>(l: T[], f: (x: T) => number) => l.reduce((b, x) => (f(x) < f(b) ? x : b), l[0]!);
const gewaehlt: Array<{ rolle: string; p: Roh }> = [];
const nimm = (rolle: string, p: Roh) => { if (!gewaehlt.some((g) => g.p.id === p.id)) gewaehlt.push({ rolle, p }); };
nimm("Rohdiamant: Marktwert um 20, viel Luft zum Potenzial", maxVon(mitte(17, 24), luft));
nimm("Schwach heute, hohes Potenzial (MW um 6)", maxVon(mitte(4, 8), luft));
nimm("Mittelklasse (MW um 40), mittlere Luft", minVon(mitte(36, 44), (p) => Math.abs(luft(p) - 15)));
nimm("Spezialist: MW um 20, sehr ungleiche Attribute", maxVon(mitte(17, 24), streuung));
nimm("MW um 20, kaum Luft (Potenzial erreicht)", minVon(mitte(17, 24), luft));
nimm("Star (MW um 60), Absturz-Fall", minVon(mitte(55, 65), (p) => Math.abs(luft(p) - 5)));
nimm("Superstar (höchster MW), Absturz-Fall", maxVon(spieler, (p) => mwHeute.get(p.id)!));
nimm("Oberes Mittelfeld (MW um 30), Absturz-Fall", minVon(mitte(27, 33), (p) => Math.abs(luft(p) - 10)));

type Szenario = { name: string; netto: number; art: "gleich" | "schwerpunkt"; potGrenze: boolean };
const SZENARIEN: Szenario[] = [
  { name: "+15 je Saison", netto: 15, art: "gleich", potGrenze: false },
  { name: "+25 je Saison", netto: 25, art: "gleich", potGrenze: false },
  { name: "+35 je Saison", netto: 35, art: "gleich", potGrenze: false },
  { name: "+25 Schwerpunkt (4 beste Attribute)", netto: 25, art: "schwerpunkt", potGrenze: false },
  { name: "+25 mit Potenzial-Decke", netto: 25, art: "gleich", potGrenze: true },
  { name: "−15 je Saison", netto: -15, art: "gleich", potGrenze: false },
  { name: "−25 je Saison", netto: -25, art: "gleich", potGrenze: false },
  { name: "−35 je Saison", netto: -35, art: "gleich", potGrenze: false },
];
const SAISONS = 5;
const GEEICHT = 7;

function verlauf(p: Roh, sz: Szenario) {
  let a = attr(p);
  const start = mittel(a);
  const luftNetto = Math.max(0, luft(p)) * 12; // Platz bis zum Potenzial in Netto-Punkten
  const top4 = [...ATTR].sort((x, y) => a[y] - a[x]).slice(0, 4);
  let gesamt = 0;
  const zeilen: Array<{ saison: number; netto: number; nettoSumme: number; attrMittel: number; mw: number; mwAenderungProzent: number; modellMw: number; rating: number }> = [];
  const mw0 = mwHeute.get(p.id)!;
  for (let s = 1; s <= SAISONS; s += 1) {
    let n = sz.netto;
    if (sz.potGrenze && n > 0) n = Math.max(0, Math.min(n, luftNetto - gesamt));
    const next = { ...a };
    const ziel = sz.art === "schwerpunkt" ? top4 : [...ATTR];
    for (const k of ziel) next[k] = a[k] + n / ziel.length;
    a = klemme(next);
    gesamt = (mittel(a) - start) * ATTR.length;
    const mw = mwFuer(p, a);
    const ratingNeu = p.rating + (mittel(a) - start);
    zeilen.push({ saison: s, netto: Math.round(n * 10) / 10, nettoSumme: Math.round(gesamt * 10) / 10, attrMittel: Math.round(mittel(a) * 10) / 10, mw, mwAenderungProzent: Math.round(((mw - mw0) / Math.max(0.01, mw0)) * 1000) / 10, modellMw: modellMwFuer(welt, modell.get(p.id)!, ratingNeu), rating: Math.round(ratingNeu * 10) / 10 });
  }
  return zeilen;
}

// Obergrenze: alle Attribute 100 (Rang 1 in jeder Disziplin) und Untergrenze: alle 0
const alle = (v: number) => Object.fromEntries(ATTR.map((k) => [k, v])) as Attr;
const mwObergrenze = mwFuer(spieler[0]!, alle(100));
const mwUntergrenze = mwFuer(spieler[0]!, alle(0));

const ergebnis = gewaehlt.map(({ rolle, p }) => ({
  rolle, id: p.id, name: p.name, klasse: p.className, rating: p.rating, attrMittel: Math.round(mittel(attr(p)) * 10) / 10, mwImSpiel: p.marketValue, mwNeuGerechnet: mwHeute.get(p.id)!,
  potenzial: Math.round(pot(p) * 10) / 10, luft: Math.round(luft(p) * 10) / 10, szenarien: SZENARIEN.map((sz) => ({ szenario: sz.name, verlauf: verlauf(p, sz) })),
}));

// Steigung: Marktwert-Aenderung je +1 Netto fuer eine Stichprobe nach Marktwert-Stufe (ein Schritt von +/-15 Netto gleichmaessig)
const stufen: Array<[string, number, number]> = [["MW unter 5", 0, 5], ["MW 5 bis 15", 5, 15], ["MW 15 bis 30", 15, 30], ["MW 30 bis 60", 30, 60], ["MW über 60", 60, 999]];
const steigung = stufen.map(([name, lo, hi]) => {
  const l = spieler.filter((p) => mwHeute.get(p.id)! >= lo && mwHeute.get(p.id)! < hi);
  const probe = l.filter((_, i) => i % Math.max(1, Math.floor(l.length / 60)) === 0).slice(0, 60);
  const wirkung = (netto: number) => {
    const r = probe.map((p) => { const a = attr(p); const neu = klemme(Object.fromEntries(ATTR.map((k) => [k, a[k] + netto / ATTR.length])) as Attr); const m0 = mwHeute.get(p.id)!; return { abs: mwFuer(p, neu) - m0, rel: (mwFuer(p, neu) - m0) / Math.max(0.01, m0) }; });
    return { abs: r.reduce((s, x) => s + x.abs, 0) / r.length, rel: (r.reduce((s, x) => s + x.rel, 0) / r.length) * 100 };
  };
  const mod = (netto: number, teiler = 12) => { const r = probe.map((p) => { const m = modell.get(p.id)!; const m0 = m.mw; return (modellMwFuer(welt, m, m.rating + netto / teiler) - m0) / Math.max(0.01, m0); }); return (r.reduce((s, x) => s + x, 0) / r.length) * 100; };
  return { stufe: name, n: l.length, probe: probe.length, plus15: wirkung(15), plus35: wirkung(35), minus15: wirkung(-15), minus35: wirkung(-35), modellPlus15: mod(15), modellPlus35: mod(35), modellMinus15: mod(-15), modellMinus35: mod(-35), geeichtPlus15: mod(15, GEEICHT), geeichtPlus35: mod(35, GEEICHT), geeichtMinus15: mod(-15, GEEICHT), geeichtMinus35: mod(-35, GEEICHT) };
});

fs.mkdirSync(ausgabe, { recursive: true });
fs.writeFileSync(path.join(ausgabe, "benchmark.json"), JSON.stringify({ mwObergrenze, mwUntergrenze, ergebnis, steigung }, null, 2));
const csvZeilen: string[] = ["rolle,name,szenario,saison,netto,nettoSumme,attrMittel,mw,mwAenderungProzent,modellMw"];
for (const e of ergebnis) for (const sz of e.szenarien) for (const v of sz.verlauf) csvZeilen.push([`"${e.rolle}"`, e.name, `"${sz.szenario}"`, v.saison, v.netto, v.nettoSumme, v.attrMittel, v.mw, v.mwAenderungProzent, v.modellMw].join(","));
fs.writeFileSync(path.join(ausgabe, "benchmark.csv"), csvZeilen.join("\n") + "\n");

const f1 = (x: number) => x.toFixed(1);
const md: string[] = ["# Benchmark-Spieler: Attribute → Marktwert (echte Rang-Rechnung, ohne Verkaufsfaktor)", ""];
md.push(`Obergrenze (alle zwölf Attribute 100, Rang 1 in allen 20 Disziplinen): **${f1(mwObergrenze)}**. Untergrenze (alle 0): ${f1(mwUntergrenze)}. Höchster Marktwert heute im Spiel: ${f1(Math.max(...spieler.map((p) => p.marketValue)))}.`, "");
md.push("## Die Spieler", "", "| Rolle | Name | Klasse | Rating | Ø Attribut | MW im Spiel | MW neu gerechnet | Potenzial (Modell) | Luft |", "| --- | --- | --- | --- | --- | --- | --- | --- | --- |");
for (const e of ergebnis) md.push(`| ${e.rolle} | ${e.name} | ${e.klasse} | ${f1(e.rating)} | ${f1(e.attrMittel)} | ${f1(e.mwImSpiel)} | ${f1(e.mwNeuGerechnet)} | ${f1(e.potenzial)} | ${f1(e.luft)} |`);
md.push("", "## Verlauf je Szenario (MW nach Saison 1 / 2 / 3 / 4 / 5; in Klammern Änderung gegen heute in Prozent und der Wert, den die Kurve des Modells einsetzen würde)", "");
for (const e of ergebnis) {
  md.push(`### ${e.name} (${e.rolle}), MW heute ${f1(e.mwNeuGerechnet)}`, "", "| Szenario | S1 | S2 | S3 | S4 | S5 | Ø Attribut nach S5 |", "| --- | --- | --- | --- | --- | --- | --- |");
  for (const sz of e.szenarien) md.push(`| ${sz.szenario} | ${sz.verlauf.map((v) => `${f1(v.mw)} (${v.mwAenderungProzent >= 0 ? "+" : ""}${f1(v.mwAenderungProzent)} %, Kurve ${f1(v.modellMw)})`).join(" | ")} | ${f1(sz.verlauf[SAISONS - 1]!.attrMittel)} |`);
  md.push("");
}
md.push("## Wie stark wirkt ein Netto-Schritt auf den Marktwert? (Stichprobe je Stufe, gleichmäßig auf alle zwölf Attribute, eine Saison)", "", "| Stufe | Spieler | +15 echt | +35 echt | −15 echt | −35 echt | +15 Kurve | +35 Kurve | −15 Kurve | −35 Kurve | +15 geeicht | +35 geeicht | −15 geeicht | −35 geeicht |", "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |");
for (const s of steigung) md.push(`| ${s.stufe} | ${s.n} | ${f1(s.plus15.abs)} (${f1(s.plus15.rel)} %) | ${f1(s.plus35.abs)} (${f1(s.plus35.rel)} %) | ${f1(s.minus15.abs)} (${f1(s.minus15.rel)} %) | ${f1(s.minus35.abs)} (${f1(s.minus35.rel)} %) | ${f1(s.modellPlus15)} % | ${f1(s.modellPlus35)} % | ${f1(s.modellMinus15)} % | ${f1(s.modellMinus35)} % | ${f1(s.geeichtPlus15)} % | ${f1(s.geeichtPlus35)} % | ${f1(s.geeichtMinus15)} % | ${f1(s.geeichtMinus35)} % |`);
md.push("", "Lesehilfe: „echt“ ist die Rang-Rechnung des Spiels (absolute Änderung in C, in Klammern Prozent), „Kurve“ die Prozent-Änderung, die das Wirtschafts-Modell (Rating-Kurve, Netto ÷ 12) für denselben Schritt einsetzt, „geeicht“ dieselbe Kurve mit Netto ÷ 7. Weichen beide stark ab, ist die Kurve für diese Stufe falsch geeicht.", "");
fs.writeFileSync(path.join(ausgabe, "benchmark.md"), md.join("\n"));
console.log(md.join("\n"));
