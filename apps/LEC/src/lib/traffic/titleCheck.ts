/**
 * Titelprüfung für den Angebots-Check (P5): welche Merkmale fehlen im eBay-Titel, und wie viele Zeichen sind noch frei?
 * Rein, ohne Datenbank. eBay erlaubt höchstens 80 Zeichen; Chris' Titel folgen dem Muster
 * „Yu-Gi-Oh! RA04-DE050 Name Ultra Rare NM 1st“. Sprache steht dort nur im Set-Code („-DE“), ein eigenes „Deutsch“ fehlt meist.
 */
import { rarityFromTitle } from "../market/rarity";

export const EBAY_TITLE_MAX = 80;
/** Ab so vielen freien Zeichen lohnt es sich, „Deutsch“ nachzutragen (mit Leerzeichen 8 Zeichen). */
export const DEUTSCH_MIN_FREE = 8;

export type TitleFeature = "setcode" | "seltenheit" | "sprache" | "zustand" | "auflage";

export const TITLE_FEATURE_LABELS: Record<TitleFeature, string> = {
  setcode: "Set-Code",
  seltenheit: "Seltenheit",
  sprache: "Sprache (Deutsch)",
  zustand: "Zustand",
  auflage: "Auflage",
};

export interface TitleCheck {
  length: number;
  /** Freie Zeichen bis 80 (nie negativ). */
  free: number;
  /** Titel länger als 80 Zeichen. */
  tooLong: boolean;
  /** Fehlende Merkmale in fester Reihenfolge. */
  missing: TitleFeature[];
  /** Gleiche Merkmale als Aufzählung („Sprache (Deutsch), Zustand“), leer wenn nichts fehlt. */
  missingText: string;
}

const SET_CODE = /(?<![A-Za-z0-9])[A-Za-z0-9]{2,5}-[A-Za-z]{0,3}\d{2,3}(?![A-Za-z0-9])/;
/** Sprache: „Deutsch“, „German“ oder ein freistehendes „DE“ (nicht der Set-Code-Teil „-DE050“). */
const LANGUAGE = /(?<![A-Za-z0-9-])(deutsch|german|de|ger)(?![A-Za-z0-9])/i;
const CONDITION = /(?<![A-Za-z0-9])(nm|near\s*mint|mint|lp|light\s*played|mp|moderately\s*played|played|hp|heavily\s*played|damaged|gebraucht|neuwertig)(?![A-Za-z0-9])/i;
const EDITION = /(?<![A-Za-z0-9])(1st|1\.\s*auflage|erstauflage|first\s*edition|unlimited|unlimitiert|limited|limitiert)(?![A-Za-z0-9])/i;

/** Enthält der Titel „Deutsch“ als Wort (Test „Deutsch im Titel“)? Nur das ausgeschriebene Wort zählt, nicht „DE“. */
export function hasDeutschWord(title: string): boolean {
  return /(?<![A-Za-z0-9])deutsch(?![A-Za-z0-9])/i.test(title);
}

export function checkTitle(title: string): TitleCheck {
  const t = title.trim();
  const missing: TitleFeature[] = [];
  if (!SET_CODE.test(t)) missing.push("setcode");
  if (!rarityFromTitle(t)) missing.push("seltenheit");
  if (!LANGUAGE.test(t)) missing.push("sprache");
  if (!CONDITION.test(t)) missing.push("zustand");
  if (!EDITION.test(t)) missing.push("auflage");
  return {
    length: t.length,
    free: Math.max(0, EBAY_TITLE_MAX - t.length),
    tooLong: t.length > EBAY_TITLE_MAX,
    missing,
    missingText: missing.map((m) => TITLE_FEATURE_LABELS[m]).join(", "),
  };
}
