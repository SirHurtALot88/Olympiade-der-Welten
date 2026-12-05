/**
 * Meldetexte zur Umsatzsteuer für den Morgenbericht (Paket P3, Chris 05.12.2026). Nur die Rechnung, kein Versand.
 * Am 1. des Monats: Rücklage für den Vormonat = die ECHTE Zahllast des Vormonats (Umsatzsteuer minus Vorsteuer, eine Rücklage statt zwei Zahlen;
 * die 8 % vom Bruttoumsatz stehen nur noch als Gegenprobe im Text). 14 und 3 Tage vor einer Frist: Voranmeldung fällig, Zahllast etwa so viel.
 */
import { sollRuecklage } from "./quarter";
import { REGELBESTEUERUNG_AB } from "./regime";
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
  /** Echte Zahllast und Bruttoumsatz je Monat ("JJJJ-MM"), für die Rücklage des Vormonats. */
  monthZahllast?: Record<string, { zahllast: number; gross: number }>;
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
    const m = input.monthZahllast?.[key];
    if (m !== undefined && `${key}-01` >= REGELBESTEUERUNG_AB) {
      const betrag = Math.max(0, Math.round(m.zahllast * 100) / 100);
      const probe = sollRuecklage(m.gross);
      out.push({
        kind: "ruecklage",
        month: key,
        betrag,
        text: `Rücklage für ${MONTH_NAMES[idx % 12]} ${Math.floor(idx / 12)}: ${eurText(betrag)} (echte Zahllast des Monats; Gegenprobe 8 % vom Umsatz: ${eurText(probe)})`,
      });
    }
  }
  for (const p of input.plan ?? []) {
    if (input.filed?.[p.key]) continue;
    const tage = daysBetween(today, p.due);
    if (!(FRIST_VORLAUF_TAGE as readonly number[]).includes(tage)) continue;
    out.push({ kind: "frist", tage, key: p.key, due: p.due, betrag: p.betrag, text: `${p.label} fällig am ${dmy(p.due)}, Zahllast etwa ${eurText(p.betrag)}` });
  }
  return out;
}
