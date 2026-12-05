/**
 * Meldetexte zur Umsatzsteuer für den Morgenbericht (Paket P3, Chris 05.12.2026). Nur die Rechnung, kein Versand.
 * Am 1. des Monats: Rücklage für den Vormonat. 14 und 3 Tage vor einer Frist: Voranmeldung fällig, Zahllast etwa so viel.
 */
import { REGEL_START, sollRuecklage } from "./quarter";
import type { ZahlplanEintrag } from "./zahlung";

export interface TaxReminder {
  kind: "ruecklage" | "frist";
  /** Kurzer Text für den Bericht. */
  text: string;
  /** Frist: Tage bis zur Fälligkeit (14 oder 3). */
  tage?: number;
  /** Frist: Quartal bzw. Monat der Voranmeldung. */
  key?: string;
  /** Betrag in € (Rücklage bzw. Zahllast), für die Zusammenfassung im Morgenbericht. */
  betrag?: number;
  /** Frist: Fälligkeitstag (JJJJ-MM-TT). */
  due?: string;
  /** Rücklage: Monat ("JJJJ-MM"), für den zurückgelegt wird. */
  month?: string;
}

export const FRIST_VORLAUF_TAGE = [14, 3] as const;

const MONTH_NAMES = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
const eurText = (n: number) => `${Math.round(n).toLocaleString("de-DE")} €`;
const dmy = (d: string) => `${d.slice(8, 10)}.${d.slice(5, 7)}.${d.slice(0, 4)}`;
const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000);

export interface ReminderInput {
  /** Bruttoumsatz je Monat ("JJJJ-MM"), für die Rücklage des Vormonats. */
  monthGross?: Record<string, number>;
  /** Zahlungstermine mit Betrag (`zahlplanAb`), der Betrag ist die geschätzte Zahllast. */
  plan?: ZahlplanEintrag[];
  /** Abgegebene Voranmeldungen (Schlüssel wie in `ZahlplanEintrag.key`), die nicht mehr gemeldet werden. */
  filed?: Record<string, string>;
}

/** Meldungen für einen Tag (JJJJ-MM-TT). Leer, wenn nichts ansteht. */
export function taxReminders(today: string, input: ReminderInput): TaxReminder[] {
  const out: TaxReminder[] = [];
  if (today.slice(8, 10) === "01") {
    const idx = Number(today.slice(0, 4)) * 12 + Number(today.slice(5, 7)) - 2;
    const key = `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, "0")}`;
    const gross = input.monthGross?.[key];
    if (gross !== undefined && `${key}-01` >= REGEL_START) out.push({ kind: "ruecklage", month: key, betrag: sollRuecklage(gross), text: `Rücklage für ${MONTH_NAMES[idx % 12]} ${Math.floor(idx / 12)}: ${eurText(sollRuecklage(gross))}` });
  }
  for (const p of input.plan ?? []) {
    if (input.filed?.[p.key]) continue;
    const tage = daysBetween(today, p.due);
    if (!(FRIST_VORLAUF_TAGE as readonly number[]).includes(tage)) continue;
    out.push({ kind: "frist", tage, key: p.key, due: p.due, betrag: p.betrag, text: `${p.label} fällig am ${dmy(p.due)}, Zahllast etwa ${eurText(p.betrag)}` });
  }
  return out;
}
