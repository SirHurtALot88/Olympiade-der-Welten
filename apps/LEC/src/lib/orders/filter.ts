import type { OrderView } from "./view";

/** Filter der Bestellliste (Query-Parameter `f`, mehrere mit Komma, alle muessen zutreffen). */
export const ORDER_FILTERS = ["verlust", "ausland", "unvollstaendig"] as const;
export type OrderFilter = (typeof ORDER_FILTERS)[number];

export const ORDER_FILTER_LABEL: Record<OrderFilter, string> = { verlust: "Verlust", ausland: "Ausland", unvollstaendig: "unvollständig" };

export function parseFilters(raw: string | string[] | undefined): OrderFilter[] {
  const text = Array.isArray(raw) ? raw.join(",") : raw ?? "";
  const set = new Set(text.split(",").map((x) => x.trim().toLowerCase()));
  return ORDER_FILTERS.filter((f) => set.has(f));
}

export function matchesFilters(o: OrderView, filters: OrderFilter[]): boolean {
  return filters.every((f) => (f === "verlust" ? o.rating.loss : f === "ausland" ? o.rating.foreign : !o.rating.complete));
}

/** Tage-Fenster der Liste: mindestens 31 (damit Woche und Monat voll drin sind), in 31er-Schritten, hoechstens die Aufbewahrung. */
export const ORDER_WINDOW_STEP = 31;
export const ORDER_WINDOW_MAX = 400;
export function parseWindowDays(raw: string | string[] | undefined): number {
  const n = Number(Array.isArray(raw) ? raw[0] : raw);
  if (!Number.isFinite(n)) return ORDER_WINDOW_STEP;
  return Math.min(ORDER_WINDOW_MAX, Math.max(ORDER_WINDOW_STEP, Math.round(n)));
}
