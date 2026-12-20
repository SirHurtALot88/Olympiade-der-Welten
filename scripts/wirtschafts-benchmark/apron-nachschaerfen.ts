/**
 * APRON NACHSCHÄRFEN (Chris, 20.12.): Starke Teams sollen nicht immer stärker davonziehen.
 *
 *   npx tsx scripts/wirtschafts-benchmark/apron-nachschaerfen.ts [--saisons 40] [--seeds 3] [--ab 5] [--nur N0,N1] [--out ordner]
 *
 * Rechnet das 40-Saisons-Konjunktur-Szenario (wie `horten.ts`) mit der Notreserve-Regel (Stempel `notReserve`, im Modell: Rücklage ×0,75, Ablöse-Anteil 90 %,
 * Gehälter folgen der Konjunktur, Überhang 20 % als Angriff) und verschiedenen Apron-Einstellungen. Gemessen wird nicht nur die mittlere Top-6-Stärke
 * (Summe der sechs besten Marktwerte je Klub), sondern der ABSTAND der Spitze: die Top-6-Stärke der sechs stärksten Klubs je Liga gegen das Ligamittel.
 * Nur Messung am Modell, nichts am echten Spiel.
 */
import fs from "node:fs";
import path from "node:path";

import { fuehreBenchmarkAus, gini, ladeSpielerliste, type Ergebnis, type Parameter } from "./modell";

const arg = (n: string) => {
  const i = process.argv.indexOf(n);
  return i >= 0 ? (process.argv[i + 1] ?? null) : null;
};
const seeds = Number(arg("--seeds") ?? 3);
const saisons = Number(arg("--saisons") ?? 40);
const ab = Number(arg("--ab") ?? 5);
const ausgabe = path.resolve(arg("--out") ?? "outputs/wirtschafts-benchmark/apron-nachschaerfen");
const roh = ladeSpielerliste();
const FOLGE = "0.98,0.99,0.98,0.99,0.98,1,1.1,1.2,1.24,1.14,1,0.92,1.05,0.88,1.08,0.95,0.98,0.99,0.98,0.97,0.88,0.82,0.82,0.84,0.9,1.02,1.06,1.04,1.02,1,0.98,1,0.98,0.99,1.13,1.24,1.24,0.94,0.86,0.84";
const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const f = (x: number, d = 1) => (Number.isFinite(x) ? x.toFixed(d).replace(".", ",") : "-");

/** Notreserve-Regel (#2742) im Modell, siehe `horten.ts` Fall L. */
const NEU: Partial<Parameter> = { ruecklageFaktor: 0.75, tbAnteil: 0.9, lohnKonjunktur: 1, angriff: { ab: 0, anteil: 0.2, schwelle: 1, sonst: 0.2 } };
const SPIEL = { apronFaktor: "welt" as const };

type Fall = { id: string; name: string; extra: Partial<Parameter> };
export const FAELLE: Fall[] = [
  { id: "H0", name: "Heute vor #2742, ohne Apron", extra: { ...SPIEL, apron: "aus" } },
  { id: "H1", name: "Heute vor #2742, Apron 1,05/1,20 (#2743)", extra: { ...SPIEL, apron: "alle" } },
  { id: "N0", name: "Notreserve (#2742), ohne Apron", extra: { ...NEU, ...SPIEL, apron: "aus" } },
  { id: "N1", name: "Notreserve, Apron 1,05/1,20 (#2743)", extra: { ...NEU, ...SPIEL, apron: "alle" } },
  { id: "H2", name: "Heute vor #2742, Apron alt 1,2/1,4 nur OLY, ohne Konjunkturhebel", extra: { apron: "oly", apronLinien: [1.2, 1.4], apronFaktor: "eins" } },
  { id: "N2", name: "Notreserve, Apron alt 1,2/1,4 nur OLY, ohne Konjunkturhebel", extra: { ...NEU, apron: "oly", apronLinien: [1.2, 1.4], apronFaktor: "eins" } },
  { id: "V1", name: "Notreserve, Linien 1,00/1,15 (Sätze 0,8/1,6)", extra: { ...NEU, ...SPIEL, apron: "alle", apronLinien: [1.0, 1.15] } },
  { id: "V2", name: "Notreserve, Linien 1,05/1,20, Sätze 1,2/2,4", extra: { ...NEU, ...SPIEL, apron: "alle", apronSaetze: [1.2, 2.4] } },
  { id: "V3", name: "Notreserve, Linien 1,00/1,15, Sätze 1,0/2,0", extra: { ...NEU, ...SPIEL, apron: "alle", apronLinien: [1.0, 1.15], apronSaetze: [1.0, 2.0] } },
  { id: "V4", name: "Notreserve, Linien 1,00/1,10, Sätze 1,2/2,4", extra: { ...NEU, ...SPIEL, apron: "alle", apronLinien: [1.0, 1.1], apronSaetze: [1.2, 2.4] } },
];
const EXTRA_FAELLE: Fall[] = [];
export function fuegeFaelleHinzu(f2: Fall[]) { EXTRA_FAELLE.push(...f2); }

type Kenn = Record<string, number>;
const LIGEN = ["OLY-1", "OLY-2", "AUR-1", "SOL-1", "BRU-1", "VES-1"];
export function kennzahlen(ls: Ergebnis[]): Record<string, Kenn> {
  const out: Record<string, Kenn> = {};
  for (const L of LIGEN) {
    const sam: Record<string, number[]> = {};
    const add = (k: string, v: number) => (sam[k] ??= []).push(v);
    for (const e of ls) {
      for (const z of e.zeilen) {
        if (z.saison < ab) continue;
        const kl = (z.klubs ?? []).filter((k) => k.liga === L);
        if (!kl.length) continue;
        const t6 = kl.map((k) => k.t6).sort((a, b) => b - a);
        const mw = mean(t6);
        const spitze = mean(t6.slice(0, 6));
        add("mittel", mw);
        add("spitze", spitze);
        add("abstand", spitze - mw);
        add("verhaeltnis", spitze / Math.max(1e-9, mw));
        add("giniStaerke", gini(t6));
        const ks = kl.map((k) => k.kasse).sort((a, b) => b - a);
        const pos = ks.reduce((t, x) => t + Math.max(0, x), 0);
        add("kasseTop5Anteil", pos > 0 ? (100 * ks.slice(0, 5).reduce((t, x) => t + Math.max(0, x), 0)) / pos : 0);
        add("kasseGini", gini(ks));
        add("apronAbgabe", z.ligen[L]!.apronAbgabe);
        add("notkredite", z.ligen[L]!.notkredite);
        add("imMinus", z.ligen[L]!.imMinus);
        // Rotation: wie viele der Top 6 dieser Saison waren in der Vorsaison nicht in den Top 6
        const vor = e.zeilen[z.saison - 2]?.klubs?.filter((k) => k.liga === L).sort((a, b) => b.t6 - a.t6).slice(0, 6).map((k) => k.i);
        if (vor) {
          const jetzt = kl.sort((a, b) => b.t6 - a.t6).slice(0, 6).map((k) => k.i);
          add("rotation", jetzt.filter((i) => !vor.includes(i)).length);
        }
      }
    }
    out[L] = Object.fromEntries(Object.entries(sam).map(([k, v]) => [k, mean(v)]));
  }
  return out;
}

if (require.main === module || process.argv[1]?.endsWith("apron-nachschaerfen.ts")) {
  const nur = arg("--nur");
  const alle = [...FAELLE, ...EXTRA_FAELLE];
  const liste = nur ? alle.filter((x) => nur.split(",").includes(x.id)) : alle;
  const ergebnis: Record<string, Record<string, Kenn>> = {};
  for (const fall of liste) {
    const ls: Ergebnis[] = [];
    for (let i = 0; i < seeds; i++) ls.push(fuehreBenchmarkAus({ saisons, klubDaten: true, weltfaktor: FOLGE, ...fall.extra, seed: 1 + i }, roh));
    ergebnis[fall.id] = kennzahlen(ls);
    console.error(`${fall.id} fertig`);
  }
  const md: string[] = [`# Apron nachschärfen (Modell, ${new Date().toISOString().slice(0, 10)})`, "", `${saisons} Saisons, ${seeds} Saaten, Konjunktur-Szenario, ab Saison ${ab}. Stärke = Summe der sechs besten Marktwerte je Klub. Spitze = Mittel der sechs stärksten Klubs der Liga.`, ""];
  for (const L of ["OLY-1", "OLY-2", "AUR-1", "VES-1"]) {
    md.push(`## ${L}`, "", "| Fall | Ligamittel | Spitze (Top-6-Klubs) | Abstand | Spitze ÷ Mittel | Gini Stärke | Kasse Top 5 Anteil % | Gini Kasse | Apron-Abgabe je Klub | Notkredite/S | im Minus | Neue in Top 6 je S |", `|${" ---:|".repeat(12)}`.replace("---:", "---"));
    for (const fall of liste) {
      const k = ergebnis[fall.id]![L]!;
      md.push(`| ${fall.id} ${fall.name} | ${f(k.mittel!, 0)} | ${f(k.spitze!, 0)} | ${f(k.abstand!, 0)} | ${f(k.verhaeltnis!, 3)} | ${f(k.giniStaerke!, 3)} | ${f(k.kasseTop5Anteil!, 0)} | ${f(k.kasseGini!, 2)} | ${f(k.apronAbgabe!, 2)} | ${f(k.notkredite!, 1)} | ${f(k.imMinus!, 1)} | ${f(k.rotation ?? 0, 2)} |`);
    }
    md.push("");
  }
  fs.mkdirSync(ausgabe, { recursive: true });
  fs.writeFileSync(path.join(ausgabe, "bericht.md"), md.join("\n"));
  fs.writeFileSync(path.join(ausgabe, "zahlen.json"), JSON.stringify(ergebnis, null, 1));
  console.log(md.join("\n"));
}
