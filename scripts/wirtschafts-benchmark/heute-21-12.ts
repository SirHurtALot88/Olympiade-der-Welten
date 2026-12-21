/**
 * SCHNELLE MESSUNG „HEUTIGE GELDREGELN“ (21.12., nur Modell, kein Saisonlauf am Spiel).
 *
 *   node_modules/.bin/tsx scripts/wirtschafts-benchmark/heute-21-12.ts [--seeds 8] [--saisons 5] [--nur id,id] [--out ordner]
 *
 * Bildet die Regeln ab, die gerade ins Spiel kommen: Ligageld Bundesliga-Art (Sockel 50 %, Fünfjahreswertung 5:4:3:2:1), Sponsor-Garantie 18 C und Fans/Marketing-Puffer,
 * Gehaltsrahmen 100 % der festen Einnahmen (Sperre 110 %), Polster-Bonus rollierend (50/33/15 %, Aufsteiger im 1. Jahr mindestens 50 %), Lohn unten (Boden 0,65), Lohnklassen mit
 * Höhe-Regler, Draft am Gehaltsrahmen, Ausland unter denselben Regeln (TV-Geld je Gebiet ein Vielfaches, Sponsoren und Fans ohne Gebietsfaktor).
 * Schreibt `tabellen.md` und `kennzahlen.json` nach `--out` (Standard `outputs/wirtschafts-benchmark/heute-21-12`).
 */
import fs from "node:fs";
import path from "node:path";

import { lohnNiveauStart } from "@/lib/contracts/gehaltskurve";

import { fuehreBenchmarkAus, ladeSpielerliste, type AufAbZeile, type Ergebnis, type Parameter } from "./modell";

const arg = (n: string) => {
  const i = process.argv.indexOf(n);
  return i >= 0 ? (process.argv[i + 1] ?? null) : null;
};
const seeds = Number(arg("--seeds") ?? 8);
const SAISONS = Number(arg("--saisons") ?? 5);
const nur = arg("--nur")?.split(",") ?? null;
const ausgabe = path.resolve(arg("--out") ?? "outputs/wirtschafts-benchmark/heute-21-12");
const roh = ladeSpielerliste();

const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
const f = (x: number, d = 1) => (Number.isFinite(x) ? x.toFixed(d) : "–");
const pct = (x: number) => (Number.isFinite(x) ? `${(100 * x).toFixed(0)} %` : "–");

/** Geldkraft je Gebiet (Chris 20.12.): wirkt nur auf das TV-Geld. */
const KRAFT = { OLY: 1, AUR: 1.7, SOL: 1.35, BRU: 0.9, VES: 0.75 };
const AUFAB = { anzahl: 3, rauschen: 0.07, rufRang: 0.25, rufWechsel: 8 };

const heute = (mehr: Partial<Parameter> = {}): Partial<Parameter> => ({
  saisons: SAISONS,
  weltfaktor: Array.from({ length: SAISONS + 2 }, () => 1).join(","),
  geldkraft: KRAFT,
  sponsor: null,
  sponsorAusland: null,
  ligageld: { tv1: 48, tv2Anteil: 0.5, sockel: 0.5, spreiz: 1, eigen: 0, sicht2: 0.5, fallschirm: [0, 0], abKlausel: 0, aufKlausel: 0, abWeg: 0, aufPraemie: 0, kraft: KRAFT, wertung: [5, 4, 3, 2, 1], eigenFest: 18, puffer: [16, 12], ohneKraftEigen: true },
  aufAb: AUFAB,
  gehaltsMarkt: "markt",
  lohnKlassen: { schritt: 0.04, oben: 0.08, unten: -0.08, feder: 0.04, start: lohnNiveauStart() as unknown as [number, number, number, number], medianLast: true, hoehe: { schritt: 0.03, schwelle: 0.05, signal: "kader", luftAb: 15 } },
  lohnIndexStart: 1,
  lohnUnten: 0.65,
  rahmen: { quote: 1, sperre: 1.1, max: 1.5, anteile: [0.5, 0.33, 0.15], aufsteiger: 0.5, draft: 1 },
  startKasse: [52, 29],
  draftSterne: { fuell: 2.6, skew: 1 },
  ruecklageFaktor: 0.75,
  tbAnteil: 0.9,
  lohnKonjunktur: 1,
  ...mehr,
});
const R = (m: Partial<NonNullable<Parameter["rahmen"]>>): NonNullable<Parameter["rahmen"]> => ({ ...heute().rahmen!, ...m });

/** Variante mit mehr festem Geld (TV-Geld und Sponsor-Garantie mal `geld`, Puffer bleibt) und anderem Boden für Lohn unten. */
const geldVariante = (geld: number, boden: number, mehr: { regler?: number; kraft?: typeof KRAFT } = {}): Partial<Parameter> => {
  const b = heute().ligageld!;
  const h = heute();
  const kraft = mehr.kraft ?? KRAFT;
  return heute({
    lohnUnten: boden,
    geldkraft: kraft,
    ligageld: { ...b, kraft, tv1: b.tv1 * geld, eigenFest: (b.eigenFest ?? 0) * geld },
    ...(mehr.regler ? { lohnKlassen: { ...h.lohnKlassen!, hoehe: { ...h.lohnKlassen!.hoehe!, schritt: mehr.regler } } } : {}),
  });
};
type Variante = { id: string; titel: string; extra: Partial<Parameter> };
const VARIANTEN: Variante[] = [
  { id: "heute", titel: "Heutige Regeln (Löhne wie heute), Draft am Gehaltsrahmen 100 %, Aufsteiger im 1. Jahr mit 50 % Polster-Anteil", extra: heute() },
  { id: "ohne-aufsteiger-bonus", titel: "wie heute, aber Aufsteiger ohne Sonderanteil (nur ihr normaler Polster-Anteil)", extra: heute({ rahmen: R({ aufsteiger: 0 }) }) },
  { id: "draft-110", titel: "wie heute, Draft bis 110 % der festen Einnahmen (Stand #2837)", extra: heute({ rahmen: R({ draft: 1.1 }) }) },
  { id: "b55", titel: "Boden Lohn unten 0,55 statt 0,65, Geld wie heute", extra: geldVariante(1, 0.55) },
  { id: "b55-g15", titel: "Boden 0,55, festes Geld +15 %", extra: geldVariante(1.15, 0.55) },
  { id: "b55-g25", titel: "Boden 0,55, festes Geld +25 %", extra: geldVariante(1.25, 0.55) },
  { id: "b55-g35", titel: "Boden 0,55, festes Geld +35 %", extra: geldVariante(1.35, 0.55) },
  { id: "b55-g50", titel: "Boden 0,55, festes Geld +50 %", extra: geldVariante(1.5, 0.55) },
  { id: "b55-g70", titel: "Boden 0,55, festes Geld +70 %", extra: geldVariante(1.7, 0.55) },
  { id: "b55-g35-r6", titel: "Boden 0,55, festes Geld +35 %, Lohn-Regler 6 % statt 3 % je Saison", extra: geldVariante(1.35, 0.55, { regler: 0.06 }) },
  { id: "b45-g35", titel: "Boden 0,45, festes Geld +35 %", extra: geldVariante(1.35, 0.45) },
  { id: "b55-g35-arm", titel: "Boden 0,55, festes Geld +35 %, ärmere Gebiete TV-Faktor 1,0 / 0,9 statt 0,9 / 0,75", extra: geldVariante(1.35, 0.55, { kraft: { ...KRAFT, BRU: 1.0, VES: 0.9 } }) },
  { id: "draft-frei", titel: "Eichung: Draft ohne Rahmen (143 % der festen Einnahmen, Stand vor #2837)", extra: heute({ rahmen: R({ draft: 1.43 }) }) },
];

type Kenn = Record<string, number>;
function auswerten(laeufe: Ergebnis[], kont: string | null): Kenn {
  const k: Record<string, number[]> = {};
  const add = (n: string, x: number | null | undefined) => {
    if (x == null || !Number.isFinite(x)) return;
    (k[n] ??= []).push(x);
  };
  for (const e of laeufe) {
    for (const z of e.draftLog ?? []) {
      if (kont && z.kont !== kont) continue;
      const L = z.stufe;
      add(`dKader${L}`, z.kader);
      add(`dLohn${L}`, z.lohn);
      add(`dFeste${L}`, z.feste);
      add(`dQuote${L}`, z.lohn / z.feste);
      add(`dStars${L}`, z.stars);
      add(`dMw${L}`, z.mw / Math.max(1, z.kader));
      add(`dT6_${L}`, z.t6);
      add(`dKasse${L}`, z.kasse);
      add(`dUeber110_${L}`, z.lohn / z.feste > 1.1 ? 1 : 0);
      add(`dUnter12_${L}`, z.kader < 12 ? 1 : 0);
    }
    const log = e.aufAbLog!.filter((z) => !kont || z.kont === kont);
    const idx = new Map(e.aufAbLog!.map((z) => [`${z.klub}|${z.saison}`, z] as const));
    for (const z of log) {
      const L = z.stufe;
      const s = Math.min(z.saison, SAISONS);
      add(`kader${L}_s${s}`, z.kader);
      add(`stars${L}_s${s}`, z.stars);
      add(`quote${L}_s${s}`, z.gehaltsbudget / z.feste);
      add(`kasse${L}_s${s}`, z.kasse);
      add(`bonus${L}_s${s}`, z.angr / z.feste);
      add(`kredit${L}_s${s}`, z.kredit ? 1 : 0);
      add(`minus${L}_s${s}`, z.kasse < 0 ? 1 : 0);
      add(`unter12_${L}_s${s}`, z.kader < 12 ? 1 : 0);
      add(`ueber110_${L}_s${s}`, z.gehaltsbudget / z.feste > 1.1 ? 1 : 0);
      add(`ueber150_${L}_s${s}`, z.gehaltsbudget / z.feste > 1.5 ? 1 : 0);
      add(`ergebnis${L}_s${s}`, (z.einn - z.gehaltsbudget) / z.feste);
      if (z.auf) {
        const j1 = idx.get(`${z.klub}|${z.saison + 1}`);
        if (j1) add("aufHalt", j1.ab ? 0 : 1);
      }
      if (z.ab) {
        const j2 = idx.get(`${z.klub}|${z.saison + 2}`);
        if (j2) add("abZurueck", j2.stufe === 1 ? 1 : 0);
      }
    }
    for (const w of e.zeilen) {
      const s = Math.min(w.saison, SAISONS);
      for (const [id, l] of Object.entries(w.ligen)) {
        if (kont && !id.startsWith(kont)) continue;
        const L = id.endsWith("-2") ? 2 : 1;
        add(`notkredite${L}_s${s}`, l.notkredite / 20);
        add(`pleiten${L}_s${s}`, l.investorRettungen / 20);
        add(`gehaltSpieler${L}_s${s}`, l.gehalt);
        add(`apron${L}_s${s}`, 20 * l.apronAbgabe);
      }
      add(`lohnIndex_s${s}`, w.lohnIndex);
      add(`pool_s${s}`, w.pool);
    }
  }
  return Object.fromEntries(Object.entries(k).map(([n, w]) => [n, mean(w)]));
}

/** Stärke eines Gebiets gegen unsere obere Hälfte: Ø Beste 6 (Marktwert) der Liga 1 des Gebiets durch Ø Beste 6 der oberen Hälfte unserer Liga 1 (je Saison und Lauf). */
function staerke(laeufe: Ergebnis[]): Record<string, Record<number, number>> {
  const aus: Record<string, Record<number, number[]>> = {};
  for (const e of laeufe) {
    for (let s = 1; s <= SAISONS; s++) {
      const l1 = e.aufAbLog!.filter((z) => z.saison === s && z.stufe === 1);
      const oly = l1.filter((z) => z.kont === "OLY").map((z) => z.t6).sort((a, b) => b - a);
      const oben = mean(oly.slice(0, Math.ceil(oly.length / 2)));
      for (const k of ["OLY", "AUR", "SOL", "BRU", "VES"]) {
        const m = mean(l1.filter((z) => z.kont === k).map((z) => z.t6));
        ((aus[k] ??= {})[s] ??= []).push(m / oben);
      }
    }
  }
  return Object.fromEntries(Object.entries(aus).map(([k, v]) => [k, Object.fromEntries(Object.entries(v).map(([s, w]) => [Number(s), mean(w)]))]));
}

const json: Record<string, unknown> = {};
const erg: Array<{ v: Variante; oly: Kenn; aus: Kenn; kont: Record<string, Kenn>; st: Record<string, Record<number, number>> }> = [];
for (const v of VARIANTEN.filter((x) => !nur || nur.includes(x.id))) {
  const t0 = Date.now();
  const laeufe = Array.from({ length: seeds }, (_, i) => fuehreBenchmarkAus({ seed: 1 + i, ...v.extra }, roh));
  const oly = auswerten(laeufe, "OLY");
  const kont = Object.fromEntries(["AUR", "SOL", "BRU", "VES"].map((k) => [k, auswerten(laeufe, k)]));
  const aus = auswerten(laeufe.map((e) => ({ ...e, aufAbLog: e.aufAbLog!.filter((z) => z.kont !== "OLY"), draftLog: e.draftLog!.filter((z) => z.kont !== "OLY"), zeilen: e.zeilen.map((z) => ({ ...z, ligen: Object.fromEntries(Object.entries(z.ligen).filter(([id]) => !id.startsWith("OLY"))) })) })), null);
  const st = staerke(laeufe);
  erg.push({ v, oly, aus, kont, st });
  json[v.id] = { titel: v.titel, oly, ausland: aus, kontinente: kont, staerke: st };
  console.error(`${v.id}: ${seeds} Läufe, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}

const zeile = (name: string, g: (k: Kenn, e: (typeof erg)[number]) => string, wahl: (e: (typeof erg)[number]) => Kenn) => `| ${name} | ${erg.map((e) => g(wahl(e), e)).join(" | ")} |`;
const kopf = () => [`| | ${erg.map((e) => e.v.id).join(" | ")} |`, `| --- | ${erg.map(() => "---:").join(" | ")} |`];
const jeSaison = (titel: string, name: (L: number) => string, g: (k: Kenn, L: number, s: number) => string, wahl: (e: (typeof erg)[number]) => Kenn, Ls: number[] = [1, 2]) => {
  const out: string[] = ["", `### ${titel}`, "", ...kopf()];
  for (const L of Ls) for (let s = 1; s <= SAISONS; s++) out.push(zeile(`${name(L)} Saison ${s}`, (k) => g(k, L, s), wahl));
  return out;
};

const abschnitt = (titel: string, wahl: (e: (typeof erg)[number]) => Kenn): string[] => [
  "",
  `## ${titel}`,
  "",
  "### Direkt nach dem Startdraft",
  "",
  ...kopf(),
  zeile("Kader Liga 1 / Liga 2", (k) => `${f(k.dKader1!, 1)} / ${f(k.dKader2!, 1)}`, wahl),
  zeile("Stars (Marktwert ab 40) je Team Liga 1 / Liga 2", (k) => `${f(k.dStars1!, 2)} / ${f(k.dStars2!, 2)}`, wahl),
  zeile("Ø Marktwert je Spieler Liga 1 / Liga 2", (k) => `${f(k.dMw1!, 1)} / ${f(k.dMw2!, 1)}`, wahl),
  zeile("Gehalt in % der festen Einnahmen Liga 1 / Liga 2", (k) => `${pct(k.dQuote1!)} / ${pct(k.dQuote2!)}`, wahl),
  zeile("Teams über der Sperre 110 % Liga 1 / Liga 2", (k) => `${pct(k.dUeber110_1!)} / ${pct(k.dUeber110_2!)}`, wahl),
  zeile("Teams unter 12 Spielern Liga 1 / Liga 2", (k) => `${pct(k.dUnter12_1!)} / ${pct(k.dUnter12_2!)}`, wahl),
  zeile("Kasse nach dem Draft Liga 1 / Liga 2", (k) => `${f(k.dKasse1!, 0)} / ${f(k.dKasse2!, 0)}`, wahl),
  zeile("Feste Einnahmen Liga 1 / Liga 2", (k) => `${f(k.dFeste1!, 0)} / ${f(k.dFeste2!, 0)}`, wahl),
  ...jeSaison("Kader am Saisonende", (L) => `Liga ${L}`, (k, L, s) => f(k[`kader${L}_s${s}`]!, 1), wahl),
  ...jeSaison("Stars (MW ab 40) je Team am Saisonende", (L) => `Liga ${L}`, (k, L, s) => f(k[`stars${L}_s${s}`]!, 2), wahl),
  ...jeSaison("Gehalt in % der festen Einnahmen am Saisonende", (L) => `Liga ${L}`, (k, L, s) => pct(k[`quote${L}_s${s}`]!), wahl),
  ...jeSaison("Teams über 110 % / über 150 % der festen Einnahmen", (L) => `Liga ${L}`, (k, L, s) => `${pct(k[`ueber110_${L}_s${s}`]!)} / ${pct(k[`ueber150_${L}_s${s}`]!)}`, wahl),
  ...jeSaison("Kasse je Team am Saisonende", (L) => `Liga ${L}`, (k, L, s) => f(k[`kasse${L}_s${s}`]!, 0), wahl),
  ...jeSaison("Polster-Bonus (zusätzliches Gehalt in % der festen Einnahmen)", (L) => `Liga ${L}`, (k, L, s) => pct(k[`bonus${L}_s${s}`]!), wahl),
  ...jeSaison("Notkredite (Anteil der Teams) / Pleiten (Investor-Rettung, Anteil der Teams)", (L) => `Liga ${L}`, (k, L, s) => `${pct(k[`notkredite${L}_s${s}`]!)} / ${pct(k[`pleiten${L}_s${s}`]!)}`, wahl),
  ...jeSaison("Teams unter 12 Spielern am Saisonende", (L) => `Liga ${L}`, (k, L, s) => pct(k[`unter12_${L}_s${s}`]!), wahl),
  ...jeSaison("Ergebnis je Saison (Einnahmen minus Gehalt) in % der festen Einnahmen", (L) => `Liga ${L}`, (k, L, s) => pct(k[`ergebnis${L}_s${s}`]!), wahl),
  "",
  "### Auf- und Absteiger",
  "",
  ...kopf(),
  zeile("Aufsteiger: halten die Klasse im 1. Jahr", (k) => pct(k.aufHalt!), wahl),
  zeile("Absteiger: nach 2 Jahren wieder oben", (k) => pct(k.abZurueck!), wahl),
];

const md = [
  `# Heutige Geldregeln im Rechenmodell (${SAISONS} Saisons, ${seeds} Saatstämme je Variante, nur Löhne wie heute)`,
  "",
  ...erg.map((e) => `- \`${e.v.id}\`: ${e.v.titel}`),
  ...abschnitt("Unsere zwei Ligen", (e) => e.oly),
  ...abschnitt("Auslandsligen zusammen (160 Klubs, vier Gebiete)", (e) => e.aus),
  "",
  "## Stärke Ausland zu uns (Ø Beste 6 der Liga 1 des Gebiets ÷ Ø Beste 6 der oberen Hälfte unserer Liga 1; Ziel 1,29 / 1,14 / 0,92 / 0,69)",
  "",
  ...kopf(),
  ...["AUR", "SOL", "BRU", "VES"].flatMap((k) => [1, 2, 3, 4, 5].filter((s) => s <= SAISONS).map((s) => `| ${k} Saison ${s} | ${erg.map((e) => f(e.st[k]![s]!, 2)).join(" | ")} |`)),
  "",
  "## Je Gebiet: Kader / Stars / Gehalt in % der festen Einnahmen am Ende der letzten Saison (Liga 1)",
  "",
  ...kopf(),
  ...["AUR", "SOL", "BRU", "VES"].map((k) => `| ${k} | ${erg.map((e) => `${f(e.kont[k]![`kader1_s${SAISONS}`]!, 1)} / ${f(e.kont[k]![`stars1_s${SAISONS}`]!, 2)} / ${pct(e.kont[k]![`quote1_s${SAISONS}`]!)}`).join(" | ")} |`),
  "",
  "## Lohnhöhe (Regler) am Saisonende",
  "",
  ...kopf(),
  ...Array.from({ length: SAISONS }, (_, i) => zeile(`Saison ${i + 1}`, (k) => f(k[`lohnIndex_s${i + 1}`]!, 2), (e) => e.oly)),
];
// Tabelle je Liga (10 Ligen) für alle Varianten: Kader / Stars / Gehalt % / Kasse / Notkredit, Saison 3 und 5
const LIGEN10: Array<[string, string, 1 | 2]> = [["OLY", "Olympiade", 1], ["OLY", "Olympiade", 2], ["AUR", "Aurelien", 1], ["AUR", "Aurelien", 2], ["SOL", "Solmara", 1], ["SOL", "Solmara", 2], ["BRU", "Brumeval", 1], ["BRU", "Brumeval", 2], ["VES", "Vesperia", 1], ["VES", "Vesperia", 2]];
const ligenMd: string[] = ["# Je Liga (10 Ligen), Saison 3 und 5: Kader / Stars je Team / Gehalt % der festen Einnahmen / Kasse / Notkredit-Anteil / Teams unter 12", ""];
for (const e of erg) {
  ligenMd.push(`## ${e.v.id}: ${e.v.titel}`, "", "| Liga | Saison 3 | Saison 5 |", "| --- | --- | --- |");
  for (const [k, name, L] of LIGEN10) {
    const w = k === "OLY" ? e.oly : e.kont[k]!;
    const z = (s: number) => `${f(w[`kader${L}_s${s}`]!, 1)} / ${f(w[`stars${L}_s${s}`]!, 1)} / ${pct(w[`quote${L}_s${s}`]!)} / ${f(w[`kasse${L}_s${s}`]!, 0)} / ${pct(w[`notkredite${L}_s${s}`]!)} / ${pct(w[`unter12_${L}_s${s}`]!)}`;
    ligenMd.push(`| ${name} ${L} | ${z(3)} | ${z(5)} |`);
  }
  ligenMd.push("");
}
fs.mkdirSync(ausgabe, { recursive: true });
fs.writeFileSync(path.join(ausgabe, "ligen.md"), ligenMd.join("\n") + "\n");
fs.writeFileSync(path.join(ausgabe, "tabellen.md"), md.join("\n") + "\n");
fs.writeFileSync(path.join(ausgabe, "kennzahlen.json"), JSON.stringify(json, null, 1));
console.log(md.join("\n"));
