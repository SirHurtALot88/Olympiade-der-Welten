/**
 * WIRTSCHAFTS-BENCHMARK (Chris, 20.12.): die ganze Welt (40 unsere Teams + 160 Auslandsklubs) über viele Saisons, ohne Arena, ohne API.
 *
 *   npx tsx scripts/wirtschafts-benchmark/lauf.ts [--saisons 30] [--seeds 1] [--preis abloese|konzept] [--handgeld heute|staffel]
 *       [--apron oly|alle|aus] [--apron-linien 1.05,1.2] [--apron-faktor welt|eins] [--pool-erloes 0.36] [--pool-abloese 1] [--schatten-bremse alt|neu] [--pool-abfindung 0.5] [--vertragsende-erloes vk] [--ohne-alter] [--ohne-einsatz] [--ohne-wiedergeburt] [--start abbild|liste] [--entwicklung neu6|neu7] [--wb-start 0.55,0.17] [--wb-pot-zug 0.1] [--wb-pot-streu 15] [--ohne-sponsor-konzept] [--geld-rest alt] [--lohn-wachstum alt] [--entw 2,23,0.8] [--start-kader 14] [--kader-plus 0.5] [--lohnindex 0.6] [--pool-band 150,300] [--welt-alt] [--weltfaktor aus|spiel|boerse|0.8,0.85,0.9] [--markt runter,hoch] [--fans-elast 1] [--ausblick 1] [--gehalts-markt alt|markt] [--vertragslose-angebot alt|neu] [--gut-mw 40] [--angriff ab,anteil,schwelle,sonst] [--out ordner] [--stumm]
 *
 * Schreibt `bericht.md`, `kennzahlen.json` und `ligen-saisons.csv` nach `--out` (Standard `outputs/wirtschafts-benchmark`, nicht im Repo).
 * 30 Saisons mit einer Saat dauern etwa eine halbe Minute. Regel zum Aktuellhalten: `docs/regeln/wirtschafts-benchmark.md`.
 */
import fs from "node:fs";
import path from "node:path";

import { GEHALTS_MARKT } from "@/lib/contracts/gehalts-markt";
import { ECHT_ODER_SCHALTER, fuehreBenchmarkAus, ladeSpielerliste, STANDARD, type Ergebnis, type LigaZeile, type Parameter, type WeltZeile } from "./modell";

function arg(name: string): string | null {
  const i = process.argv.indexOf(name);
  return i >= 0 ? (process.argv[i + 1] ?? null) : null;
}
const hat = (name: string) => process.argv.includes(name);

if (process.env["GM_UEBER"]) Object.assign(GEHALTS_MARKT, JSON.parse(process.env["GM_UEBER"]));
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
  apronLinien: arg("--apron-linien") ? (arg("--apron-linien")!.split(",").map(Number) as [number, number]) : STANDARD.apronLinien,
  apronFaktor: (arg("--apron-faktor") ?? STANDARD.apronFaktor) as Parameter["apronFaktor"],
  poolErloes: Number(arg("--pool-erloes") ?? STANDARD.poolErloes),
  poolAbloese: Number(arg("--pool-abloese") ?? STANDARD.poolAbloese),
  schattenBremse: (arg("--schatten-bremse") === "alt" ? "alt" : STANDARD.schattenBremse) as "alt" | "neu",
  poolAbfindung: Number(arg("--pool-abfindung") ?? STANDARD.poolAbfindung),
  vertragsendeErloes: (arg("--vertragsende-erloes") ?? STANDARD.vertragsendeErloes) as Parameter["vertragsendeErloes"],
  gehaltsMarkt: (arg("--gehalts-markt") ?? STANDARD.gehaltsMarkt) as Parameter["gehaltsMarkt"],
  vertragsloseAngebot: (arg("--vertragslose-angebot") ?? STANDARD.vertragsloseAngebot) as Parameter["vertragsloseAngebot"],
  gutMw: Number(arg("--gut-mw") ?? STANDARD.gutMw),
  alter: !hat("--ohne-alter"),
  einsatz: !hat("--ohne-einsatz"),
  wiedergeburt: !hat("--ohne-wiedergeburt"),
  start: (arg("--start") ?? STANDARD.start) as Parameter["start"],
  entwicklung: (arg("--entwicklung") ?? STANDARD.entwicklung) as Parameter["entwicklung"],
  wbStart: arg("--wb-start") ? (arg("--wb-start")!.split(",").map(Number) as [number, number]) : STANDARD.wbStart,
  thermostatMax: arg("--thermostat-max") ? Number(arg("--thermostat-max")) : STANDARD.thermostatMax,
  wbPotZug: Number(arg("--wb-pot-zug") ?? STANDARD.wbPotZug),
  wbPotStreu: Number(arg("--wb-pot-streu") ?? STANDARD.wbPotStreu),
  sponsor: hat("--ohne-sponsor-konzept") ? null : STANDARD.sponsor,
  geldRest: arg("--geld-rest") ? arg("--geld-rest") !== "alt" : STANDARD.geldRest,
  zinsen: arg("--zinsen") ? arg("--zinsen") !== "alt" : STANDARD.zinsen,
  lohnWachstum: arg("--lohn-wachstum") ? arg("--lohn-wachstum") !== "alt" : STANDARD.lohnWachstum,
  weltfaktor: arg("--weltfaktor") ?? (hat("--welt-alt") ? "spiel" : STANDARD.weltfaktor),
  markt: hat("--welt-alt") ? { runter: 0, hoch: 0 } : arg("--markt") ? (([r, h]) => ({ runter: r!, hoch: h ?? r! }))(arg("--markt")!.split(",").map(Number)) : STANDARD.markt,
  fansElast: Number(arg("--fans-elast") ?? (hat("--welt-alt") ? 0.7 : STANDARD.fansElast)),
  fansTeil: hat("--welt-alt") || arg("--fans-elast") ? null : STANDARD.fansTeil,
  ausblick: Number(arg("--ausblick") ?? STANDARD.ausblick),
  kaderVerschiebung: Number(arg("--kader-plus") ?? STANDARD.kaderVerschiebung),
  startKader: arg("--start-kader") ? Number(arg("--start-kader")) : STANDARD.startKader,
  lohnIndexStart: arg("--lohnindex") ? Number(arg("--lohnindex")) : STANDARD.lohnIndexStart,
  poolBand: arg("--pool-band") ? (arg("--pool-band")!.split(",").map(Number) as [number, number]) : STANDARD.poolBand,
  entw: arg("--entw") ? (([plaetze, maxAlter, lust]) => ({ plaetze: plaetze!, maxAlter: maxAlter ?? 23, lust: lust ?? 0.8, minLuecke: 8, budgetAnteil: 1, apron: "zaehlt" as const, einsatz: "bank" as const }))(arg("--entw")!.split(",").map(Number)) : STANDARD.entw,
  angriff: arg("--angriff") ? (([ab, anteil, schwelle, sonst]) => ({ ab: ab!, anteil: anteil!, schwelle: schwelle!, sonst: sonst ?? 0 }))(arg("--angriff")!.split(",").map(Number)) : STANDARD.angriff,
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

function pearson(a: number[], b: number[]): number {
  const n = a.length;
  const ma = a.reduce((x, y) => x + y, 0) / n;
  const mb = b.reduce((x, y) => x + y, 0) / n;
  let sab = 0, saa = 0, sbb = 0;
  for (let i = 0; i < n; i++) {
    sab += (a[i]! - ma) * (b[i]! - mb);
    saa += (a[i]! - ma) ** 2;
    sbb += (b[i]! - mb) ** 2;
  }
  return saa > 0 && sbb > 0 ? sab / Math.sqrt(saa * sbb) : 0;
}
/** Korrelation und Steigung Faktor ↔ Einnahmen/Weltkasse über alle Saisons und Saaten (ab Saison 4, nach dem Einschwingen). */
function faktorFolge(ls: Ergebnis[]) {
  const fx: number[] = [], ein: number[] = [], dl: number[] = [];
  let schlecht = 0, schlechtMinus = 0, gute = 0, guteBerg = 0;
  for (const e of ls) for (let i = 3; i < e.zeilen.length; i++) {
    const z = e.zeilen[i]!;
    // Einnahmen relativ zum Mittel der Nachbarsaisons (nimmt den Trend heraus)
    fx.push(z.weltFaktor); ein.push(z.buchung.einn / z.buchung.einnBasis - 1); dl.push(z.buchung.kasseDelta);
    if (z.weltFaktor < 0.9) { schlecht++; if (z.buchung.kasseDelta < 0) schlechtMinus++; }
    if (z.weltFaktor > 1.1) { gute++; if (z.buchung.kasseDelta > 0) guteBerg++; }
  }
  const steig = (x: number[], y: number[]) => { const mx = x.reduce((a, b) => a + b, 0) / x.length, my = y.reduce((a, b) => a + b, 0) / y.length; let sxy = 0, sxx = 0; for (let i = 0; i < x.length; i++) { sxy += (x[i]! - mx) * (y[i]! - my); sxx += (x[i]! - mx) ** 2; } return sxx > 0 ? sxy / sxx : 0; };
  return { rEinn: pearson(fx, ein), rDelta: pearson(fx, dl), steigEinn: steig(fx, ein) * 1, steigDelta: steig(fx, dl) * 0.1, schlecht, schlechtMinus, gute, guteBerg };
}

const LIGEN = ["OLY-1", "OLY-2", "AUR-1", "AUR-2", "SOL-1", "SOL-2", "BRU-1", "BRU-2", "VES-1", "VES-2"];
const zeigeSaisons = [...new Set([1, 2, 3, 5, 10, 15, 20, 25, saisons].filter((s) => s >= 1 && s <= saisons))];

const md: string[] = [];
md.push(`# Wirtschafts-Benchmark, Lauf`);
md.push(``);
md.push(`${saisons} Saisons, Saaten ${seed0} bis ${seed0 + seeds - 1} (Mittel), Gehaltsmarkt \`${extra.gehaltsMarkt}\`, Vertragslose bieten sich an \`${extra.vertragsloseAngebot}\`, Preis \`${extra.preis}\`, Handgeld \`${extra.handgeld}\`, Apron \`${extra.apron}\`, Alter ${extra.alter ? "an" : "aus"}, Wiedergeburt ${extra.wiedergeburt ? "an" : "aus"}, Entwicklung \`${extra.entwicklung}\`, Start \`${extra.start}\`. Rechenzeit ${laeufe.map((e) => e.sekunden.toFixed(1)).join(" + ")} s.`);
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
md.push(`## Weltfaktor und Weltkasse je Saison (Mittel der Saaten)`);
md.push(``);
md.push(`Der Weltfaktor (Salary-Faktor) wirkt nur auf Sponsor, Fans und Marketing. Spalte „Einn. gegen Vorjahr“ und „Δ Kasse“ sind die Zahlen, die dem Faktor folgen sollen.`);
md.push(``);
md.push(`| S | Weltfaktor | Einnahmen Σ | Einn. gegen Vorjahr % | Gehälter Σ | Handgeld+Abfindung | Ausbau | Δ Weltkasse | Weltkasse Σ | Notkredite | im Minus | Alter Ø |`);
md.push(`|${" ---:|".repeat(12)}`);
for (let s = 1; s <= saisons; s++) {
  const e = mittel((z) => z.buchung.einn, s);
  const e0 = s > 1 ? mittel((z) => z.buchung.einn, s - 1) : null;
  md.push(`| ${s} | ${f(mittel((z) => z.weltFaktor, s), 2)} | ${f(e, 0)} | ${e != null && e0 ? p(e / e0 - 1) : "-"} | ${f(mittel((z) => z.buchung.lohn, s), 0)} | ${f(mittel((z) => z.buchung.hand + z.buchung.abf, s), 0)} | ${f(mittel((z) => z.buchung.ausbau, s), 0)} | ${f(mittel((z) => z.buchung.kasseDelta, s), 0)} | ${f(mittel((z) => z.kasseSumme, s), 0)} | ${f(mittel((z) => z.notkredite, s))} | ${f(mittel((z) => z.imMinus, s))} | ${f(mittel((z) => z.alterMittel, s))} |`);
}
{
  const k = faktorFolge(laeufe);
  md.push(``);
  md.push(`**Folgt die Welt dem Faktor?** Korrelation Faktor ↔ Einnahmen (gegen Einnahmen bei Faktor 1) ${f(k.rEinn, 2)}, Faktor ↔ Änderung der Weltkasse ${f(k.rDelta, 2)}; Steigung: Einnahmen ändern sich um ${f(k.steigEinn, 2)} % je 1 % Faktor (Ziel nach Chris: 1,0), Weltkasse-Änderung um ${f(k.steigDelta, 1)} Geld je 0,1 Faktor. Saisons mit Faktor unter 0,9: Weltkasse sinkt in ${k.schlechtMinus} von ${k.schlecht}; mit Faktor über 1,1: steigt in ${k.guteBerg} von ${k.gute}.`);
}
md.push(``);
md.push(`## Vermögen der Welt je Saison (Kasse − Schulden + Marktwerte der Kader + Anlagen; Mittel der Saaten)`);
md.push(``);
md.push(`Weltfaktor = Stellschraube für das Vermögen (Stempel weltBoerse): „Änderung im Jahr“ ist das Vermögen ohne den Marktsprung zur nächsten Saison gegen das Vermögen der Vorsaison. Ziel: etwa Faktor − 1 (0,9 → −10 %, 1,24 → +24 %). Werkzeug für die Zielprüfung: \`vermoegen.ts\`.`);
md.push(``);
md.push(`| S | Weltfaktor | Marktindex (ab nächster Saison) | Vermögen Σ | davon Kasse | davon Kader-MW | davon Anlagen | Änderung im Jahr % | davon unsere 40 Teams Σ |`);
md.push(`|${" ---:|".repeat(9)}`);
for (const s of zeigeSaisons) {
  md.push(`| ${s} | ${f(mittel((z) => z.weltFaktor, s), 2)} | ${f(mittel((z) => z.marktIndex, s), 2)} | ${f(mittel((z) => z.vermoegen.gesamt, s), 0)} | ${f(mittel((z) => z.vermoegen.kasse, s), 0)} | ${f(mittel((z) => z.vermoegen.kaderMw, s), 0)} | ${f(mittel((z) => z.vermoegen.anlagen, s), 0)} | ${p(mittel((z) => z.vermoegenAenderung, s))} | ${f(mittel((z) => z.vermoegen.oly, s), 0)} |`);
}
md.push(``);
md.push(`Vermögen je Team und Liga (Mittel der Saaten, Saison ${saisons}):`);
md.push(``);
md.push(`| Liga | Kasse | Kader-MW | Anlagen | Vermögen |`);
md.push(`|${" ---:|".repeat(5)}`);
for (const L of ["OLY-1", "OLY-2", "AUR-1", "AUR-2", "SOL-1", "SOL-2", "BRU-1", "BRU-2", "VES-1", "VES-2"]) {
  md.push(`| ${L} | ${f(mittel((z) => z.ligen[L]!.vermoegen.kasse, saisons), 1)} | ${f(mittel((z) => z.ligen[L]!.vermoegen.kaderMw, saisons), 1)} | ${f(mittel((z) => z.ligen[L]!.vermoegen.anlagen, saisons), 1)} | ${f(mittel((z) => z.ligen[L]!.vermoegen.gesamt, saisons), 1)} |`);
}
md.push(``);
md.push(`## Gehaltsmarkt: gute Vertragslose (Marktwert ab ${extra.gutMw}), Vertragsende, Gehaltsquote`);
md.push(``);
md.push(`Arm / reich = untere / obere Hälfte-Drittel der Einnahmen der ganzen Welt (jede Saison neu). „Kosten“ = Handgeld + Jahresgehalt × Laufzeit des neuen Vertrags, in Marktwerten gemessen. „Frei-Anteil“ = Anteil der Spieler mit Marktwert ab 30, die das Vertragsende erreichen und ablösefrei gehen (Verlängerte und im letzten Jahr Verkaufte stehen daneben).`);
md.push(``);
md.push(`| S | Gute Freie geholt arm / mitte / reich | Anteil arm % | Kosten arm ÷ MW | Kosten reich ÷ MW | Handgeld ÷ Jahresgehalt (gut) | Gute frei am Saisonende | davon über 1,5 Saisons | Faktor-Mittel der guten Freien | Vertragsende MW≥30: verlängert / frei / im letzten Jahr verkauft | Frei-Anteil % | Unzufrieden | Gehaltsquote OLY-1 / AUR-1 | Gehalt-Infl. ges. % |`);
md.push(`|${" ---:|".repeat(14)}`);
for (const s of zeigeSaisons) {
  const n = (k: "arm" | "mitte" | "reich") => mittel((z) => z.markt.gutFrei[k].n, s);
  const kosten = (k: "arm" | "mitte" | "reich") => mittel((z) => (z.markt.gutFrei[k].n ? (z.markt.gutFrei[k].handgeld + z.markt.gutFrei[k].gehalt * (z.markt.gutFrei[k].laufzeit / z.markt.gutFrei[k].n)) / z.markt.gutFrei[k].mw : null), s);
  const alleN = (z: WeltZeile) => z.markt.gutFrei.arm.n + z.markt.gutFrei.mitte.n + z.markt.gutFrei.reich.n;
  const hand = mittel((z) => { const h = z.markt.gutFrei.arm.handgeld + z.markt.gutFrei.mitte.handgeld + z.markt.gutFrei.reich.handgeld; const g = z.markt.gutFrei.arm.gehalt + z.markt.gutFrei.mitte.gehalt + z.markt.gutFrei.reich.gehalt; return g > 0 ? h / g : null; }, s);
  const ve = (z: WeltZeile) => z.markt.endeGut.verlaengert + z.markt.endeGut.frei + z.markt.endeGut.verkauftLetztesJahr;
  md.push(`| ${s} | ${f(n("arm"), 1)} / ${f(n("mitte"), 1)} / ${f(n("reich"), 1)} | ${p(mittel((z) => (alleN(z) ? z.markt.gutFrei.arm.n / alleN(z) : null), s), 0)} | ${f(kosten("arm"), 2)} | ${f(kosten("reich"), 2)} | ${f(hand, 2)} | ${f(mittel((z) => z.markt.gutFreiBestand.alle, s), 0)} | ${f(mittel((z) => z.markt.gutFreiBestand.lang, s), 0)} | ${f(mittel((z) => z.markt.gutFreiBestand.standMittel, s), 2)} | ${f(mittel((z) => z.markt.endeGut.verlaengert, s), 0)} / ${f(mittel((z) => z.markt.endeGut.frei, s), 0)} / ${f(mittel((z) => z.markt.endeGut.verkauftLetztesJahr, s), 0)} | ${p(mittel((z) => (ve(z) ? z.markt.endeGut.frei / ve(z) : null), s), 0)} | ${f(mittel((z) => z.markt.unzufrieden, s), 0)} | ${f(mittelL("OLY-1", (z) => z.gehaltsquote, s), 2)} / ${f(mittelL("AUR-1", (z) => z.gehaltsquote, s), 2)} | ${p(mittel((z) => z.gehaltInflationGesamt, s))} |`);
}
md.push(``);
md.push(`## Vertragslose bieten sich selbst an (Stempel vertragsloseAngebot: ${extra.vertragsloseAngebot})`);
md.push(``);
md.push(`„Anbieter“ = Vertragslose, die sich in einem Fenster der Saison selbst anbieten (Summe über beide Fenster, derselbe Spieler kann zweimal zählen). „Aus Selbstangebot geholt“ = von einem Klub unter Vertrag genommen, während er sich anbot. „Einigung gescheitert“ = Anteil der Verhandlungen mit dem Höchstbietenden, die scheitern (dann ist der Nächste dran). „Frei am Saisonende“ = alle Vertragslosen der Welt; „länger als 1,5 Saisons“ = mindestens drei Fenster ohne Vertrag.`);
md.push(``);
md.push(`| S | Anbieter | Aus Selbstangebot geholt | Einigungsversuche | Einigung gescheitert % | Frei am Saisonende | davon länger als 1,5 Saisons |`);
md.push(`|${" ---:|".repeat(7)}`);
for (const s of zeigeSaisons) {
  const v = mittel((z) => z.markt.selbst.einigungVersuche, s);
  const g = mittel((z) => z.markt.selbst.einigungGescheitert, s);
  md.push(`| ${s} | ${f(mittel((z) => z.markt.selbst.anbieter, s), 0)} | ${f(mittel((z) => z.markt.selbst.verpflichtetAusSelbst, s), 0)} | ${f(v, 0)} | ${v ? p(g != null ? g / v : null, 0) : "–"} | ${f(mittel((z) => z.markt.selbst.freiAlle, s), 0)} | ${f(mittel((z) => z.markt.selbst.freiLang, s), 0)} |`);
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
