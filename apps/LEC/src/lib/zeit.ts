/**
 * Schneller Berliner Kalendertag (Chris 12.12.2026: „das erste Laden dauert sehr lange“). `new Intl.DateTimeFormat(...)` je Aufruf kostet rund
 * 50 µs; in Schleifen über zehntausende Preis- oder Verkaufszeilen waren das Sekunden. Hier gibt es EINEN Formatierer und einen Zwischenspeicher
 * je UTC-Stunde: der Berliner Tag wechselt nur zur vollen Stunde (Versatz +1 oder +2 Stunden).
 */
const BERLIN_TAG = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" });
const jeStunde = new Map<number, string>();

/** Berliner Kalendertag `YYYY-MM-DD` eines Zeitpunkts. */
export function berlinTag(d: Date): string {
  const t = d.getTime();
  if (!Number.isFinite(t)) return BERLIN_TAG.format(d);
  const h = Math.floor(t / 3_600_000);
  let s = jeStunde.get(h);
  if (s === undefined) {
    s = BERLIN_TAG.format(d);
    if (jeStunde.size > 100_000) jeStunde.clear();
    jeStunde.set(h, s);
  }
  return s;
}
