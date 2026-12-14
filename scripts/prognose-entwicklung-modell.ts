/**
 * RECHENMODELL FÜR DIE SPIELERENTWICKLUNG (Prognose statt Saisonlauf).
 *
 * Reine Rechnung ohne Spielstand und ohne Datenbank (Aufrufer: `scripts/prognose-entwicklung.ts`, Test `tests/prognose-entwicklung.test.ts`).
 * Doku, Bedienung und Grenzen: `docs/design/prognose-entwicklung.md`.
 *
 * Idee: Ein Messlauf (`scripts/miss-entwicklung.ts`) liefert je Spieler vier Summen über die Saison (Training `sumZ`, positive Leistung `sumPPlus`,
 * negative Leistung `sumPMinus`, Abbau `sumA`). Das Modell nimmt Training, positive Leistung und Abbau als gegeben und rechnet die negative Leistung
 * je Spieltag neu: eine Grundstärke `b` je Spieler wird so geeicht, dass die Regel des Messlaufs genau seine gemessene negative Leistung ergibt;
 * danach läuft dieselbe Grundstärke durch die Regel, die man prüfen will (Schwung nach unten, Bremse nach unten). Das dauert Millisekunden je Spieler.
 */
import { ENTWICKLUNGS_PARAMETER_NEU4 } from "@/lib/training/entwicklung-neu";

/** Eine Entwicklungsregel, soweit das Modell sie kennt (nur die Teile, die den NEGATIVEN Rand bestimmen). */
export type RegelModell = {
  /** Anzeigename. */
  name: string;
  /** Obergrenze des negativen Schwungs (`schwungMaxNegativ`); 0 = Schwung nach unten aus. */
  schwungMaxNegativ: number;
  /** Stärke, Summe und Exponent des Schwungs (`schwungStaerke`, `schwungSumme`, `schwungExponent`). */
  schwungStaerke: number;
  schwungSumme: number;
  schwungExponent: number;
  /** Weiche Bremse nach unten: ab diesem Minus wird negative Leistung UND Abbau mit 1 − x² gebremst, bei `bremseEnde` auf 0. `null` = keine Bremse. */
  bremseStart: number | null;
  bremseEnde: number | null;
  /** Faktor auf den Abbau (Probeschraube, 1 = wie gemessen). */
  abbauFaktor: number;
};

/** Eine Zeile des Messlaufs (`saisons[].zeilen` aus `miss-entwicklung.ts`), nur die vom Modell gelesenen Felder. */
export type MessZeile = {
  sumZ: number;
  sumPPlus: number;
  sumPMinus: number;
  sumA: number;
  /** Gemessenes Netto der Saison (nur für den Vergleich Modell gegen Messung). */
  netto?: number;
};

export type SpielerErgebnis = {
  netto: number;
  training: number;
  leistungPlus: number;
  /** Negativ. */
  leistungMinus: number;
  abbau: number;
};

/** Anzahl Spieltage je Saison (Liga-Standard). */
export const SPIELTAGE_STANDARD = 20;

/**
 * Faktor auf die negative Leistung eines Tages durch den Schwung: nur wenn das bisherige Netto im Minus liegt (gleiches Vorzeichen wie die Leistung);
 * dann 1 + Stärke × min(Obergrenze, (|Netto| / Summe)^Exponent) (wie `schwungFaktor` in `lib/training/entwicklung-neu.ts`).
 */
export function schwungMinus(netto: number, r: RegelModell): number {
  if (netto >= 0 || r.schwungMaxNegativ <= 0) return 1;
  return 1 + r.schwungStaerke * Math.min(r.schwungMaxNegativ, Math.pow(Math.abs(netto) / r.schwungSumme, r.schwungExponent));
}

/** Bremse nach unten (1 = keine Bremse, 0 = am Ende der Bremse): 1 − x² mit x = (Minus − Start) / (Ende − Start). */
export function bremseMinus(netto: number, r: RegelModell): number {
  if (r.bremseStart == null || r.bremseEnde == null || r.bremseStart >= r.bremseEnde) return 1;
  const minus = -netto;
  if (minus <= r.bremseStart) return 1;
  const x = Math.min(1, (minus - r.bremseStart) / (r.bremseEnde - r.bremseStart));
  return Math.max(0, 1 - x * x);
}

/** Eine Saison eines Spielers: `b` = Grundstärke der negativen Leistung je Tag, Training, positive Leistung und Abbau gleichmäßig auf die Tage verteilt. */
export function laufeSaison(b: number, z: MessZeile, regel: RegelModell, tage = SPIELTAGE_STANDARD): SpielerErgebnis {
  const zuwachsJeTag = (z.sumZ + z.sumPPlus) / tage;
  const abbauJeTag = (z.sumA * regel.abbauFaktor) / tage;
  let netto = 0;
  let verlust = 0;
  let abbau = 0;
  for (let k = 0; k < tage; k += 1) {
    const br = bremseMinus(netto, regel);
    const tagesVerlust = b * schwungMinus(netto, regel) * br;
    const tagesAbbau = abbauJeTag * br;
    netto += zuwachsJeTag - tagesAbbau - tagesVerlust;
    verlust += tagesVerlust;
    abbau += tagesAbbau;
  }
  return { netto, training: z.sumZ, leistungPlus: z.sumPPlus, leistungMinus: -verlust, abbau };
}

/** Eicht die Grundstärke `b` eines Spielers, sodass die Regel des Messlaufs seine gemessene negative Leistung trifft (Halbierung, 60 Schritte). */
export function eicheGrundstaerke(z: MessZeile, messRegel: RegelModell, tage = SPIELTAGE_STANDARD): number {
  const ziel = -z.sumPMinus;
  if (!(ziel > 0)) return 0;
  let lo = 0;
  let hi = 10;
  for (let i = 0; i < 60; i += 1) {
    const mitte = (lo + hi) / 2;
    if (-laufeSaison(mitte, z, messRegel, tage).leistungMinus < ziel) lo = mitte;
    else hi = mitte;
  }
  return (lo + hi) / 2;
}

export function perzentil(werte: number[], q: number): number {
  if (!werte.length) return 0;
  const s = [...werte].sort((a, b) => a - b);
  const pos = (s.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.min(lo + 1, s.length - 1);
  return s[lo]! + (s[hi]! - s[lo]!) * (pos - lo);
}

export type Kennzahlen = {
  n: number;
  mittel: number;
  median: number;
  p10: number;
  p90: number;
  minimum: number;
  maximum: number;
  /** Anteile in Prozent. */
  anteilUnterMinus15: number;
  anteilUnterMinus12: number;
  anteilUeberPlus15: number;
  anteilUeberPlus20: number;
  /** Mittel je Spieler: Aufteilung des Nettos. */
  training: number;
  leistungPlus: number;
  leistungMinus: number;
  abbau: number;
};

const mittelwert = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const anteil = (a: number[], f: (v: number) => boolean) => (a.length ? (100 * a.filter(f).length) / a.length : 0);

export function kennzahlen(ergebnisse: SpielerErgebnis[]): Kennzahlen {
  const nettos = ergebnisse.map((e) => e.netto);
  return {
    n: ergebnisse.length,
    mittel: mittelwert(nettos),
    median: perzentil(nettos, 0.5),
    p10: perzentil(nettos, 0.1),
    p90: perzentil(nettos, 0.9),
    minimum: nettos.length ? Math.min(...nettos) : 0,
    maximum: nettos.length ? Math.max(...nettos) : 0,
    anteilUnterMinus15: anteil(nettos, (v) => v < -15),
    anteilUnterMinus12: anteil(nettos, (v) => v < -12),
    anteilUeberPlus15: anteil(nettos, (v) => v > 15),
    anteilUeberPlus20: anteil(nettos, (v) => v > 20),
    training: mittelwert(ergebnisse.map((e) => e.training)),
    leistungPlus: mittelwert(ergebnisse.map((e) => e.leistungPlus)),
    leistungMinus: mittelwert(ergebnisse.map((e) => e.leistungMinus)),
    abbau: mittelwert(ergebnisse.map((e) => e.abbau)),
  };
}

/** Rechnet eine Liga mit einer Regel: Grundstärken einmal eichen (gegen die Regel des Messlaufs), dann durch `regel` laufen lassen. */
export function prognostiziere(zeilen: MessZeile[], messRegel: RegelModell, regel: RegelModell, tage = SPIELTAGE_STANDARD): Kennzahlen {
  return kennzahlen(zeilen.map((z) => laufeSaison(eicheGrundstaerke(z, messRegel, tage), z, regel, tage)));
}

/** Kennzahlen der GEMESSENEN Netto-Werte (zum Vergleich); Aufteilung aus den Summen der Zeilen. */
export function kennzahlenGemessen(zeilen: MessZeile[]): Kennzahlen | null {
  const mit = zeilen.filter((z) => typeof z.netto === "number");
  if (!mit.length) return null;
  return kennzahlen(mit.map((z) => ({ netto: z.netto as number, training: z.sumZ, leistungPlus: z.sumPPlus, leistungMinus: z.sumPMinus, abbau: z.sumA })));
}

const NEU4 = ENTWICKLUNGS_PARAMETER_NEU4;
const schwung = { schwungStaerke: NEU4.schwungStaerke, schwungSumme: NEU4.schwungSumme, schwungExponent: NEU4.schwungExponent };

/**
 * Voreinstellungen. "neu2" bis "neu4" teilen den negativen Teil (Schwung nach unten bis `schwungMaxNegativ`, keine Bremse nach unten).
 * "neu5" (Minus-Bremse, PR #2239): Schwung nach unten aus, weiche Bremse ab Minus 10, null bei 16. Steht hier als Zahl, nicht als Import,
 * weil der Stempel im Code erst mit dem PR liegt; nach dem Merge gegen `ENTWICKLUNGS_PARAMETER_NEU5` abgleichen.
 */
export const REGELN: Record<string, RegelModell> = {
  neu2: { name: "neu2", ...schwung, schwungMaxNegativ: NEU4.schwungMaxNegativ, bremseStart: null, bremseEnde: null, abbauFaktor: 1 },
  neu3: { name: "neu3", ...schwung, schwungMaxNegativ: NEU4.schwungMaxNegativ, bremseStart: null, bremseEnde: null, abbauFaktor: 1 },
  neu4: { name: "neu4", ...schwung, schwungMaxNegativ: NEU4.schwungMaxNegativ, bremseStart: null, bremseEnde: null, abbauFaktor: 1 },
  neu5: { name: "neu5", ...schwung, schwungMaxNegativ: 0, bremseStart: 10, bremseEnde: 16, abbauFaktor: 1 },
};

export function eigeneRegel(text: string): RegelModell {
  const [name, rest = ""] = text.split(":");
  const r: RegelModell = { ...REGELN.neu4!, name: name || "eigene" };
  for (const teil of rest.split(",").filter(Boolean)) {
    const [k, v] = teil.split("=");
    const zahl = Number(v);
    if (!Number.isFinite(zahl)) throw new Error(`--eigene: "${teil}" ist keine Zahl`);
    if (k === "smax") r.schwungMaxNegativ = zahl;
    else if (k === "start") r.bremseStart = zahl;
    else if (k === "ende") r.bremseEnde = zahl;
    else if (k === "staerke") r.schwungStaerke = zahl;
    else if (k === "summe") r.schwungSumme = zahl;
    else if (k === "exponent") r.schwungExponent = zahl;
    else if (k === "abbau") r.abbauFaktor = zahl;
    else throw new Error(`--eigene: unbekannter Schalter "${k}" (smax, start, ende, staerke, summe, exponent, abbau)`);
  }
  return r;
}

