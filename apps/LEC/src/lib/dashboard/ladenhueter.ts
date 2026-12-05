/**
 * EINE Ladenhüter-Definition (Plan P6, Chris 05.12.2026): Ladenhüter ist ein Artikel, der
 *  - nie verkauft wurde UND seit mindestens 365 Tagen gelistet ist, ODER
 *  - dessen letzter Verkauf mehr als 365 Tage zurückliegt.
 * Ein frisch gelisteter, noch nie verkaufter Artikel ist KEIN Ladenhüter (Preis und Titel prüfen). Klassifikation, Abverkauf, Kapital nach Alter,
 * Nachkauf-Urteil und Preisrunde fragen alle diese Funktion; die Schwellen stehen nur hier.
 */
export const LADENHUETER_TAGE = 365;

/**
 * Benannte Vorstufe „bald Ladenhüter“: ab so vielen Tagen ohne Verkauf wird der Preis gesenkt (Lebenszyklus „Preis senken“) und der empfohlene VK
 * sinkt mit dem Ladenhüter-Abschlag (`staleDecay.ts`). Eine Konstante für beide, damit Anzeige und Schritt nicht auseinanderlaufen (F10).
 */
export const BALD_LADENHUETER_TAGE = 180;

export interface LadenhueterInput {
  /** Tage seit dem letzten Verkauf; null = nie verkauft. */
  daysSinceSale: number | null;
  /** Geschätztes Mindestalter des Angebots in Tagen; null = unbekannt. */
  listedDays: number | null;
}

/** Tage seit dem letzten Verkauf aus den Rohdaten; null = nie verkauft. Fehlt der Zeitpunkt, entscheiden die Stückzahlen (365-Tage-Fenster, Lebenszeit). */
export function tageSeitVerkauf(i: { lastSoldDays: number | null; qty365: number; qtyAll: number }): number | null {
  if (i.lastSoldDays !== null) return i.lastSoldDays;
  if (i.qty365 > 0) return 0;
  if (i.qtyAll > 0) return LADENHUETER_TAGE + 1;
  return null;
}

/** Zeile mit Verkaufsdaten, wie sie `SortimentRow` trägt. */
export interface LadenhueterZeile {
  lastSoldAt?: string | null;
  listedDays?: number | null;
  windows: Partial<Record<"30" | "90" | "365" | "all", { qty: number }>>;
}

/** Tage seit dem letzten Verkauf einer Sortiment-Zeile; null = nie verkauft. */
export function tageSeitVerkaufVonZeile(r: Pick<LadenhueterZeile, "lastSoldAt" | "windows">, now: Date): number | null {
  const last = r.lastSoldAt ? Math.floor((now.getTime() - new Date(r.lastSoldAt).getTime()) / 86_400_000) : null;
  return tageSeitVerkauf({ lastSoldDays: last, qty365: r.windows["365"]?.qty ?? 0, qtyAll: r.windows.all?.qty ?? 0 });
}

export function istLadenhueter(i: LadenhueterInput): boolean {
  if (i.daysSinceSale !== null) return i.daysSinceSale > LADENHUETER_TAGE;
  return i.listedDays !== null && i.listedDays >= LADENHUETER_TAGE;
}

/** Ladenhüter-Urteil für eine Sortiment-Zeile. */
export function istLadenhueterZeile(r: LadenhueterZeile, now: Date = new Date()): boolean {
  return istLadenhueter({ daysSinceSale: tageSeitVerkaufVonZeile(r, now), listedDays: r.listedDays ?? null });
}

/** Vorstufe: lange ohne Verkauf, aber noch kein Ladenhüter (180 bis 365 Tage). Nur für Preis senken und den Abschlag. */
export function istBaldLadenhueter(daysSinceSale: number | null): boolean {
  return daysSinceSale !== null && daysSinceSale >= BALD_LADENHUETER_TAGE;
}
