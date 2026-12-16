import { sumZeilen, tatsaechlicherSatz, type VergleichZeile } from "./vergleich";
import { addDays } from "./weeks";

/**
 * Auswertung des Ladenhüter-Tests (Chris, 15.12.2026): je Kalenderwoche und Arm (15 % / 20 %) die Summen der Wochenzeilen.
 * Reine Rechnung ohne Datenbank; Laden in `ladenhueterWerbungLoad.ts`.
 */

/** Tag, ab dem die Ladenhüter mehr Werbung bekommen. */
export const TEST_START = "2026-12-15";
/** So viele Wochen vor dem Start zeigt die Seite als Vergleichsbasis. */
export const WOCHEN_VORHER = 8;

export interface WerbeZeile extends VergleichZeile {
  articleId: string;
  /** Montag der Woche, YYYY-MM-DD. */
  weekKey: string;
}

/** vorher = Woche endet vor dem Start, start = Woche mit dem Start mittendrin, seit = Woche beginnt nach dem Start. */
export type WochenPhase = "vorher" | "start" | "seit";

export function wochenPhase(weekKey: string, start: string = TEST_START): WochenPhase {
  if (addDays(weekKey, 6) < start) return "vorher";
  return weekKey <= start ? "start" : "seit";
}

export interface WochenSumme {
  key: string;
  phase: WochenPhase;
  /** Wochen, für die LEC keine Zahlen gespeichert hat (noch nicht abgerufen). */
  keineDaten: boolean;
  /** Artikel der Gruppe mit Zahlen in dieser Woche. */
  artikel: number;
  /** Tatsächlicher Satz (Gebühr ÷ Anzeigenumsatz), sonst Mittel der eingestellten Sätze; null ohne beides. */
  satz: number | null;
  adImpressions: number;
  organicImpressions: number;
  adClicks: number;
  /** Klicks ÷ Anzeigen-Impressions, null ohne Impressions. */
  ctr: number | null;
  adSold: number;
  organicSold: number;
  adFees: number;
}

/** Montage von `von` bis `bis` (beide Montage). */
export function wochenListe(von: string, bis: string): string[] {
  const out: string[] = [];
  for (let k = von; k <= bis; k = addDays(k, 7)) out.push(k);
  return out;
}

/** Montag, ab dem die Seite zeigt: `WOCHEN_VORHER` Wochen vor der Startwoche. */
export const ersteWoche = (startWocheMontag: string, wochen: number = WOCHEN_VORHER): string => addDays(startWocheMontag, -7 * wochen);

/** Summen je Woche für die Zeilen einer Gruppe; `gespeichert` = Wochen, die LEC überhaupt abgerufen hat. */
export function summiereWochen(zeilen: WerbeZeile[], wochen: string[], gespeichert: ReadonlySet<string>): WochenSumme[] {
  const je = new Map<string, WerbeZeile[]>();
  for (const z of zeilen) (je.get(z.weekKey) ?? je.set(z.weekKey, []).get(z.weekKey)!).push(z);
  return wochen.map((key) => {
    const list = je.get(key) ?? [];
    const s = sumZeilen(list);
    const raten = list.map((z) => z.rate).filter((r): r is number => r !== null);
    const satz = list.length === 0 ? null : s.adRevenue > 0 ? tatsaechlicherSatz(s) : raten.length ? raten.reduce((a, b) => a + b, 0) / raten.length : null;
    return {
      key,
      phase: wochenPhase(key),
      keineDaten: !gespeichert.has(key),
      artikel: new Set(list.map((z) => z.articleId)).size,
      satz,
      adImpressions: s.adImpressions,
      organicImpressions: s.organicImpressions,
      adClicks: s.adClicks,
      ctr: s.adImpressions > 0 ? s.adClicks / s.adImpressions : null,
      adSold: s.adSold,
      organicSold: s.organicSold,
      adFees: s.adFees,
    };
  });
}
