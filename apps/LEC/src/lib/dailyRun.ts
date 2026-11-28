/**
 * Tageslauf um 0 Uhr (Berliner Zeit) fuer die Cardmarket-Marktwerte (Chris, 28.11.: "einmal am Tag, zum Beispiel um 0 Uhr").
 * Statt auf einen langen Zeitgeber zu setzen, prueft ein kurzer Takt: laeuft die Berliner Stunde 0 und gab es heute noch keinen Lauf, starten.
 * Das uebersteht Sommer-/Winterzeit und Neustarts.
 */
export function berlinDayAndHour(now: Date): { day: string; hour: number } {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return { day: `${get("year")}-${get("month")}-${get("day")}`, hour: Number(get("hour")) };
}

/** Soll jetzt der Tageslauf starten? `lastRunDay` = Berliner Tag des letzten Laufs (oder null). */
export function dailyRunDue(now: Date, lastRunDay: string | null, atHour = 0): { due: boolean; day: string } {
  const { day, hour } = berlinDayAndHour(now);
  return { due: hour === atHour && lastRunDay !== day, day };
}
