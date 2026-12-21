/**
 * LANGLAUF 30–40 SAISONS (21.12., nur Modell): Kader, Kasse, Notkredite je Liga bei Saison 5/20/40 und Welt-Inflation.
 *
 *   node_modules/.bin/tsx scripts/wirtschafts-benchmark/lang-21-12.ts --v b55-g50-t60,b55-g70-t65 [--seeds 3] [--saisons 40] [--out ordner]
 *
 * Variantenname: b<Boden Lohn unten in %>-g<festes Geld +%>-t<TV Liga 2 in % von Liga 1>[-l<luftAb des Höhe-Reglers, Standard 15>][-w<Wirtschaftsfaktor in %, Standard 100>][-s<Steilheit der Gehaltskurve: Start-Abstand der vier Lohnklassen zu 1 in %, Standard 100>][-a<Ausblick: wie stark der Vorstand den Faktor schon im Plan einrechnet, in %>]; Grundlage wie `heute-21-12.ts` (Regeln 21.12.).
 */
import fs from "node:fs";
import path from "node:path";

import { lohnNiveauStart } from "@/lib/contracts/gehaltskurve";
import { fuehreBenchmarkAus, ladeSpielerliste, type Ergebnis, type Parameter } from "./modell";

const arg = (n: string) => {
  const i = process.argv.indexOf(n);
  return i >= 0 ? (process.argv[i + 1] ?? null) : null;
};
const seeds = Number(arg("--seeds") ?? 3);
const SAISONS = Number(arg("--saisons") ?? 40);
const varianten = (arg("--v") ?? "b55-g70-t50").split(",");
const ausgabe = path.resolve(arg("--out") ?? "outputs/wirtschafts-benchmark/lang-21-12");
const roh = ladeSpielerliste();
const KRAFT = { OLY: 1, AUR: 1.7, SOL: 1.35, BRU: 0.9, VES: 0.75 };
const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
const f = (x: number, d = 1) => (Number.isFinite(x) ? x.toFixed(d) : "–");
const pct = (x: number) => (Number.isFinite(x) ? `${(100 * x).toFixed(0)} %` : "–");

function parameter(id: string): Partial<Parameter> {
  const m = /^b(\d+)-g(\d+)-t(\d+)(?:-l(\d+))?(?:-w(\d+))?(?:-a(\d+))?(?:-s(\d+))?$/.exec(id);
  if (!m) throw new Error(`Variante ${id}?`);
  const boden = Number(m[1]) / 100;
  const geld = 1 + Number(m[2]) / 100;
  const t2 = Number(m[3]) / 100;
  const luftAb = m[4] ? Number(m[4]) : 15;
  const wf = m[5] ? Number(m[5]) / 100 : 1;
  const steil = m[7] ? Number(m[7]) / 100 : 1;
  const ausblick = m[6] ? Number(m[6]) / 100 : undefined;
  return {
    saisons: SAISONS,
    ...(ausblick !== undefined ? { ausblick } : {}),
    weltfaktor: Array.from({ length: SAISONS + 2 }, () => wf).join(","),
    geldkraft: KRAFT,
    sponsor: null,
    sponsorAusland: null,
    ligageld: { tv1: 48 * geld, tv2Anteil: t2, sockel: 0.5, spreiz: 1, eigen: 0, sicht2: 0.5, fallschirm: [0, 0], abKlausel: 0, aufKlausel: 0, abWeg: 0, aufPraemie: 0, kraft: KRAFT, wertung: [5, 4, 3, 2, 1], eigenFest: 18 * geld, puffer: [16, 12], ohneKraftEigen: true },
    aufAb: { anzahl: 3, rauschen: 0.07, rufRang: 0.25, rufWechsel: 8 },
    gehaltsMarkt: "markt",
    lohnKlassen: { schritt: 0.04, oben: 0.08, unten: -0.08, feder: 0.04, start: lohnNiveauStart().map((x) => 1 + (x - 1) * steil) as unknown as [number, number, number, number], medianLast: true, hoehe: { schritt: 0.03, schwelle: 0.05, signal: "kader", luftAb } },
    lohnIndexStart: 1,
    lohnUnten: boden,
    rahmen: { quote: 1, sperre: 1.1, max: 1.5, anteile: [0.5, 0.33, 0.15], aufsteiger: 0.5, draft: 1 },
    startKasse: [52, 29],
    draftSterne: { fuell: 2.6, skew: 1 },
    ruecklageFaktor: 0.75,
    tbAnteil: 0.9,
    lohnKonjunktur: 1,
  };
}

const LIGEN10: Array<[string, string, 1 | 2]> = [["OLY", "Olympiade", 1], ["OLY", "Olympiade", 2], ["AUR", "Aurelien", 1], ["AUR", "Aurelien", 2], ["SOL", "Solmara", 1], ["SOL", "Solmara", 2], ["BRU", "Brumeval", 1], ["BRU", "Brumeval", 2], ["VES", "Vesperia", 1], ["VES", "Vesperia", 2]];
const PUNKTE = [5, 10, 20, 30, 40].filter((s) => s <= SAISONS);
// Fenster: Mittel über 3 Saisons um den Punkt, glättet das Rauschen
const fenster = (s: number) => [s - 1, s, s + 1].filter((x) => x >= 1 && x <= SAISONS);

function auswerten(laeufe: Ergebnis[]) {
  const liga: Record<string, Record<number, Record<string, number[]>>> = {};
  const welt: Record<number, Record<string, number[]>> = {};
  const add = (o: Record<string, number[]>, n: string, x: number) => {
    if (Number.isFinite(x)) (o[n] ??= []).push(x);
  };
  for (const e of laeufe) {
    for (const z of e.aufAbLog!) {
      const id = `${z.kont}${z.stufe}`;
      const o = ((liga[id] ??= {})[z.saison] ??= {});
      add(o, "kader", z.kader);
      add(o, "stars", z.stars);
      add(o, "kasse", z.kasse);
      add(o, "quote", z.gehaltsbudget / z.feste);
      add(o, "kredit", z.kredit ? 1 : 0);
      add(o, "unter12", z.kader < 12 ? 1 : 0);
      add(o, "minus", z.kasse < 0 ? 1 : 0);
    }
    for (const w of e.zeilen) {
      const o = (welt[w.saison] ??= {});
      add(o, "gehaltInfl", w.gehaltInflation);
      add(o, "mwInfl", w.mwInflation);
      add(o, "gehaltMittel", w.gehaltMittel);
      add(o, "mwMittel", w.mwMittel);
      add(o, "lohnIndex", w.lohnIndex);
      add(o, "kasseSumme", w.kasseSumme);
      add(o, "gini", w.kasseGini);
      for (const [lid, l] of Object.entries(w.ligen)) add(o, `max_${lid.endsWith("-2") ? 2 : 1}`, l.kasseMax / Math.max(1, l.kasseMedian));
      add(o, "pleiten", w.pleiten);
      add(o, "kaderMittel", w.kaderMittel);
      add(o, "top100", w.top100Mw);
      add(o, "pool", w.pool);
    }
  }
  const L = (id: string, s: number, n: string) => mean(fenster(s).flatMap((x) => liga[id]?.[x]?.[n] ?? []));
  const W = (s: number, n: string) => mean(fenster(s).flatMap((x) => welt[x]?.[n] ?? []));
  return { L, W, liga, welt };
}

const md: string[] = [`# Langlauf ${SAISONS} Saisons, ${seeds} Saatstämme (Mittel über je 3 Saisons um den Punkt)`, ""];
const json: Record<string, unknown> = {};
for (const id of varianten) {
  const t0 = Date.now();
  const laeufe = Array.from({ length: seeds }, (_, i) => fuehreBenchmarkAus({ seed: 1 + i, ...parameter(id) }, roh));
  const { L, W } = auswerten(laeufe);
  console.error(`${id}: ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  md.push(`## ${id}`, "", "Kader / Kasse / Notkredit-Anteil / Teams unter 12 / Gehalt in % der festen Einnahmen", "", `| Liga | ${PUNKTE.map((s) => `Saison ${s}`).join(" | ")} |`, `| --- | ${PUNKTE.map(() => "---").join(" | ")} |`);
  const j: Record<string, unknown> = {};
  for (const [k, name, st] of LIGEN10) {
    const lid = `${k}${st}`;
    md.push(`| ${name} ${st} | ${PUNKTE.map((s) => `${f(L(lid, s, "kader"))} / ${f(L(lid, s, "kasse"), 0)} / ${pct(L(lid, s, "kredit"))} / ${pct(L(lid, s, "unter12"))} / ${pct(L(lid, s, "quote"))}`).join(" | ")} |`);
    j[lid] = Object.fromEntries(PUNKTE.map((s) => [s, { kader: L(lid, s, "kader"), kasse: L(lid, s, "kasse"), kredit: L(lid, s, "kredit"), unter12: L(lid, s, "unter12"), quote: L(lid, s, "quote"), stars: L(lid, s, "stars") }]));
  }
  const ligen1 = LIGEN10.filter((x) => x[2] === 1).map((x) => `${x[0]}1`);
  const ligen2 = LIGEN10.filter((x) => x[2] === 2).map((x) => `${x[0]}2`);
  const mit = (ids: string[], s: number, n: string) => mean(ids.map((i) => L(i, s, n)));
  md.push("", `| Schnitt | ${PUNKTE.map((s) => `Saison ${s}`).join(" | ")} |`, `| --- | ${PUNKTE.map(() => "---").join(" | ")} |`);
  md.push(`| Kader alle 10 Ligen | ${PUNKTE.map((s) => f(mit([...ligen1, ...ligen2], s, "kader"))).join(" | ")} |`);
  md.push(`| Kader Liga 1 / Liga 2 | ${PUNKTE.map((s) => `${f(mit(ligen1, s, "kader"))} / ${f(mit(ligen2, s, "kader"))}`).join(" | ")} |`);
  md.push(`| Ligen mit Kader ≥ 14 / ≥ 12 | ${PUNKTE.map((s) => `${[...ligen1, ...ligen2].filter((i) => L(i, s, "kader") >= 14).length} / ${[...ligen1, ...ligen2].filter((i) => L(i, s, "kader") >= 12).length}`).join(" | ")} |`);
  md.push(`| Kasse je Team Liga 1 / Liga 2 | ${PUNKTE.map((s) => `${f(mit(ligen1, s, "kasse"), 0)} / ${f(mit(ligen2, s, "kasse"), 0)}`).join(" | ")} |`);
  md.push(`| Teams im Minus (Kasse < 0), alle | ${PUNKTE.map((s) => pct(mit([...ligen1, ...ligen2], s, "minus"))).join(" | ")} |`);
  md.push(`| Welt: Ø Gehalt je Spieler | ${PUNKTE.map((s) => f(W(s, "gehaltMittel"), 2)).join(" | ")} |`);
  md.push(`| Welt: Ø Marktwert je Spieler | ${PUNKTE.map((s) => f(W(s, "mwMittel"), 1)).join(" | ")} |`);
  md.push(`| Welt: Gehalts-Inflation je Saison | ${PUNKTE.map((s) => pct(W(s, "gehaltInfl"))).join(" | ")} |`);
  md.push(`| Welt: MW-Inflation je Saison | ${PUNKTE.map((s) => pct(W(s, "mwInfl"))).join(" | ")} |`);
  md.push(`| Welt: Lohnhöhe (Regler) | ${PUNKTE.map((s) => f(W(s, "lohnIndex"), 2)).join(" | ")} |`);
  md.push(`| Welt: Ungleichheit der Kassen (Gini) | ${PUNKTE.map((s) => f(W(s, "gini"), 2)).join(" | ")} |`);
  md.push(`| Reichster Klub ÷ Median der Liga (Liga 1 / Liga 2) | ${PUNKTE.map((s) => `${f(W(s, "max_1"), 1)} / ${f(W(s, "max_2"), 1)}`).join(" | ")} |`);
  md.push(`| Welt: Kasse gesamt | ${PUNKTE.map((s) => f(W(s, "kasseSumme"), 0)).join(" | ")} |`);
  md.push(`| Welt: Pleiten je Saison | ${PUNKTE.map((s) => f(W(s, "pleiten"), 1)).join(" | ")} |`, "");
  j.welt = Object.fromEntries(PUNKTE.map((s) => [s, { gehaltInfl: W(s, "gehaltInfl"), mwInfl: W(s, "mwInfl"), gehaltMittel: W(s, "gehaltMittel"), mwMittel: W(s, "mwMittel"), lohnIndex: W(s, "lohnIndex"), kasseSumme: W(s, "kasseSumme"), pleiten: W(s, "pleiten") }]));
  json[id] = j;
}
fs.mkdirSync(ausgabe, { recursive: true });
fs.writeFileSync(path.join(ausgabe, "tabellen.md"), md.join("\n") + "\n");
fs.writeFileSync(path.join(ausgabe, "kennzahlen.json"), JSON.stringify(json, null, 1));
console.log(md.join("\n"));
