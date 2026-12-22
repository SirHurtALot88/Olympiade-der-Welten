/**
 * 40-SAISONS-MODELL DER WELT (22.12.): 200 Klubs, rund 3.000 Spieler, ohne Spieltage und ohne das Spiel. Zweck: früh sehen, wohin Geld, Kader,
 * Wechsel und Stärke mit den aktuellen Regeln laufen. Ein Rechenmodell, keine Vorhersage: was echt ist und was Annahme, steht unten.
 *
 * Echt (aus `lib/`): Entfaltung und Altersabbau (entwicklung-alter.ts), Weiterspiel-Chance und neue Lebensläufe (karriere-ende.ts, lebenslauf.ts),
 * Ablöse-Richtpreis (abloese-modell.ts), Handgeld (handgeld.ts), Apron (apron-service.ts). Start: Messlauf 7, Saison 2 (start-lauf7.json).
 * Mit `reineAttribute` (Nachlauf) ist die eine Zahl je Spieler der Schnitt der zwölf Attribute, gewachsen nach der Kurve aus PR #2950 (wachstums-kurve.ts, Kopie).
 * Annahme: alles in `Regeln` und die Fan-Einnahmen, Gebäude, Transfer-Verhalten der KI. Stärke ist EINE Zahl je Spieler (alte Skala), Ausgabe auf der Spiel-Skala.
 *
 * Aufruf über `scripts/welt40/lauf.ts`.
 */
import fs from "node:fs";

import { weiterChance } from "@/lib/alter/karriere-ende";
import { ziehVerdeckterVerlauf } from "@/lib/alter/lebenslauf";
import { berechneHandgeld } from "@/lib/contracts/handgeld";
import { abloeseKern } from "@/lib/market/abloese-modell";
import { MINDESTKADER } from "@/lib/resolve/kader-regel";
import { computeApronSettlement } from "@/lib/season/apron-service";
import {
  altersAbbauSaisonNetto,
  altersAbbauStreuung,
  einsatzFaktor,
  entfaltungSaisonNetto,
  NETTO_JE_GESAMTWERT,
} from "@/lib/training/entwicklung-alter";
import { kurvenWeich, wachstumsZiel } from "@/scripts/welt40/wachstums-kurve";

export const LAENDER = ["OLY", "AUR", "SOL", "BRU", "VES"] as const;
export type Land = (typeof LAENDER)[number];

export type Regeln = {
  /** "alt" = Stand Messlauf 7, "neu" = Prämissen vom 22.12. */
  name: string;
  /** Feste Einnahmen je Klub bei Weltfaktor 1 (unsere Liga 1 / 2; Ausland: TV je Vielfaches). */
  olyFest: [number, number];
  tvVielfaches: Record<Exclude<Land, "OLY">, number>;
  /** Feste Einnahmen Liga 2 geteilt durch Liga 1 je Land, Summe beider Ligen bleibt gleich (ohne Angabe 0,5 = 2 : 1). */
  liga2Anteil: Partial<Record<Land, number>>;
  /** Sonstige Ausgaben im Ausland (Abfindungen und was das Modell nicht einzeln kennt), Anteil der festen Einnahmen. Geeicht. */
  nebenkosten: Record<Land, number>;
  /** Fans, Marketing, Ziele, Saisonende bei uns (Liga 1 / 2); Ausland hat stattdessen den Puffer 16 / 13,6. */
  olyExtra: [number, number];
  /** Gehalts-Grenze: Summe höchstens dieser Anteil der festen Einnahmen ("alt"), `null` = Jahresbudget-Regel ohne Prozentgrenze. */
  gehaltDeckel: number | null;
  /** Dasselbe im Ausland (im Spiel „alt“: höchstens die festen Einnahmen). */
  auslandDeckel: number | null;
  /** Verlängern nur, wenn danach Rücklage bleibt (alter Fehler). */
  verlaengernBrauchtRuecklage: boolean;
  /** Lohnhöhe neuer Verträge in Brumeval und Vesperia gegenüber dem geeichten Wert (1 = unverändert). */
  lohnKleinFaktor: number;
  /** Zufall in der Tabelle: Streuung, die zur Stärke der besten sechs dazukommt (Spiel-Punkte). Annahme. */
  tabellenZufall: number;
  /** Alle neuen Gehälter mal diesem Faktor (nur für Empfindlichkeits-Tests). */
  lohnFaktor: number;
  /** Gebotsrunden je Fenster und Klub; höchster Aufschlag auf den Richtpreis; volle reiche Klubs kaufen heraus. */
  kaufRunden: number;
  ueberbieten: number;
  /** Höchstlaufzeit der Leistungsträger und Gehaltsnachlass für lange Verträge (Anteil). */
  langLaufzeit: number;
  langRabatt: number;
  /** Wachstumsbremse (#2950) und Start der Wiedergeborenen als Anteil ihres Potenzials. */
  bremse: "alt" | "neu";
  wiedergeburtStart: [number, number];
  /** Anteil der Klubs, die in einem Fenster je Runde überhaupt nach einem Kauf mit Ablöse suchen. */
  kaufLust: number;
  /**
   * Gebäude (30 Stufen, Kosten und Unterhalt aus dem Katalog, `AUSBAU_STUFEN`). "alt": nur unsere Klubs bauen, früh und viel.
   * "luxus" (PR #2954): erst Puffer und offene Kaderplätze, dann bauen; im Ausland die Hälfte des freien Gelds.
   */
  bau: "alt" | "luxus" | "keins";
  /** Anteil der festen Einnahmen, der nach den Plätzen der letzten fünf Saisons verteilt wird (Ligageld: die Hälfte). */
  tabellenAnteil: number;
  /** Einnahmen je Gebäudestufe bei uns (Ausland: keine). */
  bauErtrag: number;
  /** Weltfaktor je Saison; fehlt ein Wert, wird zwischen 0,82 und 1,24 gleich verteilt gewürfelt (wie im Spiel). */
  faktoren: number[];
  /** Apron-Linien (Vielfache des Liga-Medians). */
  apron: [number, number];
  /** Stärke = Schnitt der zwölf Attribute, Wachstum nach der Kurve aus #2950, Wiedergeborene mit Anteil ihres Datenbank-Schnitts. */
  reineAttribute: boolean;
  /** Faktor auf den ungebremsten Zuwachs im Nachlauf (Trainingsmenge). Geeicht am Modell von #2950. */
  trainingsMenge: number;
  /** Auslandsklubs bieten auf unsere Spieler bis so viel über Richtpreis und suchen diesen Anteil ihrer Stichprobe bei uns. */
  auslandBieten: { bis: number; anteilUns: number } | null;
  /** Marktwert ist relativ zur Welt (im Spiel aus Rängen): sinkt oder steigt der Weltschnitt, bleibt die Verteilung der Marktwerte gleich. */
  mwRelativ: boolean;
};

const basis: Omit<Regeln, "name"> = {
  olyFest: [62, 30],
  tvVielfaches: { AUR: 3.3, SOL: 2.0, BRU: 0.55, VES: 0.3 },
  liga2Anteil: {},
  nebenkosten: { OLY: 0, AUR: 0, SOL: 0.08, BRU: 0.3, VES: 0.3 },
  olyExtra: [28, 19],
  gehaltDeckel: 1.0,
  auslandDeckel: 1.0,
  verlaengernBrauchtRuecklage: true,
  lohnFaktor: 1,
  lohnKleinFaktor: 1,
  tabellenZufall: 2.2,
  kaufRunden: 1,
  ueberbieten: 1.0,
  langLaufzeit: 3,
  langRabatt: 0,
  bremse: "alt",
  wiedergeburtStart: [0.62, 0.8],
  kaufLust: 0.3,
  bau: "alt",
  tabellenAnteil: 0.5,
  bauErtrag: 0.6,
  faktoren: [],
  apron: [1.15, 1.35],
  reineAttribute: false,
  trainingsMenge: 1,
  auslandBieten: null,
  mwRelativ: false,
};

export const REGELN_ALT: Regeln = { name: "alt", ...basis };
export const REGELN_NEU: Regeln = {
  name: "neu",
  ...basis,
  tvVielfaches: { AUR: 3.2, SOL: 2.0, BRU: 0.55, VES: 0.3 },
  liga2Anteil: { OLY: 0.625, BRU: 0.75, VES: 0.75 },
  gehaltDeckel: null,
  auslandDeckel: null,
  verlaengernBrauchtRuecklage: false,
  kaufRunden: 4,
  ueberbieten: 1.2,
  langLaufzeit: 5,
  langRabatt: 0.06,
  bremse: "neu",
  wiedergeburtStart: [0.5, 0.6],
  kaufLust: 1,
  bau: "luxus",
};

/** 30 Ausbaustufen als [Baukosten, Unterhalt je Saison samt Pflege]: unsere sechs Gebäude ohne Einnahmen, wie `AUSBAU_STUFEN` in PR #2954. */
export const AUSBAU_STUFEN: ReadonlyArray<readonly [number, number]> = [[5, 0.76], [6, 0.91], [6, 0.91], [7, 1.06], [7, 1.06], [8, 1.21], [10, 0.66], [12, 0.81], [12, 0.81], [13, 0.81], [13, 0.81], [15, 0.96], [17, 0.96], [20, 1.11], [20, 1.11], [22, 1.36], [22, 1.26], [25, 1.51], [27, 1.41], [32, 1.61], [32, 1.61], [35, 1.86], [35, 1.76], [40, 2.17], [42, 1.97], [50, 2.32], [50, 2.32], [54, 2.47], [55, 2.72], [62, 2.82]];
const ausbauUnterhalt = (stufen: number) => AUSBAU_STUFEN.slice(0, stufen).reduce((s, x) => s + x[1], 0);

// ── Zustand ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
type Entwicklung = ReturnType<typeof ziehVerdeckterVerlauf>["entwicklung"];
type Verlauf = ReturnType<typeof ziehVerdeckterVerlauf>["verlauf"];
export type Spieler = {
  id: string;
  klub: number;
  alter: number;
  staerke: number;
  potenzial: number;
  entwicklung: Entwicklung;
  verlauf: Verlauf;
  abbauStart: number;
  tempo: number;
  karriereEnde: number;
  gehalt: number;
  jahre: number;
  mwRest: number;
  mw: number;
  zusatz: number;
  /** Nur im Nachlauf: Gesamtwert minus reinem Schnitt (heute und nach der Wiedergeburt) und Grundwerte der Datenbank. */
  versatz: number;
  versatzNeu: number;
  grund: number;
  grundMittel: number;
};
export type Klub = {
  nr: number;
  id: string;
  land: Land;
  liga: 1 | 2;
  kasse: number;
  kredit: number;
  bau: number;
  raenge: number[];
  kader: Spieler[];
  meister: number;
};

export type Start = { saison: number; anker: { alt: number[]; neu: number[]; faktor?: number } | null; klubs: Array<{ id: string; land: string; liga: number; kasse: number }>; namen: string[]; spieler: unknown[][] };

export function ladeStart(pfad = "scripts/welt40/start-lauf7.json"): Start {
  return JSON.parse(fs.readFileSync(pfad, "utf8"));
}

// ── Kleine Helfer ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
export function rng(seed: number): () => number {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const klemme = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
export const mittel = (w: number[]) => (w.length ? w.reduce((s, x) => s + x, 0) / w.length : 0);
const summe = <T>(a: readonly T[], f: (x: T) => number) => a.reduce((s, x) => s + f(x), 0);
const median = (w: number[]) => {
  const s = [...w].sort((a, b) => a - b);
  return s.length ? (s[(s.length - 1) >> 1]! + s[s.length >> 1]!) / 2 : 0;
};
function interpoliere(x: number, xs: readonly number[], ys: readonly number[]): number {
  if (x <= xs[0]!) return (ys[0]! * x) / xs[0]!;
  for (let i = 1; i < xs.length; i += 1) {
    if (x <= xs[i]!) return ys[i - 1]! + ((ys[i]! - ys[i - 1]!) * (x - xs[i - 1]!)) / (xs[i]! - xs[i - 1]!);
  }
  const n = xs.length - 1;
  return ys[n]! + ((ys[n]! - ys[n - 1]!) * (x - xs[n]!)) / (xs[n]! - xs[n - 1]!);
}

/**
 * Jahresgehalt eines NEUEN Vertrags: ein Weltpreis nach Marktwert (Verträge in Aurelien und bei uns im Startstand) mal Aufschlag je Land.
 * Die Aufschläge sind geeicht (Annahme): kleine Länder zahlen weniger, aber nicht so wenig, dass ein Star dort fast nichts kostet.
 */
const WELTPREIS: [number[], number[]] = [[1, 10, 20, 30, 45, 60, 90], [0.6, 1.25, 3.3, 6.8, 11.2, 15.8, 26]];
const GEHALT_LAND: Record<Land, number> = { OLY: 0.84, AUR: 0.7, SOL: 0.7, BRU: 0.52, VES: 0.45 };
export const gehaltFuer = (mw: number, land: Land) => Math.max(0.3, interpoliere(mw, WELTPREIS[0], WELTPREIS[1]) * GEHALT_LAND[land]);

/** Marktwert-Modell: log(MW) aus Stärke (stückweise linear), Potenzial-Lücke und Alter, an den 3.000 Spielern des Startstands angepasst. */
function mwMerkmale(staerke: number, alter: number, luecke: number): number[] {
  const k = [25, 35, 45, 55, 65, 75];
  return [1, staerke, ...k.map((x) => Math.max(0, staerke - x)), alter <= 23 ? luecke : 0, alter > 23 && alter <= 27 ? luecke : 0, Math.max(0, alter - 30), Math.max(0, 24 - alter)];
}
export function passeMwAn(spieler: ReadonlyArray<{ staerke: number; alter: number; potenzial: number; mw: number }>): (staerke: number, alter: number, luecke: number) => number {
  const zeilen = spieler.map((s) => mwMerkmale(s.staerke, s.alter, Math.max(0, s.potenzial - s.staerke)));
  const n = zeilen[0]!.length;
  const a = Array.from({ length: n }, () => new Array<number>(n + 1).fill(0));
  zeilen.forEach((z, i) => {
    const y = Math.log(Math.max(0.3, spieler[i]!.mw));
    for (let r = 0; r < n; r += 1) {
      for (let c = 0; c < n; c += 1) a[r]![c]! += z[r]! * z[c]!;
      a[r]![n]! += z[r]! * y;
    }
  });
  for (let r = 0; r < n; r += 1) a[r]![r]! += 1e-6;
  for (let p = 0; p < n; p += 1) {
    for (let r = p + 1; r < n; r += 1) {
      const f = a[r]![p]! / a[p]![p]!;
      for (let c = p; c <= n; c += 1) a[r]![c]! -= f * a[p]![c]!;
    }
  }
  const x = new Array<number>(n).fill(0);
  for (let r = n - 1; r >= 0; r -= 1) {
    let s = a[r]![n]!;
    for (let c = r + 1; c < n; c += 1) s -= a[r]![c]! * x[c]!;
    x[r] = s / a[r]![r]!;
  }
  return (staerke, alter, luecke) => Math.exp(mwMerkmale(staerke, alter, luecke).reduce((s, m, i) => s + m * x[i]!, 0));
}

// ── Ergebnis je Saison ───────────────────────────────────────────────────────────────────────────────────────────────────────────────
export type LigaWert = {
  kasse: number;
  kredit: number;
  gehalt: number;
  fest: number;
  gehaltZuFest: number;
  kader: number;
  kaderMin: number;
  mw: number;
  staerke: number;
  spitze: number;
  imKredit: number;
  bau: number;
  meister: number;
};
export type SaisonWert = {
  saison: number;
  faktor: number;
  ligen: Record<string, LigaWert>;
  weltGeld: number;
  weltKredit: number;
  wechselMitAbloese: number;
  wechselFrei: number;
  pleiten: number;
  neueKredite: number;
  entwicklung: number;
  staerkeWelt: number;
  spitzeWelt: number;
  mwSumme: number;
  /** Nach der Entwicklung der Saison, nur im Nachlauf sinnvoll: höchster Schnitt der Welt, Spieler ab 70 / 75 und über 80. */
  hoechster: number;
  ab70: number;
  ab75: number;
  ueber80: number;
  /** Wechsel mit Ablöse von uns ins Ausland und zurück, und was dabei unterm Strich an Ablöse zu uns fließt. */
  unsInsAusland: number;
  auslandZuUns: number;
  abloeseZuUns: number;
  /** Geldfluss der Saison über alle 200 Klubs (Ablösen heben sich auf). */
  fluss: Fluss;
  /** Prüfsumme: Kasse minus Schulden neu gegen alt plus Fluss, sollte 0 sein. */
  rest: number;
};
export type Fluss = { einnahmen: number; gehalt: number; handgeld: number; bau: number; unterhalt: number; sonstiges: number; zinsen: number; erlass: number };

export type Lauf = { seed: number; regeln: string; saisons: SaisonWert[]; meisterFolge: Record<string, number[]> };

const AUF_SPIEL = (start: Start) => (alt: number) => (start.anker ? interpoliere(alt, start.anker.alt, start.anker.neu) : alt);

export function simuliere(start: Start, regeln: Regeln, saisons: number, seed: number): Lauf {
  const u = rng(seed * 7919 + 17);
  const wetter = rng(seed * 104729 + 3);
  const normal = () => Math.sqrt(-2 * Math.log(Math.max(1e-12, u()))) * Math.cos(2 * Math.PI * u());
  const rein = regeln.reineAttribute;
  // Reine Attribute: alles auf der echten (ungestreckten) Skala, der Startstand ist schon zurückgerechnet.
  const skala = 1;
  const spielSkala = rein ? (x: number) => x : AUF_SPIEL(start);
  /** Alter Gesamtwert (dort steht das Potenzial): im Nachlauf aus Schnitt plus Versatz zurückgerechnet, sonst die Stärke selbst. */
  const alterWert = (s: { staerke: number; versatz: number }) => (rein ? s.staerke + s.versatz : s.staerke);
  const lueckeVon = (s: { staerke: number; versatz: number; potenzial: number }) => Math.max(0, s.potenzial - alterWert(s));
  // Kein Attribut geht über 99, also auch die Stärke (alte Skala) nicht über den Wert, der auf der Spiel-Skala 99 ergibt.
  const staerkeGrenze = !rein && start.anker ? interpoliere(99, start.anker.neu, start.anker.alt) : 99;
  const spalte = Object.fromEntries(start.namen.map((n, i) => [n, i]));
  const klubNr = new Map(start.klubs.map((k, i) => [k.id, i]));
  const klubs: Klub[] = start.klubs.map((k, i) => ({ nr: i, id: k.id, land: k.land as Land, liga: k.liga as 1 | 2, kasse: k.kasse, kredit: 0, bau: 0, raenge: [], kader: [], meister: 0 }));
  const roh = start.spieler.map((z) => Object.fromEntries(start.namen.map((n) => [n, z[spalte[n]!]])) as any);
  for (const x of roh) {
    if (!rein) continue;
    // Potenzial-Lücke in der alten Skala behalten, Stärke auf den reinen Schnitt umstellen.
    const luecke = Math.max(0, x.potenzial - x.staerke);
    x.staerke = x.schnitt;
    x.luecke = luecke;
  }
  const mwModell = passeMwAn(rein ? roh.map((x) => ({ staerke: x.staerke, alter: x.alter, potenzial: x.staerke + x.luecke, mw: x.mw })) : roh);
  const spieler: Spieler[] = roh.map((r) => {
    const s: Spieler = {
      id: r.id,
      klub: r.klub ? klubNr.get(r.klub) ?? -1 : -1,
      alter: r.alter,
      staerke: r.staerke,
      potenzial: rein ? r.potenzial : Math.max(r.staerke, r.potenzial),
      entwicklung: r.entwicklung,
      verlauf: r.verlauf,
      abbauStart: r.abbauStart,
      tempo: r.tempo,
      karriereEnde: r.karriereEnde,
      gehalt: r.gehalt,
      jahre: r.jahre,
      mwRest: 0,
      mw: r.mw,
      zusatz: 0,
      versatz: r.versatz ?? 0,
      versatzNeu: r.versatzNeu ?? 0,
      grund: r.grund ?? 0,
      grundMittel: r.grundMittel ?? 0,
    };
    s.mwRest = klemme(Math.log(Math.max(0.3, r.mw)) - Math.log(mwModell(s.staerke, s.alter, lueckeVon(s))), -0.5, 0.5);
    return s;
  });
  for (const s of spieler) if (s.klub >= 0) klubs[s.klub]!.kader.push(s);
  const potMittel = mittel(spieler.map((s) => s.potenzial));
  const startStaerken = spieler.map((s) => s.staerke).sort((a, b) => a - b);
  /** Alle Marktwerte neu; relativ: die Stärke zählt nach ihrem Platz in der heutigen Welt, gemessen an der Start-Welt. */
  const neueMarktwerte = () => {
    const heute = regeln.mwRelativ ? spieler.map((s) => s.staerke).sort((a, b) => a - b) : null;
    for (const s of spieler) {
      let x = s.staerke;
      if (heute) {
        let lo = 0;
        let hi = heute.length;
        while (lo < hi) {
          const m = (lo + hi) >> 1;
          if (heute[m]! < s.staerke) lo = m + 1;
          else hi = m;
        }
        x = startStaerken[Math.min(startStaerken.length - 1, lo)]!;
      }
      s.mw = klemme(mwModell(x, s.alter, lueckeVon(s)) * Math.exp(s.mwRest), 0.5, 250);
    }
  };

  const ligen = LAENDER.flatMap((land) => ([1, 2] as const).map((liga) => ({ land, liga, id: `${land}${liga}` })));
  const klubsIn = (land: Land, liga: 1 | 2) => klubs.filter((k) => k.land === land && k.liga === liga);

  /** Feste Einnahmen je Klub bei Weltfaktor 1, Ligamitte. */
  const festMitte = (land: Land, liga: 1 | 2): number => {
    let l1: number;
    let l2: number;
    if (land === "OLY") [l1, l2] = regeln.olyFest;
    else {
      // Messlauf 7: 48 bzw. 24 C je TV-Vielfachem plus 24 bzw. 12 C Sponsoren; Referenz TV 3,3 / 2,0 / 0,55 / 0,3.
      l1 = regeln.tvVielfaches[land] * 48 + 24;
      l2 = regeln.tvVielfaches[land] * 24 + 12;
    }
    const v = regeln.liga2Anteil[land];
    if (v != null) {
      const gesamt = l1 + l2;
      l1 = gesamt / (1 + v);
      l2 = gesamt - l1;
    }
    return liga === 1 ? l1 : l2;
  };
  /** Feste Einnahmen eines Klubs in dieser Saison: Hälfte gleich, Hälfte nach den Plätzen der letzten fünf Saisons. */
  const festVon = (k: Klub, faktor: number): number => {
    const basisWert = festMitte(k.land, k.liga);
    let anteil = 1;
    if (k.raenge.length) {
      const gewichte = [5, 4, 3, 2, 1];
      let s = 0;
      let g = 0;
      k.raenge.slice(-5).reverse().forEach((r, i) => {
        s += (1.6 - (1.2 * (r - 1)) / 19) * gewichte[i]!;
        g += gewichte[i]!;
      });
      anteil = 1 - regeln.tabellenAnteil + regeln.tabellenAnteil * (s / g);
    }
    return basisWert * anteil * faktor;
  };
  const extraVon = (k: Klub, faktor: number): number => {
    const bau = k.land === "OLY" ? regeln.bauErtrag * k.bau : 0;
    if (k.land === "OLY") return regeln.olyExtra[k.liga - 1]! * (1 + 0.7 * (faktor - 1)) + bau;
    return (k.liga === 1 ? 16 : 13.6) * (1 + 0.7 * (faktor - 1));
  };
  const gehaltSumme = (k: Klub) => summe(k.kader, (s) => s.gehalt);

  const entferne = (s: Spieler) => {
    if (s.klub >= 0) {
      const kader = klubs[s.klub]!.kader;
      const i = kader.indexOf(s);
      if (i >= 0) kader.splice(i, 1);
    }
    s.klub = -1;
    s.gehalt = 0;
    s.jahre = 0;
  };
  let faktor = 1;
  const laufzeitFuer = (s: Spieler, k: Klub): number => {
    const rang = [...k.kader].sort((a, b) => b.staerke - a.staerke).indexOf(s);
    const traeger = rang >= 0 ? rang < 6 : s.staerke > median(k.kader.map((x) => x.staerke));
    if (s.alter >= 34) return 1;
    if (traeger) return 3 + Math.floor(u() * (regeln.langLaufzeit - 2));
    return 1 + Math.floor(u() * 2) + (s.alter <= 23 && u() < 0.5 ? 1 : 0);
  };
  const neuesGehalt = (s: Spieler, land: Land, jahre: number) => {
    const lang = jahre >= 4 ? 1 - regeln.langRabatt : 1;
    return gehaltFuer(s.mw, land) * regeln.lohnFaktor * (land === "BRU" || land === "VES" ? regeln.lohnKleinFaktor : 1) * (1 + 0.5 * (faktor - 1)) * lang * Math.exp(0.1 * normal());
  };
  const verpflichte = (k: Klub, s: Spieler, handgeldPerzentil: number | null) => {
    entferne(s);
    s.klub = k.nr;
    k.kader.push(s);
    s.jahre = laufzeitFuer(s, k);
    s.gehalt = neuesGehalt(s, k.land, s.jahre);
    if (handgeldPerzentil != null) {
      const h = berechneHandgeld({ perzentil: handgeldPerzentil, jahresgehalt: s.gehalt, laufzeit: s.jahre }).betrag;
      k.kasse -= h;
      fluss.handgeld += h;
    }
  };

  const ruecklage = (k: Klub) => 0.2 * gehaltSumme(k);
  const deckelVon = (k: Klub) => (k.land === "OLY" ? regeln.gehaltDeckel : regeln.auslandDeckel);
  /** Was ein Klub für einen neuen Spieler ausgeben darf (Ablöse plus Jahresgehalt). */
  const darfKaufen = (k: Klub, abloese: number, gehalt: number): boolean => {
    const fest = festVon(k, faktor);
    const summeNeu = gehaltSumme(k) + gehalt;
    const deckel = deckelVon(k);
    if (deckel != null) return summeNeu <= fest * deckel && k.kasse - abloese >= ruecklage(k) * 0.5;
    // Jahresregel: was über die festen Einnahmen hinausgeht, und die Ablöse, muss aus Geld über der Notreserve kommen.
    const ueber = Math.max(0, summeNeu - fest - extraVon(k, faktor) * 0.5);
    return abloese + Math.min(gehalt, ueber) <= Math.max(0, k.kasse - ruecklage(k));
  };

  const perzentile = () => {
    const werte = spieler.map((s) => s.mw).sort((a, b) => a - b);
    return (mw: number) => {
      let lo = 0;
      let hi = werte.length;
      while (lo < hi) {
        const m = (lo + hi) >> 1;
        if (werte[m]! < mw) lo = m + 1;
        else hi = m;
      }
      return (lo / werte.length) * 100;
    };
  };

  let wechselMitAbloese = 0;
  let wechselFrei = 0;
  let unsInsAusland = 0;
  let auslandZuUns = 0;
  let abloeseZuUns = 0;
  const leererFluss = (): Fluss => ({ einnahmen: 0, gehalt: 0, handgeld: 0, bau: 0, unterhalt: 0, sonstiges: 0, zinsen: 0, erlass: 0 });
  let fluss = leererFluss();
  const netto = () => summe(klubs, (k) => k.kasse - k.kredit);
  /** Ein Transferfenster: volle und leere Klubs suchen bessere Spieler, erst Vertragslose, dann bei anderen Klubs. */
  const fenster = () => {
    const perz = perzentile();
    const verkauftJe = new Map<number, number>();
    for (let runde = 0; runde < regeln.kaufRunden; runde += 1) {
      // Große Klubs sind für Spieler reizvoller und kommen eher zuerst zum Zug.
      const reihenfolge = klubs.map((k) => ({ k, z: festMitte(k.land, k.liga) + 0.4 * k.kasse + u() * 60 })).sort((a, b) => b.z - a.z);
      const frei = spieler.filter((s) => s.klub < 0 && s.alter >= 17).sort((a, b) => b.staerke - a.staerke);
      for (const { k } of reihenfolge) {
        const kader = [...k.kader].sort((a, b) => b.staerke - a.staerke);
        const schwelle = kader.length >= 14 ? (kader[Math.min(kader.length - 1, 9)]?.staerke ?? 0) + 1.5 * skala : 0;
        // Vertragslose (keine Ablöse): beim Auffüllen unter Wunschgröße.
        const freierIdx = frei.findIndex((s) => s.klub < 0 && s.staerke > schwelle && (darfKaufen(k, 0, gehaltFuer(s.mw, k.land)) || (k.land === "OLY" && kader.length < 13 && k.kasse > ruecklage(k))) && u() < 0.6);
        if (freierIdx >= 0 && kader.length < 16) {
          const s = frei[freierIdx]!;
          verpflichte(k, s, perz(s.mw));
          wechselFrei += 1;
          continue;
        }
        if (u() >= regeln.kaufLust) continue;
        // Kauf bei einem anderen Klub: aus einer Stichprobe der beste bezahlbare, der besser ist als die Mitte des Kaders.
        const ziel = kader[Math.min(kader.length - 1, 5)]?.staerke ?? 0;
        const minBesser = kader.length >= 14 ? ziel - 2 * skala : schwelle;
        const jagt = k.land !== "OLY" ? regeln.auslandBieten : null;
        const unsere = jagt ? spieler.filter((s) => s.klub >= 0 && klubs[s.klub]!.land === "OLY" && s.staerke > minBesser) : [];
        let beste: { s: Spieler; preis: number } | null = null;
        for (let i = 0; i < 60; i += 1) {
          const beiUns = jagt != null && unsere.length > 0 && u() < jagt.anteilUns;
          const s = beiUns ? unsere[Math.floor(u() * unsere.length)]! : spieler[Math.floor(u() * spieler.length)]!;
          if (s.klub < 0 || s.klub === k.nr || s.staerke <= minBesser || (beste && s.staerke <= beste.s.staerke)) continue;
          const ab = klubs[s.klub]!;
          if (ab.kader.length <= MINDESTKADER || (verkauftJe.get(ab.nr) ?? 0) >= 3) continue;
          const stammRang = ab.kader.filter((x) => x.staerke > s.staerke).length;
          const richtpreis = abloeseKern({ marktwert: s.mw, bracketFaktor: 1, restSaisons: Math.max(0.5, s.jahre - 0.5), jahresgehalt: s.gehalt }).richtpreis;
          // Stammspieler gibt ein Klub nur gegen Aufschlag her, Klubs in Not auch ohne.
          const verlangt = richtpreis * (stammRang < 3 ? 1.3 : stammRang < 6 ? 1.12 : 1) * (ab.kredit > 0 || ab.kasse < 0 ? 0.85 : 1);
          const greiftUns = jagt != null && ab.land === "OLY";
          const bietet = greiftUns
            ? richtpreis * (1 + jagt!.bis * u())
            : richtpreis * (1 + (regeln.ueberbieten - 1) * u() + (regeln.ueberbieten - 1) * (k.kasse > 2 * gehaltSumme(k) ? 1 : 0));
          // Wer unsere Spieler jagt, zahlt sein Gebot (auch über Wert), sonst gilt die Forderung.
          const preis = greiftUns ? bietet : verlangt;
          if (bietet < verlangt || !darfKaufen(k, preis, gehaltFuer(s.mw, k.land))) continue;
          beste = { s, preis };
        }
        if (!beste) continue;
        const ab = klubs[beste.s.klub]!;
        ab.kasse += beste.preis;
        k.kasse -= beste.preis;
        if (ab.land === "OLY" && k.land !== "OLY") {
          unsInsAusland += 1;
          abloeseZuUns += beste.preis;
        } else if (ab.land !== "OLY" && k.land === "OLY") {
          auslandZuUns += 1;
          abloeseZuUns -= beste.preis;
        }
        verkauftJe.set(ab.nr, (verkauftJe.get(ab.nr) ?? 0) + 1);
        verpflichte(k, beste.s, perz(beste.s.mw));
        wechselMitAbloese += 1;
        // Volle Kader geben den Schwächsten wieder ab (vertragslos, ohne Abfindung).
        while (k.kader.length > 16) entferne(k.kader.reduce((a, b) => (a.staerke < b.staerke ? a : b)));
      }
    }
  };

  /** Niemand unter dem Mindestkader: die besten bezahlbaren Vertragslosen, notfalls auf Kredit. */
  const fuelleAuf = () => {
    const frei = spieler.filter((s) => s.klub < 0).sort((a, b) => b.staerke - a.staerke);
    let runde = true;
    while (runde) {
      runde = false;
      for (const k of klubs) {
        if (k.kader.length >= MINDESTKADER) continue;
        const grenze = gehaltSumme(k) < festVon(k, faktor) ? Infinity : 12;
        const i = frei.findIndex((s) => s.klub < 0 && s.mw <= grenze);
        const s = i >= 0 ? frei[i]! : frei.find((x) => x.klub < 0);
        if (!s) continue;
        verpflichte(k, s, null);
        wechselFrei += 1;
        runde = true;
      }
    }
  };

  const ergebnis: Lauf = { seed, regeln: regeln.name, saisons: [], meisterFolge: Object.fromEntries(ligen.map((l) => [l.id, []])) };

  for (let saison = 1; saison <= saisons; saison += 1) {
    faktor = regeln.faktoren[saison - 1] ?? Math.round((0.82 + 0.42 * wetter()) * 100) / 100;
    wechselMitAbloese = 0;
    wechselFrei = 0;
    unsInsAusland = 0;
    auslandZuUns = 0;
    abloeseZuUns = 0;
    let pleiten = 0;
    let neueKredite = 0;
    fluss = leererFluss();
    const nettoVorher = netto();
    if (saison > 1) {
      fenster();
      fuelleAuf();
    }

    // Tabelle
    const rang = new Map<number, number>();
    for (const l of ligen) {
      const t = klubsIn(l.land, l.liga)
        .map((k) => ({ k, p: mittel([...k.kader].sort((a, b) => b.staerke - a.staerke).slice(0, 6).map((s) => s.staerke)) + regeln.tabellenZufall * skala * normal() }))
        .sort((a, b) => b.p - a.p);
      t.forEach((x, i) => rang.set(x.k.nr, i + 1));
      t[0]!.k.meister += 1;
      ergebnis.meisterFolge[l.id]!.push(t[0]!.k.nr);
    }

    // Geld der Saison
    const festWert = new Map<number, number>();
    for (const k of klubs) {
      const fest = festVon(k, faktor);
      festWert.set(k.nr, fest);
      // Ausbau, den ein Klub nicht unterhalten kann, wird stillgelegt.
      while (k.bau > 0 && ausbauUnterhalt(k.bau) > Math.max(0, k.kasse)) k.bau -= 1;
      k.kasse += fest * (1 - regeln.nebenkosten[k.land]) + extraVon(k, faktor) - gehaltSumme(k) - ausbauUnterhalt(k.bau);
      fluss.einnahmen += fest + extraVon(k, faktor);
      fluss.sonstiges += fest * regeln.nebenkosten[k.land];
      fluss.gehalt += gehaltSumme(k);
      fluss.unterhalt += ausbauUnterhalt(k.bau);
    }
    for (const l of ligen) {
      const t = klubsIn(l.land, l.liga);
      const m = median(t.map(gehaltSumme));
      const apron = computeApronSettlement({
        lines: { line1: regeln.apron[0] * m, line2: regeln.apron[1] * m },
        salaryFactor: faktor,
        teams: t.map((k) => ({ teamId: k.id, salary: gehaltSumme(k), rankShare: festWert.get(k.nr)! * 0.5 }) as any),
      });
      for (const row of apron.rows ?? (apron as any).teams) {
        const k = t.find((x) => x.id === row.teamId)!;
        k.kasse += row.nettoDelta;
      }
    }
    for (const k of klubs) {
      if (k.kredit > 0) {
        const rate = k.kredit / 3 + k.kredit * 0.08;
        fluss.zinsen += k.kredit * 0.08;
        k.kredit -= k.kredit / 3;
        k.kasse -= rate;
        if (k.kredit < 0.5) {
          fluss.erlass += k.kredit;
          k.kredit = 0;
        }
      }
      if (k.kasse < 0) {
        k.kredit += -k.kasse;
        k.kasse = 0;
        neueKredite += 1;
      }
      if (k.kredit > 1.0 * festWert.get(k.nr)!) {
        // Pleite: Schulden weg, die teuersten Spieler gehen.
        pleiten += 1;
        fluss.erlass += k.kredit;
        k.kredit = 0;
        [...k.kader].sort((a, b) => b.gehalt - a.gehalt).slice(0, 4).forEach(entferne);
      }
    }

    // Zahlen der Saison festhalten (vor Entwicklung und Vertragsende, wie "Saisonende" in Messlauf 7)
    const werte: Record<string, LigaWert> = {};
    for (const l of ligen) {
      const t = klubsIn(l.land, l.liga);
      const staerken = t.flatMap((k) => k.kader.map((s) => spielSkala(s.staerke)));
      const gehalt = mittel(t.map(gehaltSumme));
      const fest = mittel(t.map((k) => festWert.get(k.nr)!));
      werte[l.id] = {
        kasse: mittel(t.map((k) => k.kasse)),
        kredit: mittel(t.map((k) => k.kredit)),
        gehalt,
        fest,
        gehaltZuFest: (100 * gehalt) / fest,
        kader: mittel(t.map((k) => k.kader.length)),
        kaderMin: Math.min(...t.map((k) => k.kader.length)),
        mw: mittel(t.map((k) => summe(k.kader, (s) => s.mw))),
        staerke: mittel(t.map((k) => mittel([...k.kader].sort((a, b) => b.staerke - a.staerke).slice(0, 6).map((s) => spielSkala(s.staerke))))),
        spitze: mittel([...staerken].sort((a, b) => b - a).slice(0, 10)),
        imKredit: t.filter((k) => k.kredit > 0).length,
        bau: mittel(t.map((k) => k.bau)),
        meister: 0,
      };
    }

    // Entwicklung, Alter, Karriereende
    let deltaSumme = 0;
    let deltaZahl = 0;
    const rangImKader = new Map<string, number>();
    for (const k of klubs) [...k.kader].sort((a, b) => b.staerke - a.staerke).forEach((s, i) => rangImKader.set(s.id, i));
    const QUOTE = [0.78, 0.72, 0.71, 0.7, 0.6, 0.59, 0.59, 0.58, 0.57, 0.5, 0.46, 0.45, 0.33, 0.3, 0.25, 0.1];
    for (const s of spieler) {
      const luecke = lueckeVon(s);
      let netto =
        entfaltungSaisonNetto({ alter: s.alter, entwicklung: s.entwicklung, verlauf: s.verlauf, luecke, potenzial: s.potenzial, stufe: "neu8" }) *
        (s.klub >= 0 ? einsatzFaktor(QUOTE[Math.min(15, rangImKader.get(s.id) ?? 15)]!) : 1);
      const z = normal();
      const brutto = netto + 0.3 + 0.5 * luecke + 5.5 * z * (1 + 1.5 * Math.max(0, Math.abs(z) - 1));
      if (rein) {
        // Ankommender Anteil und weiche Tempogrenze der Kurve (#2950); "Schnitt" ist wie im Spiel der Gesamtwert.
        const ziel = wachstumsZiel({ schnitt: s.staerke + s.versatz, alter: s.alter, grund: s.grund, talent: s.entwicklung, potenzial: s.potenzial, skala });
        netto = brutto <= 0 ? brutto : kurvenWeich(brutto * regeln.trainingsMenge, ziel);
      } else {
        const start = bremseStart(s.alter, luecke, regeln.bremse);
        netto = brutto <= 0 ? brutto : brutto <= start ? brutto : start + start * (Math.sqrt(1 + (2 * (brutto - start)) / start) - 1);
      }
      const abbau = altersAbbauSaisonNetto({
        alter: s.alter,
        abbauStart: s.abbauStart,
        karriereEnde: s.karriereEnde + s.zusatz,
        tempo: s.tempo,
        gesamtwert: alterWert(s),
        streuung: altersAbbauStreuung(u()),
        stufe: "neu8",
      });
      const vorher = s.staerke;
      let neu = rein ? s.staerke + ((netto - abbau) * skala) / 12 : s.staerke + (netto - abbau) / NETTO_JE_GESAMTWERT;
      if (!rein && neu > vorher) neu = Math.min(neu, Math.max(vorher, s.potenzial));
      s.staerke = klemme(neu, rein ? 5 : 10, staerkeGrenze);
      s.alter += 1;
      if (s.alter <= s.karriereEnde + s.zusatz) {
        deltaSumme += (s.staerke - vorher) * NETTO_JE_GESAMTWERT;
        deltaZahl += 1;
      }
    }
    for (const s of spieler) {
      if (s.alter <= s.karriereEnde + s.zusatz) continue;
      const chance = weiterChance({ zusatzJahre: s.zusatz, verlauf: s.verlauf, ehrgeiz: 50, professionalitaet: 50, verletzt: false, teamDrittel: null });
      if (u() < chance) {
        s.zusatz += 1;
        continue;
      }
      // Wiedergeburt
      entferne(s);
      const wunder = u() < (rein ? 0.03 : 0.004);
      s.potenzial = wunder ? 90 + 9 * u() : klemme(s.potenzial + 0.5 * (potMittel - s.potenzial) + 10 * (2 * u() - 1), 35, 95);
      const anteil = regeln.wiedergeburtStart[0] + (regeln.wiedergeburtStart[1] - regeln.wiedergeburtStart[0]) * u();
      s.staerke = (rein ? s.grundMittel : s.potenzial) * anteil;
      if (rein) s.versatz = s.versatzNeu;
      const l = ziehVerdeckterVerlauf(u);
      s.entwicklung = l.entwicklung;
      s.verlauf = l.verlauf;
      s.abbauStart = l.abbauStart;
      s.tempo = l.tempo;
      s.karriereEnde = l.karriereRoh;
      s.alter = 18;
      s.zusatz = 0;
      s.mwRest = 0.15 * normal();
    }
    neueMarktwerte();

    // Verträge: auslaufende verlängern oder ziehen lassen
    for (const k of klubs) {
      const kader = [...k.kader].sort((a, b) => b.staerke - a.staerke);
      kader.forEach((s, i) => {
        if (s.klub !== k.nr) return;
        s.jahre -= 1;
        if (s.jahre > 0) return;
        const jahre = laufzeitFuer(s, k);
        const gehalt = neuesGehalt(s, k.land, jahre);
        const rest = gehaltSumme(k) - s.gehalt + gehalt;
        const fest = festVon(k, faktor);
        const deckel = deckelVon(k);
        const leisten = deckel != null ? rest <= fest * deckel * (k.land === "OLY" ? 1 : 1.05) + (k.land === "OLY" ? Math.max(0, k.kasse) * 0.3 : 0) : rest <= fest * 1.15 + Math.max(0, k.kasse) * 0.3;
        const ruecklageOk = !regeln.verlaengernBrauchtRuecklage || k.kasse >= 0.2 * rest;
        const noetig = k.kader.length <= MINDESTKADER && !regeln.verlaengernBrauchtRuecklage;
        const will = i < 15 && u() < 0.93;
        if ((will && leisten && ruecklageOk) || noetig) {
          s.jahre = jahre;
          s.gehalt = gehalt;
        } else entferne(s);
      });
    }
    fenster();
    fuelleAuf();

    // Gebäude
    for (const k of klubs) {
      const gehaelter = gehaltSumme(k);
      if (regeln.bau === "keins") continue;
      if (regeln.bau === "alt") {
        if (k.land !== "OLY" || k.kader.length < 12) continue;
        // Messlauf 7: unsere Klubs verbauten rund 25 bis 35 C je Saison.
        let budget = 40 * u() + 15;
        while (k.bau < AUSBAU_STUFEN.length && AUSBAU_STUFEN[k.bau]![0] <= budget && k.kasse - AUSBAU_STUFEN[k.bau]![0] > 0.25 * gehaelter) {
          budget -= AUSBAU_STUFEN[k.bau]![0];
          fluss.bau += AUSBAU_STUFEN[k.bau]![0];
          k.kasse -= AUSBAU_STUFEN[k.bau]![0];
          k.bau += 1;
        }
        continue;
      }
      if (k.kader.length < 12) continue;
      const puffer = Math.max(ruecklage(k), 25, 0.5 * gehaelter);
      const offen = Math.max(0, 14 - k.kader.length) * (gehaelter / Math.max(1, k.kader.length));
      const auslaufend = 0.25 * summe(k.kader.filter((x) => x.jahre <= 1), (x) => x.gehalt);
      let baugeld = (k.land === "OLY" ? 1 : 0.5) * Math.max(0, k.kasse - puffer - offen - auslaufend);
      while (k.bau < AUSBAU_STUFEN.length && AUSBAU_STUFEN[k.bau]![0] <= baugeld) {
        baugeld -= AUSBAU_STUFEN[k.bau]![0];
        fluss.bau += AUSBAU_STUFEN[k.bau]![0];
        k.kasse -= AUSBAU_STUFEN[k.bau]![0];
        k.bau += 1;
      }
    }
    // Wer Schulden hat, baut ab.
    for (const k of klubs) if (k.kredit > 0 && k.bau > 0 && u() < 0.5) k.bau -= 1;

    // Auf- und Abstieg bei uns (3 rauf, 3 runter)
    const oben = klubsIn("OLY", 1).sort((a, b) => rang.get(a.nr)! - rang.get(b.nr)!);
    const unten = klubsIn("OLY", 2).sort((a, b) => rang.get(a.nr)! - rang.get(b.nr)!);
    for (const k of klubs) k.raenge.push(rang.get(k.nr)!);
    for (const k of oben.slice(-3)) k.liga = 2;
    for (const k of unten.slice(0, 3)) k.liga = 1;

    const alle = spieler.filter((s) => s.klub >= 0).map((s) => spielSkala(s.staerke)).sort((a, b) => b - a);
    ergebnis.saisons.push({
      saison,
      faktor,
      ligen: werte,
      weltGeld: summe(klubs, (k) => k.kasse),
      weltKredit: summe(klubs, (k) => k.kredit),
      wechselMitAbloese,
      wechselFrei,
      pleiten,
      neueKredite,
      entwicklung: deltaZahl ? deltaSumme / deltaZahl : 0,
      staerkeWelt: mittel(spieler.map((s) => spielSkala(s.staerke))),
      spitzeWelt: mittel(alle.slice(0, 50)),
      mwSumme: summe(spieler, (s) => s.mw),
      hoechster: Math.max(...spieler.map((s) => s.staerke)),
      ab70: spieler.filter((s) => s.staerke >= 70).length,
      ab75: spieler.filter((s) => s.staerke >= 75).length,
      ueber80: spieler.filter((s) => s.staerke > 80).length,
      unsInsAusland,
      auslandZuUns,
      abloeseZuUns,
      fluss,
      rest: netto() - nettoVorher - (fluss.einnahmen - fluss.gehalt - fluss.handgeld - fluss.bau - fluss.unterhalt - fluss.sonstiges - fluss.zinsen + fluss.erlass),
    });
  }
  return ergebnis;
}

/** Wachstumsbremse: ab hier wird der Zuwachs gedämpft. Alt: 36/27/18, neu (#2950): 7/6/5 plus Lücke über 15. */
function bremseStart(alter: number, luecke: number, art: "alt" | "neu"): number {
  if (art === "alt") return alter <= 21 ? 36 : alter <= 23 ? 27 : 18;
  const jeLuecke = alter <= 21 ? 1 : alter <= 23 ? 0.8 : alter <= 26 ? 0.5 : 0;
  return (alter <= 21 ? 7 : alter <= 23 ? 6 : 5) + jeLuecke * Math.max(0, luecke - 15);
}
