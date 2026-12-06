import { PRICE_FLOOR } from "../pricing/costEngine";
import { istLadenhueter } from "./ladenhueter";

/**
 * Abverkauf der Ladenhüter im 1. Quartal 2027 (Plan P6): Karten mit Bestand, die laut der EINEN Ladenhüter-Definition (`ladenhueter.ts`: nie verkauft und
 * seit mindestens 365 Tagen gelistet, oder letzter Verkauf vor über 365 Tagen) Ladenhüter sind, mit dem Geld, das im Regal steckt, und einem Vorschlag je Karte. Das frei werdende Geld fließt in die Nachbestell-Liste.
 */
export const CLEARANCE = {
  /** Unter diesem Marktwert (€) lohnt keine Einzelaktion mehr: Karten bündeln. */
  bundleBelowMarket: 3,
} as const;

export type ClearanceAction = "aktion" | "buendel" | "auslisten" | "pruefen";

export const CLEARANCE_LABEL: Record<ClearanceAction, { label: string; hint: string }> = {
  aktion: { label: "Aktion im Februar", hint: "Der Marktwert liegt nicht unter deinem Preis: ein Nachlass über eine eBay-Aktion (nicht über den Preis) bringt den Abverkauf." },
  buendel: { label: "Bündel", hint: "Marktwert unter 3 €: einzeln lohnt es sich nicht, mehrere Karten als Bündel (Lot) anbieten." },
  auslisten: { label: "Auslisten", hint: "Marktwert unter dem Einkaufspreis und unter dem Mindestpreis von 4,99 €: ein Angebot kostet nur Gebühren, verschenken oder entsorgen." },
  pruefen: { label: "Marktwert prüfen", hint: "Kein Marktwert, oder der Preis liegt über dem Markt: erst die Zahlen prüfen, dann entscheiden." },
};

export interface ClearanceInput {
  active: boolean;
  hidden: boolean;
  stock: number;
  /** Einkaufspreis je Stück (€), 0 = unbekannt. */
  ek: number;
  /** Angebotspreis (€). */
  price: number;
  /** Marktwert (€) je Verkaufseinheit, null = unbekannt. */
  marketValue: number | null;
  /** Tage seit dem letzten Verkauf, null = nie verkauft. */
  daysSinceSale: number | null;
  /** Geschätztes Mindestalter des Angebots in Tagen, null = unbekannt (nur für nie verkaufte). */
  listedDays?: number | null;
}

export interface ClearanceItem {
  stock: number;
  /** Gebundenes Geld zum EK (Bestand × EK). */
  bound: number;
  /** Zum Marktwert (Bestand × Marktwert), null ohne Marktwert. */
  atMarket: number | null;
  action: ClearanceAction;
  reason: string;
  neverSold: boolean;
}

const eur = (v: number) => `${v.toFixed(2).replace(".", ",")} €`;
const r2 = (v: number) => Math.round(v * 100) / 100;

/** Gehört die Karte in die Abverkaufsliste? Bestand da, aktiv und Ladenhüter nach der einen Definition (`istLadenhueter`). */
export function isClearanceCandidate(i: Pick<ClearanceInput, "active" | "hidden" | "stock" | "daysSinceSale" | "listedDays">): boolean {
  if (!i.active || i.hidden || i.stock <= 0) return false;
  return istLadenhueter({ daysSinceSale: i.daysSinceSale, listedDays: i.listedDays ?? null });
}

export function assessClearance(i: ClearanceInput): ClearanceItem | null {
  if (!isClearanceCandidate(i)) return null;
  const mv = i.marketValue;
  const base = { stock: i.stock, bound: r2(i.stock * Math.max(0, i.ek)), atMarket: mv !== null ? r2(i.stock * mv) : null, neverSold: i.daysSinceSale === null };
  if (mv === null || !(mv > 0)) return { ...base, action: "pruefen", reason: "Kein Marktwert bekannt." };
  if (mv < i.ek && mv < PRICE_FLOOR) return { ...base, action: "auslisten", reason: `Marktwert ${eur(mv)} liegt unter dem EK ${eur(i.ek)} und unter dem Mindestpreis ${eur(PRICE_FLOOR)}.` };
  if (mv < CLEARANCE.bundleBelowMarket) return { ...base, action: "buendel", reason: `Marktwert nur ${eur(mv)}: im Bündel anbieten.` };
  if (mv >= i.price) return { ...base, action: "aktion", reason: `Marktwert ${eur(mv)} nicht unter deinem Preis ${eur(i.price)}: Nachlass über eine Aktion.` };
  return { ...base, action: "pruefen", reason: `Dein Preis ${eur(i.price)} liegt über dem Marktwert ${eur(mv)}: erst prüfen.` };
}

/** Summe des gebundenen Geldes (zum EK), der Stückzahl und der Karten über alle Vorschläge. */
export function clearanceTotals(items: ClearanceItem[]): { bound: number; pieces: number; cards: number } {
  return { bound: r2(items.reduce((s, x) => s + x.bound, 0)), pieces: items.reduce((s, x) => s + x.stock, 0), cards: items.length };
}
