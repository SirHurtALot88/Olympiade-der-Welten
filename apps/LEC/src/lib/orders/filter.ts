/** Tage-Fenster der Liste: mindestens 31 (damit Woche und Monat voll drin sind), in 31er-Schritten, höchstens die Aufbewahrung. */
export const ORDER_WINDOW_STEP = 31;
export const ORDER_WINDOW_MAX = 400;
export function parseWindowDays(raw: string | string[] | undefined): number {
  const n = Number(Array.isArray(raw) ? raw[0] : raw);
  if (!Number.isFinite(n)) return ORDER_WINDOW_STEP;
  return Math.min(ORDER_WINDOW_MAX, Math.max(ORDER_WINDOW_STEP, Math.round(n)));
}

/** Monat der Liste („?monat=2026-03“): nur gültige Monate, sonst null (dann gilt das normale Tage-Fenster). */
export function parseMonat(raw: string | string[] | undefined): string | null {
  const v = Array.isArray(raw) ? raw[0] : raw;
  return typeof v === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(v) && v >= "2020-01" ? v : null;
}

/** So viele Tage zeigt die Liste zuerst („?zeige=20“ mehr); die Summen oben rechnen immer das ganze Fenster. */
export const ORDER_DAYS_SHOWN = 10;
export function parseZeige(raw: string | string[] | undefined): number {
  const n = Number(Array.isArray(raw) ? raw[0] : raw);
  if (!Number.isFinite(n)) return ORDER_DAYS_SHOWN;
  return Math.min(ORDER_WINDOW_MAX, Math.max(ORDER_DAYS_SHOWN, Math.round(n)));
}
