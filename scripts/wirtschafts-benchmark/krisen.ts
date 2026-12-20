/**
 * KRISEN-AUSWERTUNG des Wirtschafts-Benchmarks (Chris, 20.12.): Nehmen Klubs Kredite? Folgt die Welt dem Weltfaktor? Was passiert in schlechten Jahren?
 *
 *   npx tsx scripts/wirtschafts-benchmark/krisen.ts [--seeds 3] [--saisons 30] [--out ordner]
 *
 * Rechnet mehrere Läufe (Basis, Faktor wie im Spiel, Börsen-Faktor, Krisen-Folgen, Vorschläge) und schreibt `krisen.md` nach `--out`
 * (Standard `outputs/wirtschafts-benchmark/krisen`). Nur Messung am Modell, keine Spielregel wird geändert.
 */
import fs from "node:fs";
import path from "node:path";

import { fuehreBenchmarkAus, ladeSpielerliste, STANDARD, type Ergebnis, type Parameter } from "./modell";

const arg = (n: string) => {
  const i = process.argv.indexOf(n);
  return i >= 0 ? (process.argv[i + 1] ?? null) : null;
};
const seeds = Number(arg("--seeds") ?? 3);
const saisons = Number(arg("--saisons") ?? 30);
const ausgabe = path.resolve(arg("--out") ?? "outputs/wirtschafts-benchmark/krisen");
const roh = ladeSpielerliste();

/** Stand vor dem Stempel weltBoerse (Würfel, Marktwerte folgen dem Faktor nicht, Fans/Marketing 0,7): damit bleibt der Bericht vom 20.12. nachrechenbar. */
const ALT: Partial<Parameter> = { weltfaktor: "spiel", markt: { runter: 0, hoch: 0 }, fansElast: 0.7, fansTeil: null };
const lauf = (extra: Partial<Parameter>): Ergebnis[] => {
  const l: Ergebnis[] = [];
  for (let i = 0; i < seeds; i++) l.push(fuehreBenchmarkAus({ saisons, klubDaten: true, ...ALT, ...extra, seed: 1 + i }, roh));
  return l;
};
const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const sd = (a: number[]) => {
  const m = mean(a);
  return Math.sqrt(mean(a.map((x) => (x - m) ** 2)));
};
const f = (x: number | null | undefined, d = 1) => (x == null || !Number.isFinite(x) ? "-" : x.toFixed(d));
const pc = (x: number, d = 0) => `${(100 * x).toFixed(d)} %`;
const alleZeilen = (ls: Ergebnis[], von = 1, bis = 999) => ls.flatMap((e) => e.zeilen.filter((z) => z.saison >= von && z.saison <= bis));
const LIGEN = ["OLY-1", "OLY-2", "AUR-1", "AUR-2", "SOL-1", "SOL-2", "BRU-1", "BRU-2", "VES-1", "VES-2"];

const md: string[] = [];
const h = (t: string) => md.push("", t, "");
const tab = (kopf: string[], zeilen: string[][]) => {
  md.push(`| ${kopf.join(" | ")} |`, `|${kopf.map(() => " ---: |").join("")}`);
  for (const z of zeilen) md.push(`| ${z.join(" | ")} |`);
};

// ── 1. Basis: Faktor wie im Spiel ───────────────────────────────────────────────────────────────────────────────────────────────────
const spiel = lauf({ weltfaktor: "spiel" });
const aus = lauf({ weltfaktor: "aus" });
md.push(`# Krisen und Kredite im Wirtschafts-Benchmark (Lauf ${new Date().toISOString().slice(0, 10)})`);
md.push("", `${saisons} Saisons, ${seeds} Saaten, 200 Klubs. Faktor „spiel“ = je Saison gleichverteilt 0,82 bis 1,24 wie im Spiel (\`season-economy-factors.ts\`), Ausblick voll. Nur Modell, kein Messlauf am echten Spiel.`);

h("## 1. Nehmen Klubs Kredite?");
{
  // Reichtum je Klub = Mittel der Kasse über die Saisons 5 bis 30 (Klassen: reichstes Viertel, mittlere Hälfte, ärmstes Viertel je Liga)
  const kopf = ["Liga", "Klubs mit ≥1 Kredit im Lauf", "Kredite je Klub (30 Saisons)", "Ø Klubs mit offenem Kredit", "reichstes Viertel: Klubs mit Kredit", "ärmstes Viertel: Klubs mit Kredit", "Kasse ÷ Einnahmen", "Horter (Kasse > 1,5 × Einn.)"];
  const zeilen: string[][] = [];
  for (const L of [...LIGEN, "alle"]) {
    const mit: number[] = [], kr: number[] = [], reich: number[] = [], arm: number[] = [], offen: number[] = [], kze: number[] = [], hort: number[] = [];
    for (const e of spiel) {
      const letzte = e.zeilen[e.zeilen.length - 1]!.klubs!.filter((k) => L === "alle" || k.liga === L);
      const mk = new Map<number, number>();
      for (const z of e.zeilen.filter((z) => z.saison >= 5)) for (const k of z.klubs!) if (L === "alle" || k.liga === L) mk.set(k.i, (mk.get(k.i) ?? 0) + k.kasse / e.zeilen.filter((q) => q.saison >= 5).length);
      const sortiert = letzte.map((k) => k.i).sort((a, b) => (mk.get(b) ?? 0) - (mk.get(a) ?? 0));
      const q = Math.max(1, Math.floor(sortiert.length / 4));
      const kk = new Map(letzte.map((k) => [k.i, k.kSais]));
      mit.push(letzte.filter((k) => k.kSais > 0).length / letzte.length);
      kr.push(mean(letzte.map((k) => k.kSais)));
      reich.push(sortiert.slice(0, q).filter((i) => (kk.get(i) ?? 0) > 0).length / q);
      arm.push(sortiert.slice(-q).filter((i) => (kk.get(i) ?? 0) > 0).length / q);
      const zs = e.zeilen.filter((z) => z.saison >= 5);
      offen.push(mean(zs.map((z) => (L === "alle" ? z.klubsMitKredit : z.ligen[L]!.klubsMitKredit))));
      kze.push(mean(zs.map((z) => (L === "alle" ? mean(LIGEN.map((l) => z.ligen[l]!.kasseZuEinnahmen)) : z.ligen[L]!.kasseZuEinnahmen))));
      hort.push(mean(zs.map((z) => z.klubs!.filter((k) => (L === "alle" || k.liga === L) && k.kasse > 1.5 * k.einn).length / z.klubs!.filter((k) => L === "alle" || k.liga === L).length)));
    }
    zeilen.push([L, pc(mean(mit)), f(mean(kr), 2), f(mean(offen), 1), pc(mean(reich)), pc(mean(arm)), f(mean(kze), 2), pc(mean(hort))]);
  }
  tab(kopf, zeilen);
  const z = alleZeilen(spiel, 5);
  md.push("", `Notkredite je Saison (alle 200 Klubs): Mittel ${f(mean(z.map((q) => q.notkredite)))}, Streuung ${f(sd(z.map((q) => q.notkredite)))}, höchstens ${f(Math.max(...z.map((q) => q.notkredite)), 0)}. Klubs im Minus am Saisonende Ø ${f(mean(z.map((q) => q.imMinus)))}, Sanierung Ø ${f(mean(z.map((q) => q.sanierung)))}, Investor-Rettungen Ø ${f(mean(z.map((q) => q.pleiten)), 2)} je Saison.`);
  const za = alleZeilen(aus, 5);
  md.push("", `Zum Vergleich ohne Weltfaktor (immer 1): Notkredite Ø ${f(mean(za.map((q) => q.notkredite)))}, im Minus Ø ${f(mean(za.map((q) => q.imMinus)))}.`);
}

// ── 2. Folgt die Welt dem Faktor? ───────────────────────────────────────────────────────────────────────────────────────────────────
h("## 2. Folgt die Welt dem Weltfaktor? (Saisons 5 bis 30, alle Saaten)");
{
  const z = alleZeilen(spiel, 5);
  const eimer: Array<[string, (x: number) => boolean]> = [
    ["unter 0,90", (x) => x < 0.9],
    ["0,90 bis 1,00", (x) => x >= 0.9 && x < 1.0],
    ["1,00 bis 1,10", (x) => x >= 1.0 && x < 1.1],
    ["über 1,10", (x) => x >= 1.1],
  ];
  const zeilen = eimer.map(([n, fn]) => {
    const g = z.filter((q) => fn(q.weltFaktor));
    return [
      n, String(g.length), f(mean(g.map((q) => q.weltFaktor)), 2),
      f(mean(g.map((q) => q.buchung.einn / q.buchung.einnBasis)), 2),
      f(mean(g.map((q) => q.buchung.kasseDelta)), 0),
      pc(mean(g.map((q) => q.buchung.kasseDelta / q.buchung.einn)), 1),
      pc(mean(g.map((q) => q.buchung.lohn / q.buchung.einn)), 0),
      f(mean(g.map((q) => q.buchung.ausbau)), 0),
      f(mean(g.map((q) => q.buchung.hand + q.buchung.abf)), 0),
      f(mean(g.map((q) => q.notkredite)), 1),
      f(mean(g.map((q) => q.imMinus)), 1),
      f(mean(g.map((q) => q.wechsel.gesamt)), 0),
    ];
  });
  tab(["Faktor", "Saisons", "Ø Faktor", "Einn. ÷ Einn. bei 1", "Δ Weltkasse", "Δ Kasse ÷ Einn.", "Gehälter ÷ Einn.", "Ausbau", "Handgeld+Abfindung", "Notkredite", "im Minus", "Wechsel"], zeilen);
  // Chris' Zielbild: Weltgeld folgt dem Faktor 1:1 (0,9 = −10 %). Gemessen wird die Änderung der Weltkasse in Prozent der Einnahmen bei Faktor 1.
  const x = z.map((q) => q.weltFaktor - 1);
  const y = z.map((q) => q.buchung.kasseDelta / q.buchung.einnBasis);
  const mx = mean(x), my = mean(y);
  const steig = x.reduce((s, v, i) => s + (v - mx) * (y[i]! - my), 0) / x.reduce((s, v) => s + (v - mx) ** 2, 0);
  md.push("", `Steigung: Die Weltkasse ändert sich je Saison um ${f(100 * steig, 0)} % der Einnahmen je 1,0 Faktor, also um ${f(10 * steig, 1)} % der Einnahmen je 0,1 Faktor (1,0 wäre: Einnahmenverlust voll bei den Klubs). Bei Faktor 1,00 ändert sich die Weltkasse um ${f(100 * (my - steig * mx), 1)} % der Einnahmen (Grundrauschen aus den übrigen Bausteinen).`);
  md.push("", `Jahre mit Faktor unter 0,90: Weltkasse sinkt in ${z.filter((q) => q.weltFaktor < 0.9 && q.buchung.kasseDelta < 0).length} von ${z.filter((q) => q.weltFaktor < 0.9).length}; Jahre über 1,10: steigt in ${z.filter((q) => q.weltFaktor > 1.1 && q.buchung.kasseDelta > 0).length} von ${z.filter((q) => q.weltFaktor > 1.1).length}.`);
  // Weltkasse über 30 Saisons (Inflation des Geldes): ohne Faktor gegen Faktor wie im Spiel
  const kk = (ls: Ergebnis[], s: number) => mean(ls.map((e) => e.zeilen[s - 1]!.kasseSumme));
  tab(["Weltkasse Σ", "Saison 1", "5", "10", "20", "30"], [
    ["Faktor immer 1", ...[1, 5, 10, 20, 30].map((s) => f(kk(aus, s), 0))],
    ["Faktor wie im Spiel", ...[1, 5, 10, 20, 30].map((s) => f(kk(spiel, s), 0))],
  ]);
  md.push("", `Einnahmen Σ: Saison 30 ohne Faktor ${f(mean(aus.map((e) => e.zeilen[29]!.buchung.einn)), 0)}, mit Faktor ${f(mean(spiel.map((e) => e.zeilen[29]!.buchung.einn)), 0)}. Mittlerer Faktor der Läufe ${f(mean(alleZeilen(spiel).map((q) => q.weltFaktor)), 3)} (Spiel: 1,03).`);
}

// ── 3. Krisen-Folgen ───────────────────────────────────────────────────────────────────────────────────────────────────────────────
h("## 3. Krisen-Folgen: erst 10 ruhige Saisons (Faktor 1), dann die Krise, danach wieder 1");
const krisen: Array<{ name: string; folge: number[]; ausblick?: number }> = [
  { name: "A: 0,80 / 0,85", folge: [0.8, 0.85] },
  { name: "B: 0,80 / 0,85 / 0,90", folge: [0.8, 0.85, 0.9] },
  { name: "C: vier Jahre 0,82", folge: [0.82, 0.82, 0.82, 0.82] },
  { name: "D: vier Jahre 0,82, Krise überrascht (Ausblick 0)", folge: [0.82, 0.82, 0.82, 0.82], ausblick: 0 },
  { name: "E: sechs Jahre 0,90", folge: [0.9, 0.9, 0.9, 0.9, 0.9, 0.9] },
];
const KRISE0 = 10;
const krisenLaeufe = new Map<string, Ergebnis[]>();
{
  const zeilen: string[][] = [];
  const gruppen: string[][] = [];
  for (const k of krisen) {
    const faktor = [...Array(KRISE0).fill(1), ...k.folge, ...Array(20).fill(1)].join(",");
    const ls = lauf({ weltfaktor: faktor, ausblick: k.ausblick ?? 1 });
    krisenLaeufe.set(k.name, ls);
    const n = k.folge.length;
    const vor = (fn: (e: Ergebnis) => number) => mean(ls.map(fn));
    const w = (s: number) => vor((e) => e.zeilen[s - 1]!.kasseSumme);
    const kasse0 = w(KRISE0);
    const tief = Math.min(...Array.from({ length: n + 6 }, (_, i) => w(KRISE0 + 1 + i)));
    const erholt = Array.from({ length: 20 }, (_, i) => i + 1).find((i) => w(KRISE0 + n + i) >= kasse0);
    const kr = (fn: (z: Ergebnis["zeilen"][number]) => number) => mean(ls.map((e) => mean(e.zeilen.slice(KRISE0, KRISE0 + n).map(fn))));
    const vorK = (fn: (z: Ergebnis["zeilen"][number]) => number) => mean(ls.map((e) => mean(e.zeilen.slice(KRISE0 - 4, KRISE0).map(fn))));
    zeilen.push([
      k.name, f(kasse0, 0), f(w(KRISE0 + n), 0), pc(w(KRISE0 + n) / kasse0 - 1, 0), pc(tief / kasse0 - 1, 0), erholt ? `${erholt}` : "über 20",
      `${f(vorK((z) => z.notkredite), 1)} → ${f(kr((z) => z.notkredite), 1)}`,
      `${f(vorK((z) => z.imMinus), 1)} → ${f(kr((z) => z.imMinus), 1)}`,
      `${f(vorK((z) => z.sanierung), 1)} → ${f(kr((z) => z.sanierung), 1)}`,
      f(mean(ls.map((e) => e.zeilen.slice(KRISE0, KRISE0 + n + 4).reduce((s, z) => s + z.pleiten, 0))), 1),
      `${pc(vorK((z) => z.buchung.lohn / z.buchung.einn))} → ${pc(kr((z) => z.buchung.lohn / z.buchung.einn))}`,
      `${f(vorK((z) => z.buchung.ausbau), 0)} → ${f(kr((z) => z.buchung.ausbau), 0)}`,
      `${f(vorK((z) => z.kaderMittel), 1)} → ${f(kr((z) => z.kaderMittel), 1)}`,
    ]);
    // Gruppen: reichstes Viertel (Kasse nach S10) und die teuersten 20 Kader nach Gehaltssumme in S10
    const gr = (ausw: (z: NonNullable<Ergebnis["zeilen"][number]["klubs"]>) => number[]) => {
      const zs: number[] = [];
      const ko: number[] = [];
      const nm: number[] = [];
      for (const e of ls) {
        const z0 = e.zeilen[KRISE0 - 1]!.klubs!;
        const ids = ausw(z0);
        const zE = e.zeilen[KRISE0 + n - 1]!.klubs!;
        const zT = e.zeilen.slice(KRISE0, KRISE0 + n + 6).map((z) => mean(ids.map((i) => z.klubs![i]!.kasse)));
        zs.push(mean(ids.map((i) => zE[i]!.kasse - z0[i]!.kasse)));
        ko.push(Math.min(...zT) - mean(ids.map((i) => z0[i]!.kasse)));
        nm.push(ids.filter((i) => zE[i]!.kasse < 0 || e.zeilen.slice(KRISE0, KRISE0 + n).some((z) => z.klubs![i]!.kSais > e.zeilen[KRISE0 - 1]!.klubs![i]!.kSais)).length / ids.length);
      }
      return [f(mean(zs), 1), f(mean(ko), 1), pc(mean(nm), 0)];
    };
    const reichste = (z0: NonNullable<Ergebnis["zeilen"][number]["klubs"]>) => [...z0].sort((a, b) => b.kasse - a.kasse).slice(0, 40).map((q) => q.i);
    const teuerste = (z0: NonNullable<Ergebnis["zeilen"][number]["klubs"]>) => [...z0].sort((a, b) => b.lohn - a.lohn).slice(0, 40).map((q) => q.i);
    const olyL1 = (z0: NonNullable<Ergebnis["zeilen"][number]["klubs"]>) => z0.filter((q) => q.liga === "OLY-1").map((q) => q.i);
    gruppen.push([k.name, "reichste 40", ...gr(reichste)], [k.name, "teuerste 40 (Gehälter)", ...gr(teuerste)], [k.name, "unsere Liga 1", ...gr(olyL1)]);
  }
  tab(["Krise", "Weltkasse vor", "Weltkasse nach der Krise", "Änderung", "Tiefpunkt", "Saisons bis erholt", "Notkredite (4 Jahre vorher → Krise)", "im Minus", "Sanierung", "Investor-Rettungen", "Gehälter ÷ Einn.", "Ausbau", "Kader Ø"], zeilen);
  md.push("", "**Wen trifft es?** Änderung der Kasse je Klub vom Ende der ruhigen Zeit bis zum Ende der Krise, der tiefste Stand danach, und der Anteil Klubs, die ins Minus gerieten oder einen Kredit nahmen:", "");
  tab(["Krise", "Gruppe", "Δ Kasse je Klub bis Krisenende", "tiefster Stand gegen vorher", "Klubs mit Kredit oder Minus"], gruppen);
}

// ── 4. Börsen-Faktor ───────────────────────────────────────────────────────────────────────────────────────────────────────────────
h("## 4. Weltfaktor wie ein Aktiendepot (Vorschlag „boerse“) gegen den heutigen Würfel");
const boerse = lauf({ weltfaktor: "boerse" });
{
  const zeile = (name: string, ls: Ergebnis[]) => {
    const z = alleZeilen(ls, 5);
    const fa = z.map((q) => q.weltFaktor);
    const dl = z.map((q) => q.buchung.kasseDelta);
    const folgen = ls.map((e) => {
      let best = 0, run = 0;
      for (const q of e.zeilen) { run = q.weltFaktor < 0.9 ? run + 1 : 0; best = Math.max(best, run); }
      return best;
    });
    const unter09 = mean(ls.map((e) => e.zeilen.filter((q) => q.weltFaktor < 0.9).length / e.zeilen.length));
    return [name, f(mean(fa), 3), f(sd(fa), 3), f(Math.min(...fa), 2), f(Math.max(...fa), 2), pc(unter09), f(mean(folgen), 1), f(mean(dl), 0), f(sd(dl), 0), f(mean(ls.map((e) => e.zeilen[29]!.kasseSumme)), 0), f(mean(z.map((q) => q.notkredite)), 1), f(mean(z.map((q) => q.imMinus)), 1)];
  };
  tab(["Faktor", "Mittel", "Streuung", "tiefster", "höchster", "Jahre unter 0,90", "längste Folge unter 0,90", "Δ Weltkasse Ø", "Δ Weltkasse Streuung", "Weltkasse S30", "Notkredite", "im Minus"], [zeile("immer 1", aus), zeile("wie im Spiel (Würfel)", spiel), zeile("Börse (Vorschlag)", boerse)]);
}

// ── 5. Angriff statt Horten ────────────────────────────────────────────────────────────────────────────────────────────────────────
h("## 5. Ehrgeizige und reiche Klubs setzen ihr Geld ein („Angriff“)");
const angriffe: Array<{ name: string; a: Parameter["angriff"] }> = [
  { name: "heute (kein Angriff)", a: null },
  { name: "Angriff leicht: 20 % des Überhangs, Wille ab 0,6, sonst 5 %", a: { ab: 0.6, anteil: 0.2, schwelle: 2.5, sonst: 0.05 } },
  { name: "Angriff stark: 40 % des Überhangs, Wille ab 0,5, sonst 10 %", a: { ab: 0.5, anteil: 0.4, schwelle: 2.0, sonst: 0.1 } },
];
const angriffLaeufe = angriffe.map((x) => ({ ...x, ls: lauf({ weltfaktor: "spiel", angriff: x.a }) }));
{
  const zeilen = angriffLaeufe.map(({ name, ls }) => {
    const z = alleZeilen(ls, 10);
    const kz = (fn: (k: NonNullable<Ergebnis["zeilen"][number]["klubs"]>[number]) => boolean) => mean(ls.map((e) => mean(e.zeilen.filter((q) => q.saison >= 10).map((q) => q.klubs!.filter(fn).length / q.klubs!.length))));
    const reich = (ls0: Ergebnis[]) => mean(ls0.map((e) => mean(e.zeilen.filter((q) => q.saison >= 10).map((q) => mean([...q.klubs!].sort((a, b) => b.kasse - a.kasse).slice(0, 20).map((k) => k.kasse))))));
    const top100 = mean(ls.map((e) => mean(e.zeilen.filter((q) => q.saison >= 10).map((q) => q.top100Gini))));
    return [
      name, f(mean(ls.map((e) => e.zeilen[29]!.kasseSumme)), 0), pc(kz((k) => k.kasse > 1.5 * k.einn), 1), f(reich(ls), 0), f(mean(z.map((q) => q.kasseGini)), 2),
      f(mean(z.map((q) => q.buchung.lohn / q.buchung.einn)) * 100, 0) + " %", f(mean(z.map((q) => q.buchung.ausbau)), 0), f(mean(z.map((q) => q.notkredite)), 1), f(mean(z.map((q) => q.imMinus)), 1),
      f(mean(z.map((q) => q.top100Klubs)), 0), f(top100, 2), f(mean(z.map((q) => q.mwMittel)), 1),
      f(mean(z.map((q) => q.ligen["OLY-1"]!.top6)), 0),
    ];
  });
  tab(["Variante", "Weltkasse S30", "Horter (Kasse > 1,5 × Einn.)", "Ø Kasse der 20 reichsten", "Kasse-Gini", "Gehälter ÷ Einn.", "Ausbau je Saison", "Notkredite", "im Minus", "Klubs mit Top-100-Spielern", "Top-100-Gini", "MW Ø", "Beste 6 Liga 1 (unsere)"], zeilen);
  // Kassenstand der Cash Creators (OLY-2, Index 3 der zweiten Liga)
  const cc = (ls: Ergebnis[], s: number) => mean(ls.map((e) => e.zeilen[s - 1]!.klubs!.find((k) => k.cc)!.kasse));
  tab(["Cash Creators: Kasse", "S5", "S10", "S20", "S30"], angriffLaeufe.map(({ name, ls }) => [name, ...[5, 10, 20, 30].map((s) => f(cc(ls, s), 0))]));
}

// ── 6. Krise mit Angriff ────────────────────────────────────────────────────────────────────────────────────────────────────────────
h("## 6. Krise C (vier Jahre 0,82) mit und ohne „Angriff“");
{
  const faktor = [...Array(KRISE0).fill(1), 0.82, 0.82, 0.82, 0.82, ...Array(20).fill(1)].join(",");
  const zeilen = angriffe.map((x) => {
    const ls = lauf({ weltfaktor: faktor, angriff: x.a });
    const w = (s: number) => mean(ls.map((e) => e.zeilen[s - 1]!.kasseSumme));
    const kr = (fn: (z: Ergebnis["zeilen"][number]) => number) => mean(ls.map((e) => mean(e.zeilen.slice(KRISE0, KRISE0 + 4).map(fn))));
    const nach = (fn: (z: Ergebnis["zeilen"][number]) => number) => mean(ls.map((e) => mean(e.zeilen.slice(KRISE0 + 4, KRISE0 + 8).map(fn))));
    return [x.name, f(w(KRISE0), 0), f(w(KRISE0 + 4), 0), pc(w(KRISE0 + 4) / w(KRISE0) - 1), f(kr((z) => z.notkredite), 1), f(kr((z) => z.imMinus), 1), f(kr((z) => z.sanierung), 1), f(mean(ls.map((e) => e.zeilen.slice(KRISE0, KRISE0 + 8).reduce((s, z) => s + z.pleiten, 0))), 1), f(nach((z) => z.notkredite), 1), f(nach((z) => z.imMinus), 1)];
  });
  tab(["Variante", "Weltkasse vor", "nach 4 Krisenjahren", "Änderung", "Notkredite je Saison (Krise)", "im Minus", "Sanierung", "Investor-Rettungen (8 Jahre)", "Notkredite danach", "im Minus danach"], zeilen);
}

// ── 7. Wer arbeitet gegen den Faktor? ──────────────────────────────────────────────────────────────────────────────────────────────
h("## 7. Was dämpft die Krise? Krise C (vier Jahre 0,82), je ein Baustein verändert");
{
  const faktor = [...Array(KRISE0).fill(1), 0.82, 0.82, 0.82, 0.82, ...Array(20).fill(1)].join(",");
  const varianten: Array<{ name: string; p: Partial<Parameter> }> = [
    { name: "Modell wie heute", p: {} },
    { name: "Budget kennt den Ausblick nicht (Ausblick 0)", p: { ausblick: 0 } },
    { name: "Budget kennt den Ausblick nur halb (Ausblick 0,5)", p: { ausblick: 0.5 } },
    { name: "Lohnindex eingefroren (Forderungen sinken nicht mit)", p: { indexSchritt: 0 } },
    { name: "Ausbau halb so stark (0,15 statt 0,30)", p: { ausbau: 0.15 } },
    { name: "Ausbau stärker (0,50)", p: { ausbau: 0.5 } },
    { name: "Fans und Marketing voll am Faktor (Elastizität 1,0)", p: { fansElast: 1 } },
    { name: "Apron in allen zehn Ligen", p: { apron: "alle" } },
    { name: "Kein Apron", p: { apron: "aus" } },
  ];
  const zeilen = varianten.map((v) => {
    const ls = lauf({ weltfaktor: faktor, ...v.p });
    const w = (s: number) => mean(ls.map((e) => e.zeilen[s - 1]!.kasseSumme));
    const kr = (fn: (z: Ergebnis["zeilen"][number]) => number) => mean(ls.map((e) => mean(e.zeilen.slice(KRISE0, KRISE0 + 4).map(fn))));
    const einnLoss = mean(ls.map((e) => mean(e.zeilen.slice(KRISE0, KRISE0 + 4).map((z) => z.buchung.einn / z.buchung.einnBasis - 1))));
    return [v.name, pc(einnLoss, 0), pc(w(KRISE0 + 4) / w(KRISE0) - 1, 0), pc(w(KRISE0 + 1) / w(KRISE0) - 1, 0), f(mean(ls.map((e) => e.zeilen[KRISE0 + 3]!.lohnIndex)), 2), f(kr((z) => z.kaderMittel), 1), f(kr((z) => z.aufloesungen), 0), f(kr((z) => z.buchung.ausbau), 0), f(kr((z) => z.notkredite), 1)];
  });
  tab(["Variante", "Einnahmen gegen Faktor 1", "Weltkasse nach 4 Jahren", "nach dem 1. Jahr", "Lohnindex Ende", "Kader Ø", "Auflösungen je Saison", "Ausbau je Saison", "Notkredite je Saison"], zeilen);
}

// ── 8. Vorschlags-Paket ────────────────────────────────────────────────────────────────────────────────────────────────────────────
h("## 8. Vorschlags-Paket über 30 Saisons: Börsen-Faktor, Angriff, Fans und Marketing voll am Faktor");
{
  const A = { ab: 0.6, anteil: 0.2, schwelle: 2.5, sonst: 0.05 };
  const varianten: Array<{ name: string; p: Partial<Parameter> }> = [
    { name: "heute (Würfel 0,82 bis 1,24)", p: { weltfaktor: "spiel" } },
    { name: "Börse allein", p: { weltfaktor: "boerse" } },
    { name: "Börse + Angriff leicht", p: { weltfaktor: "boerse", angriff: A } },
    { name: "Börse + Angriff leicht + Fans/Marketing voll am Faktor", p: { weltfaktor: "boerse", angriff: A, fansElast: 1 } },
    { name: "… und Ausblick nur halb (Prognose unscharf)", p: { weltfaktor: "boerse", angriff: A, fansElast: 1, ausblick: 0.5 } },
  ];
  const zeilen = varianten.map((v) => {
    const ls = lauf(v.p);
    const z = alleZeilen(ls, 10);
    const fa = alleZeilen(ls, 1).map((q) => q.weltFaktor);
    const dl = z.map((q) => q.buchung.kasseDelta / q.buchung.einn);
    const fx = z.map((q) => q.weltFaktor);
    const mx = mean(fx), my = mean(dl);
    const r = fx.reduce((s, x, i) => s + (x - mx) * (dl[i]! - my), 0) / Math.sqrt(fx.reduce((s, x) => s + (x - mx) ** 2, 0) * dl.reduce((s, y) => s + (y - my) ** 2, 0));
    const steigEinn = (() => { const y = z.map((q) => q.buchung.einn / q.buchung.einnBasis - 1); const my2 = mean(y); return fx.reduce((s, x, i) => s + (x - mx) * (y[i]! - my2), 0) / fx.reduce((s, x) => s + (x - mx) ** 2, 0); })();
    return [
      v.name, f(mean(fa), 3), f(r, 2), f(steigEinn, 2),
      f(mean(ls.map((e) => e.zeilen[9]!.kasseSumme)), 0), f(mean(ls.map((e) => e.zeilen[19]!.kasseSumme)), 0), f(mean(ls.map((e) => e.zeilen[29]!.kasseSumme)), 0),
      f(Math.min(...ls.map((e) => Math.min(...e.zeilen.slice(9).map((q) => q.kasseSumme)))), 0),
      f(mean(z.map((q) => q.notkredite)), 1), f(mean(z.map((q) => q.imMinus)), 2),
      pc(mean(z.map((q) => q.horter)), 1), f(mean(z.map((q) => q.buchung.lohn / q.buchung.einn)) * 100, 0) + " %",
      f(mean(z.map((q) => q.mwMittel)), 1), f(mean(z.map((q) => q.alterMittel)), 1),
    ];
  });
  tab(["Variante", "Ø Faktor", "Korrelation Faktor ↔ Δ Weltkasse", "Einnahmen je 1 Faktor", "Weltkasse S10", "S20", "S30", "tiefster Stand ab S10", "Notkredite je Saison", "im Minus", "Horter", "Gehälter ÷ Einn.", "MW Ø", "Alter Ø"], zeilen);
}

fs.mkdirSync(ausgabe, { recursive: true });
fs.writeFileSync(path.join(ausgabe, "krisen.md"), md.join("\n") + "\n");
void STANDARD;
console.log(md.join("\n"));
