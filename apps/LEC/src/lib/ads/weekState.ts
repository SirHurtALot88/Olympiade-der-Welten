/** Stand des Wochen-Abrufs (AppSetting `ebay.adsWeeks`), getrennt von `ebay.adsSync`. */
export interface WeekSyncState {
  lastAttemptAt: string | null;
  lastOkAt: string | null;
  lastError: string | null;
  /** Montag (YYYY-MM-DD) der zuletzt gespeicherten Woche. */
  lastWeek: string | null;
}

export const EMPTY_WEEK_SYNC: WeekSyncState = { lastAttemptAt: null, lastOkAt: null, lastError: null, lastWeek: null };

export function cleanWeekSync(raw: unknown): WeekSyncState {
  const r = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const s = (v: unknown) => (typeof v === "string" && v ? v : null);
  return { lastAttemptAt: s(r.lastAttemptAt), lastOkAt: s(r.lastOkAt), lastError: s(r.lastError), lastWeek: s(r.lastWeek) };
}
