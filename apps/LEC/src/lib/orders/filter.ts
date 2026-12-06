/** Tage-Fenster der Liste: mindestens 31 (damit Woche und Monat voll drin sind), in 31er-Schritten, höchstens die Aufbewahrung. */
export const ORDER_WINDOW_STEP = 31;
export const ORDER_WINDOW_MAX = 400;
export function parseWindowDays(raw: string | string[] | undefined): number {
  const n = Number(Array.isArray(raw) ? raw[0] : raw);
  if (!Number.isFinite(n)) return ORDER_WINDOW_STEP;
  return Math.min(ORDER_WINDOW_MAX, Math.max(ORDER_WINDOW_STEP, Math.round(n)));
}
