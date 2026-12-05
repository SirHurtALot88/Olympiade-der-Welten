import { PRICE_FLOOR } from "./costEngine";

/**
 * Preise in 1-€-Schritten (Chris, 05.12.2026): Ein Vorschlag ist immer genau EIN Schritt (+1 €, −1 € oder halten),
 * nie ein Sprung. Preise liegen auf x,99; krumme Preise (5,49) springen auf die nächste x,99-Stufe in Schrittrichtung
 * (5,49 → 5,99 bei +1, 4,99 bei −1). Nie unter dem Mindestpreis (PRICE_FLOOR = 4,99).
 */
export const STEP_RULES = {
  /** Abstand der Empfehlung zum aktuellen Preis, ab dem ein Schritt vorgeschlagen wird (1 €). */
  minGap: 1,
  /** Renner (Tempo hoch, Reichweite kurz): schon ab 0,50 € Abstand nach oben. */
  rennerGap: 0.5,
  /** Renner: mindestens so viele Stück im Monat ... */
  rennerPaceMonth: 1.5,
  /** ... und der Bestand reicht höchstens so viele Monate. */
  rennerCoverMonths: 3,
} as const;

export type StepAction = "+1" | "-1" | "halten";

export interface PriceStepInput {
  /** Aktueller Angebotspreis (eBay-Preis, sonst Listen-VK). */
  price: number;
  /** Empfohlener VK (dynamischer VK, sonst Mitte der Zielspanne); null = keine Empfehlung. */
  recommended: number | null;
  /** Ladenhüter laut Lebenszyklus: Preis nicht ändern, weder hoch noch runter (eBay: 30 Tage nach jeder Preisänderung keine Rabattaktion; Abverkauf über eine Aktion). */
  ladenhueter?: boolean;
  /** Verkaufstempo (Stück je Monat) und Reichweite des Bestands (Monate) für die Renner-Regel. */
  paceMonth?: number | null;
  coverMonths?: number | null;
}

export interface PriceStepResult {
  action: StepAction;
  newPrice: number;
  reason: string;
}

const r2 = (v: number) => Math.round(v * 100) / 100;
const eur = (v: number) => `${v.toFixed(2).replace(".", ",")} €`;

/** Nächste x,99-Stufe über dem Preis (5,49 → 5,99; 5,99 → 6,99). */
export function stepUp(price: number): number {
  const c = Math.floor(price) + 0.99;
  return r2(c > price + 0.001 ? c : c + 1);
}

/** Nächste x,99-Stufe unter dem Preis (5,49 → 4,99; 5,99 → 4,99; 6,99 → 5,99). */
export function stepDown(price: number): number {
  const c = Math.ceil(price) - 0.01;
  return r2(c < price - 0.001 ? c : c - 1);
}

export const isRenner = (i: Pick<PriceStepInput, "paceMonth" | "coverMonths">): boolean =>
  (i.paceMonth ?? 0) >= STEP_RULES.rennerPaceMonth && i.coverMonths != null && i.coverMonths <= STEP_RULES.rennerCoverMonths;

export function priceStep(i: PriceStepInput): PriceStepResult {
  const keep = (reason: string): PriceStepResult => ({ action: "halten", newPrice: r2(i.price), reason });
  if (!(i.price > 0)) return keep("Kein Angebotspreis bekannt.");
  if (i.recommended === null || !(i.recommended > 0)) return keep("Keine Empfehlung (Marktwert oder EK fehlt).");
  const gap = r2(i.recommended - i.price);
  const renner = isRenner(i);
  const upGap = renner ? STEP_RULES.rennerGap : STEP_RULES.minGap;

  if (gap >= upGap) {
    if (i.ladenhueter) return keep(`Empfehlung ${eur(i.recommended)}, aber Ladenhüter: nicht anheben (eBay: 30 Tage nach einer Preisänderung keine Rabattaktion).`);
    return { action: "+1", newPrice: stepUp(i.price), reason: `Empfehlung ${eur(i.recommended)}, ${eur(gap)} über deinem Preis${renner ? "; Renner (Tempo hoch, Bestand knapp)" : ""}.` };
  }
  if (gap <= -STEP_RULES.minGap) {
    if (i.ladenhueter) return keep(`Empfehlung ${eur(i.recommended)}, aber Ladenhüter: Preis nicht senken, sondern Aktion im Februar (eBay: 30 Tage nach einer Preisänderung keine Rabattaktion).`);
    const down = stepDown(i.price);
    if (down < PRICE_FLOOR - 0.001) return keep(`Empfehlung ${eur(i.recommended)}, aber der Preis liegt schon am Mindestpreis ${eur(PRICE_FLOOR)}.`);
    return { action: "-1", newPrice: down, reason: `Empfehlung ${eur(i.recommended)}, ${eur(-gap)} unter deinem Preis.` };
  }
  return keep(`Empfehlung ${eur(i.recommended)} liegt nahe am Preis (Abstand ${eur(Math.abs(gap))}).`);
}

/** Der Satz „Preis beim Nachkauf“ für Nachbestellen und Artikel; null, wenn nichts zu ändern ist (Anzeige = Buchung: eine Funktion). */
export function stepLine(r: PriceStepResult, price: number): string | null {
  if (r.action === "halten") return null;
  return `Preis beim Nachkauf: ${eur(r.newPrice)} (${r.action === "+1" ? "+1 €" : "−1 €"}, jetzt ${eur(price)}) – ${r.reason}`;
}

/** Empfohlener VK einer Zeile: dynamischer VK, sonst Mitte der Zielspanne. */
export function recommendedVk(m: { dynamicVk?: number | null; targetMin: number | null; targetOpt: number | null } | null | undefined): number | null {
  if (!m) return null;
  if (m.dynamicVk != null && m.dynamicVk > 0) return m.dynamicVk;
  if (m.targetMin != null && m.targetOpt != null) return r2((m.targetMin + m.targetOpt) / 2);
  return m.targetOpt ?? m.targetMin ?? null;
}
