import type { CmPrice } from "../market/catalog";
import { CONDITION_FACTOR, type CardCondition } from "../market/condition";
import { computeMarketTargetRange, contributionMarginForPrice, type ShopVolume } from "../pricing/costEngine";
import type { CostSettingsValues } from "../pricing/costSettings";
import { roundToStep99 } from "../pricing/dynamicVk";

/**
 * Neue Karten einstellen (Chris 14.12.2026: „dass ich direkt mit einem guten Verkaufspreis starten kann“). Reine Rechnung für
 * `/api/einstellen`: Titel nach Chris' Muster, Marktwert und Preisspanne GENAU wie im Sortiment (Marktwert aus Trend, Ø 1, Ø 7, Ø 30,
 * Zustandsabschlag, EK doppelt; Spanne 25–33 % Deckungsbeitrag mit Marktdeckel; Umsatzsteuer-Regel 2027), Einstiegspreis auf x,99.
 * Anleitung für den Agenten: docs/enterich-cards/KARTEN_EINSTELLEN.md.
 */

export type Auflage = "1st" | "Unlimited" | "Limitiert";

/** Kürzel für den Titel, wenn er über 80 Zeichen kommt (aus Chris' Angebotstiteln). */
const KURZ: Record<string, string> = {
  "Platinum Secret Rare": "Platinum SecR",
  "Quarter Century Secret Rare": "QCSCR",
  "Prismatic Collector's Rare": "PMCR",
  "Prismatic Secret Rare": "PMSCR",
  "Prismatic Ultimate Rare": "PMUR",
  "Starlight Rare": "StR",
  "Secret Rare": "SecR",
  "Ultra Rare": "UR",
  "Super Rare": "SR",
  "Ultimate Rare": "UtR",
  "Collector's Rare": "CR",
  "Ghost Rare": "GR",
  "Gold Rare": "GR",
  "Premium Gold Rare": "PGR",
  "Gold Secret Rare": "GSCR",
};

const AUFLAGE_TEXT: Record<Auflage, string> = { "1st": "1st", Unlimited: "Unlimited", Limitiert: "Limitierte Auflage" };
export const TITEL_MAX = 80;

/**
 * Titel nach Chris' Muster: `[3x ]Yu-Gi-Oh! <CODE> <Name> <Seltenheit> <Zustand> <Auflage>`, höchstens 80 Zeichen.
 * Zu lang: erst die Seltenheit kürzen, dann „Yu-Gi-Oh!“ weglassen, dann die Auflage kürzen, zuletzt den Namen kürzen.
 */
export function baueTitel(p: { code: string; name: string; seltenheit: string; zustand: CardCondition; auflage: Auflage; pack: number }): string {
  const pack = p.pack > 1 ? `${p.pack}x ` : "";
  // Quarter Century Secret Rare schreibt Chris immer „25th QCSCR“ (z. B. „RA03-DE266 Palladiumorakel Mahad 25th QCSCR NM 1st“).
  const sel = (kurz: boolean) => (p.seltenheit === "Quarter Century Secret Rare" ? "25th QCSCR" : kurz ? KURZ[p.seltenheit] ?? p.seltenheit : p.seltenheit);
  const auflage = (kurz: boolean) => (kurz && p.auflage === "Limitiert" ? "Limited" : AUFLAGE_TEXT[p.auflage]);
  const bau = (marke: boolean, kurzSel: boolean, kurzAufl: boolean, name: string) =>
    `${pack}${marke ? "Yu-Gi-Oh! " : ""}${p.code.toUpperCase()} ${name} ${sel(kurzSel)} ${p.zustand} ${auflage(kurzAufl)}`.replace(/\s+/g, " ").trim();
  for (const [marke, kurzSel, kurzAufl] of [
    [true, false, false],
    [true, true, false],
    [false, true, false],
    [false, true, true],
  ] as const) {
    const t = bau(marke, kurzSel, kurzAufl, p.name);
    if (t.length <= TITEL_MAX) return t;
  }
  const ohneName = bau(false, true, true, "").length;
  return bau(false, true, true, p.name.slice(0, Math.max(10, TITEL_MAX - ohneName - 1)).trim());
}

export interface Preisvorschlag {
  /** Cardmarket-Preisführer (je Karte, NM): Trend, Ø 1/7/30 Tage, „ab“ (nur zur Info, zählt nicht im Marktwert seit 09.12.2026). */
  cm: { trend: number | null; avg1: number | null; avg7: number | null; avg30: number | null; ab: number | null };
  /** Marktwert der Verkaufseinheit (Pack × Karte × Zustandsfaktor, EK doppelt, falls angegeben), wie im Sortiment. */
  marktwert: number;
  /** EK, mit dem gerechnet wurde: angegeben, sonst Nachkauf zum Marktwert, höchstens 25 €. */
  ekRechnung: number;
  spanne: { min: number; opt: number; marktdeckel: boolean; margeErreichbar: boolean };
  /** Startpreis: untere Hälfte der Spanne, x,99 in 1-€-Schritten, mindestens 4,99 €. */
  einstieg: number;
  /** Deckungsbeitrags-Marge beim Einstieg (dieselbe Rechnung wie im Sortiment). */
  marge: number;
  /** Gewinn je Verkaufseinheit vor Fixkosten beim Einstieg (wie die Spalte „Marge Nachkauf“ in LEC). */
  gewinn: number;
}

const r2 = (n: number) => Math.round(n * 100) / 100;

/** EK, mit dem Chris teure Karten ohne bekannten EK rechnet (Einmalverkauf, kein Nachkauf zum Marktwert). */
export const TEUER_EK = 25;

/** Marktwert aus dem Preisführer wie `marketValueOf`: Mittel aus Trend, Ø 1, Ø 7, Ø 30 (je × Pack × Zustand), EK doppelt. */
export function marktwertVon(price: CmPrice, pack: number, zustand: CardCondition, ek: number | null): number | null {
  const f = CONDITION_FACTOR[zustand] * Math.max(1, pack);
  const parts = [price.trend, price.avg1, price.avg7, price.avg30].filter((v): v is number => v != null && v > 0).map((v) => v * f);
  if (parts.length === 0) return null;
  if (ek != null && ek > 0) parts.push(ek, ek);
  return parts.reduce((s, v) => s + v, 0) / parts.length;
}

/** Einstieg: ein Viertel in die Spanne (untere Hälfte), auf x,99 abgerundet; liegt das unter dem Minimum, auf x,99 aufgerundet. */
export function einstiegAus(min: number, opt: number): number {
  const ziel = min + (opt - min) * 0.25;
  const ab = roundToStep99(ziel, "down");
  return ab + 1e-9 >= min ? ab : roundToStep99(min, "up");
}

export function preisVorschlag(
  price: CmPrice,
  o: { pack: number; zustand: CardCondition; ek: number | null },
  settings: CostSettingsValues,
  shop: ShopVolume | null,
): Preisvorschlag | null {
  const marktwert = marktwertVon(price, o.pack, o.zustand, o.ek);
  if (marktwert === null) return null;
  const kind = o.pack > 1 ? "pack" : "single";
  // Ohne EK: Nachkauf zum Marktwert; teure Karten (ab 25 €) werden nie nachgekauft, dort rechnet Chris mit EK 25 € (13.11.2026).
  const ekRechnung = o.ek != null && o.ek > 0 ? o.ek : Math.min(marktwert, TEUER_EK);
  const t = computeMarketTargetRange(marktwert, { kind, packSize: o.pack, shop }, settings);
  const einstieg = einstiegAus(t.min, Math.max(t.opt, t.min));
  const input = { ek: ekRechnung, kind, packSize: o.pack, shop } as const;
  const marge = contributionMarginForPrice(einstieg, input, settings.adFeeRate, settings);
  const u = settings.umsatzsteuer;
  const gewinn = marge * einstieg * (u ? 1 / (1 + u.satz) : 1);
  return {
    cm: { trend: price.trend, avg1: price.avg1, avg7: price.avg7, avg30: price.avg30, ab: price.low },
    marktwert: r2(marktwert),
    ekRechnung: r2(ekRechnung),
    spanne: { min: r2(t.min), opt: r2(t.opt), marktdeckel: t.capped, margeErreichbar: t.marginReachable },
    einstieg,
    marge: Math.round(marge * 1000) / 1000,
    gewinn: r2(gewinn),
  };
}


/** Marge und Gewinn bei einem anderen Preis als dem Vorschlag (Chris ändert den Preis auf der Seite): gleiche Rechnung wie `preisVorschlag`. */
export function margeBeiPreis(
  verkaufspreis: number,
  o: { pack: number; ekRechnung: number },
  settings: CostSettingsValues,
  shop: ShopVolume | null,
): { marge: number; gewinn: number } {
  const kind = o.pack > 1 ? "pack" : "single";
  const marge = contributionMarginForPrice(verkaufspreis, { ek: o.ekRechnung, kind, packSize: o.pack, shop }, settings.adFeeRate, settings);
  const u = settings.umsatzsteuer;
  return { marge: Math.round(marge * 1000) / 1000, gewinn: r2(marge * verkaufspreis * (u ? 1 / (1 + u.satz) : 1)) };
}
