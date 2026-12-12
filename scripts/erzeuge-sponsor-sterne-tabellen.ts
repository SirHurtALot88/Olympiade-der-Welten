/**
 * SPONSOREN MIT STERNEN: DIE ZWEI DATENTABELLEN ERZEUGEN (07.12., Konzept docs/design/sponsoren-sterne-konzept-07-12.md, Abschnitte 3.1 und 4.4).
 *
 *   npx tsx scripts/erzeuge-sponsor-sterne-tabellen.ts            schreibt beide Dateien neu
 *   npx tsx scripts/erzeuge-sponsor-sterne-tabellen.ts --pruefen  vergleicht nur (Exit 1 bei Abweichung)
 *
 * 1. `lib/sponsors/sponsor-marken-sterne.ts`: je Dachmarke (200, `SPONSOR_BRAND_PARENTS`) Sterne 1 bis 5, Hausfarbe und Blick. FEST, nicht gewuerfelt:
 *    Hausfarbe aus der Branche (Stahl, Energie, Handwerk = POW; Logistik, Auto, Luftfahrt, Sport = SPE; Technik, Finanzen, Pharma = MEN; Medien,
 *    Telekom, Handel, Genuss = SOC), danach je Farbe auf 50 Marken ausgeglichen (sonst gaebe es fuer POW-Teams kaum passende Marken). Sterne nach
 *    Ansehen (global vor DACH, Finanzen/Luftfahrt/Auto/Technik vor Handel) und einem festen Namens-Hash als Gleichstandsregel, je Farbe
 *    5 / 7-8 / 12-13 / 12-13 / 12-13 Marken je Stufe 5 bis 1 (gesamt 20 / 30 / 50 / 50 / 50 wie im Konzept). Blick aus der Branche.
 * 2. `lib/sponsors/sponsor-rang-verteilung.ts`: kumulierte Wahrscheinlichkeit P(Endrang <= k | Erwartungsrang e) fuer eine 16er-Liga,
 *    ab Saison 2 (Rueckfall zur Mitte 0,7, die im Code genannte Steigung von `erwarteterEndrang`) und Saison 1 (0,45). Dasselbe Modell wie
 *    `scripts/sponsor-vertragsarten-tabelle.mjs` (latente Staerke = Erwartungsrang + Rauschen), 200.000 Laeufe je Fall, fester Saatwert:
 *    die Praemien-Marken lesen aus dieser festen, glatten Tabelle statt aus einem Wurf (Konzept 4.4).
 */
import fs from "node:fs";
import path from "node:path";

import { SPONSOR_BRAND_PARENTS, type SponsorBrandIndustry } from "@/lib/sponsor/sponsor-brand-parents";

type Farbe = "pow" | "spe" | "men" | "soc";
type Blick = "erfolg" | "werbewert" | "entwicklung" | "soliditaet" | "treue";

const PRUEFEN = process.argv.includes("--pruefen");

function hash(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967296;
}

const FARBE_DER_BRANCHE: Record<SponsorBrandIndustry, Farbe> = {
  energy: "pow",
  logistics: "spe",
  auto: "spe",
  airline: "spe",
  sport: "spe",
  tech: "men",
  finance: "men",
  pharma: "men",
  media: "soc",
  telecom: "soc",
  retail: "soc",
  food: "soc",
};
/** Woerter in Name oder Beschreibung, die eine Marke als Kraft-Marke (Stahl, Bau, Handwerk, Industrie) ausweisen. */
const POW_WOERTER = /stahl|steel|bau|werk|metall|maschin|industri|bergbau|zement|chemie|holz|schmied|truck|nutzfahr|traktor|handwerk|eisen|kraft|diy|heimwerk|motor|engine|energie|öl\b/i;
/** Wohin eine Marke ausweichen darf, wenn ihre Farbe ueberfuellt ist (zweitnaechste Farbe der Branche). */
const AUSWEICH: Record<SponsorBrandIndustry, Farbe[]> = {
  energy: ["spe"],
  logistics: ["pow"],
  auto: ["pow"],
  airline: ["men"],
  sport: ["pow", "soc"],
  tech: ["pow", "spe"],
  finance: ["soc"],
  pharma: ["soc"],
  media: ["men"],
  telecom: ["men"],
  retail: ["pow", "spe"],
  food: ["pow"],
};
const BLICK_DER_BRANCHE: Record<SponsorBrandIndustry, Blick> = {
  media: "werbewert",
  telecom: "werbewert",
  sport: "erfolg",
  auto: "erfolg",
  airline: "erfolg",
  finance: "soliditaet",
  pharma: "soliditaet",
  tech: "entwicklung",
  energy: "entwicklung",
  retail: "treue",
  food: "werbewert",
  logistics: "soliditaet",
};
/** Handelsmarken teilen sich (fest nach Namens-Hash) zwischen Treue (Stammkunde) und Werbewert (Massenmarke). */
function blickVon(p: { id: string; industry: SponsorBrandIndustry }): Blick {
  if (p.industry === "retail") return hash(`blick:${p.id}`) < 0.45 ? "werbewert" : "treue";
  return BLICK_DER_BRANCHE[p.industry];
}
const ANSEHEN_BRANCHE: Partial<Record<SponsorBrandIndustry, number>> = { finance: 0.5, airline: 0.5, auto: 0.4, tech: 0.4, media: 0.3, sport: 0.3 };

function markenTabelle() {
  const marken = SPONSOR_BRAND_PARENTS.map((p) => {
    const text = `${p.name} ${p.flavorBase}`;
    const powWort = POW_WOERTER.test(text);
    const farbe: Farbe = powWort ? "pow" : FARBE_DER_BRANCHE[p.industry];
    return { p, farbe, fest: powWort || farbe !== "soc" ? 1 : 0, h: hash(`sterne:${p.id}`) };
  });
  // Je Farbe 50 Marken: Ueberfuellte Farben geben die Marken mit dem schwaechsten Anspruch (kein Kraft-Wort, kleinster Hash) an die
  // unterfuellteste erlaubte Ausweichfarbe ab. Deterministisch.
  const ziel = SPONSOR_BRAND_PARENTS.length / 4;
  for (let runde = 0; runde < 400; runde += 1) {
    const zahl = (f: Farbe) => marken.filter((m) => m.farbe === f).length;
    const voll = (["pow", "spe", "men", "soc"] as Farbe[]).filter((f) => zahl(f) > ziel).sort((a, b) => zahl(b) - zahl(a))[0];
    if (!voll) break;
    const kandidat = marken
      .filter((m) => m.farbe === voll && AUSWEICH[m.p.industry].some((f) => zahl(f) < ziel))
      .sort((a, b) => a.fest - b.fest || a.h - b.h)[0];
    if (!kandidat) break;
    const nach = AUSWEICH[kandidat.p.industry].filter((f) => zahl(f) < ziel).sort((a, b) => zahl(a) - zahl(b))[0]!;
    kandidat.farbe = nach;
    kandidat.fest = 0;
  }
  // Sterne je Farbe nach Ansehen
  const jeStufe: Record<Farbe, number[]> = {
    pow: [5, 8, 12, 13, 12],
    spe: [5, 7, 13, 12, 13],
    men: [5, 8, 12, 13, 12],
    soc: [5, 7, 13, 12, 13],
  };
  const aus: Array<{ id: string; sterne: number; hausfarbe: Farbe; blick: Blick }> = [];
  for (const f of ["pow", "spe", "men", "soc"] as Farbe[]) {
    const liste = marken
      .filter((m) => m.farbe === f)
      .map((m) => ({ m, ansehen: (m.p.region === "global" ? 2 : m.p.region === "eu" ? 1 : 0) + (ANSEHEN_BRANCHE[m.p.industry] ?? 0) + m.h }))
      .sort((a, b) => b.ansehen - a.ansehen || a.m.p.id.localeCompare(b.m.p.id));
    let i = 0;
    jeStufe[f].forEach((anzahl, stufe) => {
      for (let k = 0; k < anzahl && i < liste.length; k += 1, i += 1) {
        aus.push({ id: liste[i]!.m.p.id, sterne: 5 - stufe, hausfarbe: f, blick: blickVon(liste[i]!.m.p) });
      }
    });
    for (; i < liste.length; i += 1) aus.push({ id: liste[i]!.m.p.id, sterne: 1, hausfarbe: f, blick: blickVon(liste[i]!.m.p) });
  }
  return aus.sort((a, b) => a.id.localeCompare(b.id));
}

// ── Rangverteilung ──────────────────────────────────────────────────────────────────────────────────
const N = 16;
function zufall(saat: number) {
  let a = saat >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function simuliere(rauschen: number, laeufe: number, saat: number): Uint8Array[] {
  const rnd = zufall(saat);
  const normal = () => Math.sqrt(-2 * Math.log(Math.max(1e-12, rnd()))) * Math.cos(2 * Math.PI * rnd());
  const aus: Uint8Array[] = [];
  for (let l = 0; l < laeufe; l += 1) {
    const st: Array<[number, number]> = [];
    for (let e = 1; e <= N; e += 1) st.push([e + rauschen * normal(), e]);
    st.sort((a, b) => a[0] - b[0]);
    const rang = new Uint8Array(N + 1);
    st.forEach(([, e], i) => { rang[e] = i + 1; });
    aus.push(rang);
  }
  return aus;
}
function steigungVon(laeufe: Uint8Array[]): number {
  let sxy = 0;
  let sxx = 0;
  const m = (N + 1) / 2;
  for (const rang of laeufe) for (let e = 1; e <= N; e += 1) { sxy += (e - m) * (rang[e]! - m); sxx += (e - m) * (e - m); }
  return sxy / sxx;
}
function kumuliert(zielSteigung: number): number[][] {
  let lo = 0.5;
  let hi = 14;
  for (let i = 0; i < 22; i += 1) {
    const mid = (lo + hi) / 2;
    if (steigungVon(simuliere(mid, 4000, 11)) > zielSteigung) lo = mid; else hi = mid;
  }
  const laeufe = simuliere((lo + hi) / 2, 200000, 20261207);
  const p = Array.from({ length: N + 1 }, () => new Float64Array(N + 1));
  for (const rang of laeufe) for (let e = 1; e <= N; e += 1) p[e]![rang[e]!] += 1 / laeufe.length;
  const aus: number[][] = [];
  for (let e = 1; e <= N; e += 1) {
    let s = 0;
    const zeile: number[] = [];
    for (let k = 1; k <= N; k += 1) { s += p[e]![k]!; zeile.push(Math.round(Math.min(1, s) * 10000) / 10000); }
    zeile[N - 1] = 1;
    aus.push(zeile);
  }
  return aus;
}

const kopf = (titel: string) => `/**\n * ${titel}\n *\n * ERZEUGT von scripts/erzeuge-sponsor-sterne-tabellen.ts (nicht von Hand aendern; neu erzeugen und Konzept/Doku nennen).\n */\n`;

const marken = markenTabelle();
const markenDatei = `${kopf("SPONSOREN MIT STERNEN: Sterne, Hausfarbe und Blick je Dachmarke (07.12., Konzept 3.1). Feste Markeneigenschaft, kein Wurf.")}import type { SponsorBlick, SponsorFarbe, SponsorSterne } from "@/lib/sponsors/sponsor-topf-typen";

export type SponsorMarkenProfil = { sterne: SponsorSterne; hausfarbe: SponsorFarbe; blick: SponsorBlick };

export const SPONSOR_MARKEN_STERNE: Readonly<Record<string, SponsorMarkenProfil>> = {
${marken.map((m) => `  ${JSON.stringify(m.id)}: { sterne: ${m.sterne}, hausfarbe: ${JSON.stringify(m.hausfarbe)}, blick: ${JSON.stringify(m.blick)} },`).join("\n")}
};
`;

const ab2 = kumuliert(0.7);
const s1 = kumuliert(0.45);
const zeilen = (t: number[][]) => t.map((z) => `    [${z.join(", ")}],`).join("\n");
const verteilungDatei = `${kopf("SPONSOREN MIT STERNEN: P(Endrang <= k | Erwartungsrang e) fuer eine 16er-Liga (07.12., Konzept 4.4). Zeile e = 1..16, Spalte k = 1..16.")}export const RANG_VERTEILUNG_N = 16;

export const RANG_VERTEILUNG_KUMULIERT: { abSaison2: readonly (readonly number[])[]; saison1: readonly (readonly number[])[] } = {
  abSaison2: [
${zeilen(ab2)}
  ],
  saison1: [
${zeilen(s1)}
  ],
};
`;

const ziele: Array<[string, string]> = [
  [path.join(process.cwd(), "lib/sponsors/sponsor-marken-sterne.ts"), markenDatei],
  [path.join(process.cwd(), "lib/sponsors/sponsor-rang-verteilung.ts"), verteilungDatei],
];
let abweichung = false;
for (const [datei, inhalt] of ziele) {
  const vorher = fs.existsSync(datei) ? fs.readFileSync(datei, "utf8") : "";
  if (vorher === inhalt) continue;
  abweichung = true;
  if (!PRUEFEN) fs.writeFileSync(datei, inhalt);
  console.log(`${PRUEFEN ? "weicht ab" : "geschrieben"}: ${path.relative(process.cwd(), datei)}`);
}
const zaehl = (f: (m: (typeof marken)[number]) => string) => marken.reduce<Record<string, number>>((a, m) => ((a[f(m)] = (a[f(m)] ?? 0) + 1), a), {});
console.log("Sterne", zaehl((m) => String(m.sterne)), "Farben", zaehl((m) => m.hausfarbe), "Blick", zaehl((m) => m.blick));
console.log("Farbe x Sterne", zaehl((m) => `${m.hausfarbe}${m.sterne}`));
if (PRUEFEN && abweichung) process.exit(1);
