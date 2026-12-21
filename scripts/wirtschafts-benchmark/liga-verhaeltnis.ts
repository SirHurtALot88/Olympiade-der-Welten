/**
 * LIGA-VERHÄLTNIS 2 : 1 (Chris, 20.12.): sucht Stellschrauben, mit denen die Einnahmen der Liga 1 etwa doppelt so hoch sind wie die der Liga 2, ohne dass Liga 1 ärmer wird,
 * mit mehr Geld nach Tabellenplatz. Nur Modell. Aufruf: `npx tsx scripts/wirtschafts-benchmark/liga-verhaeltnis.ts [--seeds 3] [--nur id1,id2] [--out datei.md]`.
 * Zeigt je Variante: Einnahmen L1/L2 (unsere Liga und Mittel des Auslands), Platz 1 gegen Platz 20, Klassenerhalt der Aufsteiger, Fahrstuhl, Lage der Liga 2.
 */
import fs from "node:fs";
import path from "node:path";

import { GEHALTS_MARKT } from "@/lib/contracts/gehalts-markt";
import { fuehreBenchmarkAus, ladeSpielerliste, type AufAbZeile, type Parameter } from "./modell";

const arg = (n: string) => {
  const i = process.argv.indexOf(n);
  return i >= 0 ? (process.argv[i + 1] ?? null) : null;
};
const seeds = Number(arg("--seeds") ?? 3);
const nur = arg("--nur")?.split(",") ?? null;
const FAKTOREN = [
  0.98, 0.99, 0.98, 0.99, 0.98, 1.0, 1.1, 1.2, 1.24, 1.14, 1.0, 0.92, 1.05, 0.88, 1.08, 0.95, 0.98, 0.99, 0.98, 0.97, 0.88, 0.82, 0.82, 0.84, 0.9, 1.02, 1.06, 1.04, 1.02, 1.0,
  0.98, 1.0, 0.98, 0.99, 1.13, 1.24, 1.24, 0.94, 0.86, 0.84,
];
if (process.env["GM_UEBER"]) Object.assign(GEHALTS_MARKT, JSON.parse(process.env["GM_UEBER"]));
const roh = ladeSpielerliste();
const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
const f = (x: number, d = 1) => (Number.isFinite(x) ? x.toFixed(d) : "–");
const AUFAB = { anzahl: 3, rauschen: 0.07, rufRang: 0.25, rufWechsel: 0 };

type Var = { id: string; titel: string; extra: Partial<Parameter>; spreiz?: number };
/** s1/s2 = Topf-Satz Liga 1/2 (Anteil der Liga-Gehälter), m1/m2 = Fans-/Marketing-Zuschlag unserer Ligen, tv1/tv2 = TV-Geld je Klub, sp = Spreizung nach Platz (TV und Sponsor), l2 = Faktor auf den Zuschlag der Auslands-Ligen 2. */
const mk = (id: string, titel: string, o: { s1?: number; m1?: number; s2?: number; m2?: number; tv1?: number; tv2?: number; sp?: number; l2?: number; lohnL2?: number }): Var => {
  const s1 = o.s1 ?? 1;
  const s2 = o.s2 ?? 1;
  const l2 = o.l2 ?? 1;
  return {
    id, titel, spreiz: o.sp,
    extra: {
      sponsor: { satz: s1, mf: [o.m1 ?? 25, o.m2 ?? 21] as [number, number], bremse: 0.06, satz2: s2 },
      sponsorAusland: { satz: s1, mfAnteil: 0.28, satz2: s2 },
      liga2: { AUR: 0.65 * l2, SOL: 0.72 * l2, BRU: 0.85 * l2, VES: 0.88 * l2 },
      gehaltsMarkt: "markt" as const,
      ...(o.lohnL2 ? { lohnL2: o.lohnL2 } : {}),
      tv: o.tv1 || o.tv2 ? { l1: o.tv1 ?? 0, l2: o.tv2 ?? 0, spreiz: o.sp ?? 0 } : null,
    },
  };
};
export const VARS: Var[] = [
  mk("basis", "heute (Gehaltsmarkt neu wie auf dem Server)", {}),
  mk("A", "nur L2-Topf 80 %, Zuschlag 14", { s2: 0.8, m2: 14, l2: 0.67 }),
  mk("T3", "Sponsor L1 100 % / L2 70 %, Zuschlag 25/14, TV 10/5, Spreizung 0,5", { s2: 0.7, m2: 14, tv1: 10, tv2: 5, sp: 0.5, l2: 0.67 }),
  mk("T4", "Sponsor L1 100 % / L2 80 %, Zuschlag 25/17, TV 6/4, Spreizung 0,5", { s2: 0.8, m2: 17, tv1: 6, tv2: 4, sp: 0.5, l2: 0.75 }),
  mk("T4-L2lohn85", "T4 plus Gehaltsniveau Liga 2 ×0,85", { s2: 0.8, m2: 17, tv1: 6, tv2: 4, sp: 0.5, l2: 0.75, lohnL2: 0.85 }),
  mk("T4-L2lohn70", "T4 plus Gehaltsniveau Liga 2 ×0,70", { s2: 0.8, m2: 17, tv1: 6, tv2: 4, sp: 0.5, l2: 0.75, lohnL2: 0.7 }),
  mk("T6", "Nur L1 reicher: Sponsor/Zuschlag wie heute, TV 70/0, Spreizung 0,5", { tv1: 70, tv2: 0, sp: 0.5 }),
  mk("T7", "TV-schwer: Sponsor L1 80 % / L2 50 %, Zuschlag 25/12, TV 30/12, Spreizung 0,5", { s1: 0.8, s2: 0.5, m2: 12, tv1: 30, tv2: 12, sp: 0.5, l2: 0.65 }),
  mk("T5", "Sponsor L1 95 % / L2 70 %, Zuschlag (Fans) 30/20, TV 8/4, Spreizung 0,5", { s1: 0.95, s2: 0.7, m1: 30, m2: 20, tv1: 8, tv2: 4, sp: 0.5, l2: 0.8 }),
];

type Aus = { l1: number; l2: number; abIn: number; plat120: number; erhalt: number; fahr1: number; fahr3: number; l2q: number; l2k: number; l2n: number; l2m: number; l2i: number; l1g: number; l1k: number; l1t6: number; l2t6: number; ausl: number; auslQ: number; auslErhalt: number; l2min10: number; l2min11: number; frei: number; freiWarte: number; freiLang: number; freiStand: number; lohnIndex: number; l2g: number; l2pool: number };
const cache = new Map<string, { logs: AufAbZeile[][]; zs: ReturnType<typeof fuehreBenchmarkAus>["zeilen"][] }>();
function messen(v: Var): Aus {
  const logs: AufAbZeile[][] = [];
  const zs: ReturnType<typeof fuehreBenchmarkAus>["zeilen"][] = [];
  for (let i = 0; i < seeds; i++) {
    const e = fuehreBenchmarkAus({ saisons: FAKTOREN.length, weltfaktor: FAKTOREN.join(","), seed: 1 + i, aufAb: { ...AUFAB, ...(v.spreiz ? { platzSpreizung: v.spreiz } : {}) }, ...v.extra }, roh);
    logs.push(e.aufAbLog!);
    zs.push(e.zeilen);
  }
  cache.set(v.id, { logs, zs });
  const steady = (k: (z: AufAbZeile) => boolean) => logs.flatMap((l) => l.filter((z) => z.saison >= 5 && k(z)));
  const einn = (kont: string, st: number) => mean(steady((z) => z.kont === (kont as never) && z.stufe === st).map((z) => z.einn));
  const aus = ["AUR", "SOL", "BRU", "VES"];
  const ratio = (kont: string) => einn(kont, 1) / einn(kont, 2);
  const plat = mean(["OLY", ...aus].map((k) => mean(steady((z) => z.kont === (k as never) && z.stufe === 1 && z.platz === 1).map((z) => z.einn)) / mean(steady((z) => z.kont === (k as never) && z.stufe === 1 && z.platz === 20).map((z) => z.einn))));
  const erhalt = (konts: string[]) => {
    const w: number[] = [];
    for (const log of logs) {
      const idx = new Map(log.map((z) => [`${z.klub}|${z.saison}`, z] as const));
      for (const z of log) if (z.auf && z.saison >= 2 && konts.includes(z.kont) && idx.has(`${z.klub}|${z.saison + 2}`)) w.push(idx.get(`${z.klub}|${z.saison + 2}`)!.stufe === 1 ? 1 : 0);
    }
    return mean(w);
  };
  const fahr = (n: number) => {
    const w: number[] = [];
    for (const log of logs) {
      const idx = new Map(log.map((z) => [`${z.klub}|${z.saison}`, z] as const));
      for (const z of log) if (z.ab && z.saison >= 2 && idx.has(`${z.klub}|${z.saison + 4}`)) w.push([2, 3, 4].slice(0, n).some((d) => idx.get(`${z.klub}|${z.saison + d}`)?.stufe === 1) ? 1 : 0);
    }
    return mean(w);
  };
  const lig = (L: string, g: (x: any) => number) => mean(zs.flatMap((z) => z.slice(4).map((r) => g(r.ligen[L]))));
  const welt = (g: (x: any) => number) => mean(zs.flatMap((z) => z.slice(4).map((r) => g(r))));
  const l2Alle = (g: (x: any) => number) => mean(["OLY", "AUR", "SOL", "BRU", "VES"].map((k) => lig(`${k}-2`, g)));
  return {
    l1: einn("OLY", 1), l2: einn("OLY", 2), abIn: ratio("OLY"), plat120: plat, erhalt: erhalt(["OLY", ...aus]), fahr1: fahr(1), fahr3: fahr(3),
    l2q: lig("OLY-2", (x) => x.gehaltsquote), l2k: lig("OLY-2", (x) => x.kader), l2n: lig("OLY-2", (x) => x.notkredite), l2m: lig("OLY-2", (x) => x.imMinus), l2i: lig("OLY-2", (x) => x.investorRettungen),
    l1g: lig("OLY-1", (x) => x.gehalt), l1k: lig("OLY-1", (x) => x.kader), l1t6: lig("OLY-1", (x) => x.top6), l2t6: lig("OLY-2", (x) => x.top6), ausl: mean(aus.map(ratio)), auslQ: mean(aus.map((k) => einn(k, 1))), auslErhalt: erhalt(aus),
    l2min10: l2Alle((x) => x.kaderMind10), l2min11: l2Alle((x) => x.kaderMind11), frei: welt((r) => r.freiInfo.n), freiWarte: welt((r) => r.freiInfo.warte), freiLang: welt((r) => r.freiInfo.lang), freiStand: welt((r) => r.freiInfo.stand ?? NaN), lohnIndex: welt((r) => r.lohnIndex), l2g: lig("OLY-2", (x) => x.gehalt), l2pool: l2Alle((x) => x.kader),
  };
}

const out: string[] = [
  "| Variante | Einnahmen L1 / L2 (unsere, C) | L1÷L2 unsere / Ausland | Platz 1÷20 in L1 | Klassenerhalt Jahr 2 (alle) | Fahrstuhl 1 J. / 3 J. | Gehaltsquote L2 | Gehalt je Spieler L1 / L2 | Lohnindex |",
  "| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
];
const out2: string[] = [
  "| Variante | Kader L1 / L2 unsere | Kader L2 alle fünf Ligen Ø | Klubs der L2 mit ≤10 / ≤11 Spielern | L2 Notkredite / im Minus / Investor | Freie (MW ≥ 20) | Ø Wartezeit Freie (Saisons) | Anteil > 2 Saisons frei | Ø Forderungsfaktor der Freien |",
  "| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
];
for (const v of VARS) {
  if (nur && !nur.includes(v.id)) continue;
  const a = messen(v);
  const z = `| ${v.id}: ${v.titel} | ${f(a.l1, 0)} / ${f(a.l2, 0)} | ${f(a.abIn, 2)} / ${f(a.ausl, 2)} | ${f(a.plat120, 2)} | ${f(100 * a.erhalt, 0)} % | ${f(100 * a.fahr1, 0)} / ${f(100 * a.fahr3, 0)} % | ${f(a.l2q, 2)} | ${f(a.l1g, 2)} / ${f(a.l2g, 2)} | ${f(a.lohnIndex, 2)} |`;
  const z2 = `| ${v.id} | ${f(a.l1k, 1)} / ${f(a.l2k, 1)} | ${f(a.l2pool, 1)} | ${f(100 * a.l2min10, 0)} % / ${f(100 * a.l2min11, 0)} % | ${f(a.l2n, 1)} / ${f(a.l2m, 1)} / ${f(a.l2i, 2)} | ${f(a.frei, 0)} | ${f(a.freiWarte, 1)} | ${f(100 * a.freiLang, 0)} % | ${f(a.freiStand, 2)} |`;
  out.push(z);
  out2.push(z2);
  console.log(z);
  console.log(z2);
}
out.push("", ...out2);
if (process.argv.includes("--je-liga")) {
  const KN: Record<string, string> = { OLY: "Unsere Liga", AUR: "Aurélien", SOL: "Solmara", BRU: "Brumeval", VES: "Vesperia" };
  const t: string[] = ["", "### Je Liga (Mittel Saison 5–40, alle Saaten)", "", "| Variante | Liga | Einnahmen Ø | Platz 1 | Platz 10 | Platz 20 | Gehalt je Spieler | Kader Ø | Klubs mit ≤10 Spielern | Top-6-Marktwert | Kasse Ø | Notkredite | im Minus |", "| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |"];
  for (const [id, { logs, zs }] of cache) {
    for (const k of ["OLY", "AUR", "SOL", "BRU", "VES"]) {
      for (const st of [1, 2] as const) {
        const L = `${k}-${st}`;
        const zl = logs.flatMap((l) => l.filter((z) => z.saison >= 5 && z.kont === (k as never) && z.stufe === st));
        const e = (pl?: number) => mean(zl.filter((z) => pl === undefined || z.platz === pl).map((z) => z.einn));
        const lg = (g: (x: any) => number) => mean(zs.flatMap((z) => z.slice(4).map((r) => g(r.ligen[L]))));
        t.push(`| ${id} | ${KN[k]} ${st} | ${f(e(), 0)} | ${f(e(1), 0)} | ${f(e(10), 0)} | ${f(e(20), 0)} | ${f(lg((x) => x.gehalt), 2)} | ${f(lg((x) => x.kader), 1)} | ${f(100 * lg((x) => x.kaderMind10), 0)} % | ${f(lg((x) => x.top6), 0)} | ${f(lg((x) => x.kasse), 0)} | ${f(lg((x) => x.notkredite), 1)} | ${f(lg((x) => x.imMinus), 1)} |`);
      }
    }
  }
  out.push(...t);
  console.log(t.join("\n"));
}
const o = arg("--out");
if (o) fs.writeFileSync(path.resolve(o), `${out.join("\n")}\n`);
