/**
 * Tageslauf um 0 Uhr (Berliner Zeit) fuer die Cardmarket-Marktwerte (Chris, 28.11.: "einmal am Tag, zum Beispiel um 0 Uhr").
 * Statt auf einen langen Zeitgeber zu setzen, prueft ein kurzer Takt: laeuft die Berliner Stunde 0 und gab es heute noch keinen Lauf, starten.
 * Das uebersteht Sommer-/Winterzeit und Neustarts.
 */
// Einmal anlegen (29.12.2026): ein neues Intl.DateTimeFormat je Aufruf kostete ~0,5 ms und stand auf Heute/Bestellungen/Steuer an der Spitze der Rechenzeit.
const BERLIN_TAG_STUNDE = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" });

export function berlinDayAndHour(now: Date): { day: string; hour: number } {
  const parts = BERLIN_TAG_STUNDE.formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return { day: `${get("year")}-${get("month")}-${get("day")}`, hour: Number(get("hour")) };
}

/** Soll jetzt der Tageslauf starten? `lastRunDay` = Berliner Tag des letzten Laufs (oder null). */
export function dailyRunDue(now: Date, lastRunDay: string | null, atHour = 0): { due: boolean; day: string } {
  const { day, hour } = berlinDayAndHour(now);
  return { due: hour === atHour && lastRunDay !== day, day };
}

/**
 * Startwert für `lastRunDay` nach einem Serverstart (Chris 29.12.2026, gemessen): bisher galt der heutige Tag immer als „schon gelaufen“.
 * Ein Neustart (Update) zwischen Mitternacht und der Laufstunde ließ den Nachtlauf dieses Tages ausfallen; der Billbee-Vollabruf lief dann
 * erst beim nächsten Update tagsüber nach (gemessen +313 MB Arbeitsspeicher, 4 Minuten). Jetzt: vor der Laufstunde bleibt der heutige Lauf
 * offen; ab der Laufstunde gilt er als erledigt, dort holt der Start-Abgleich der Läufe (älter als 20 Stunden) nach.
 */
export function startLaufTag(now: Date, atHour: number): string | null {
  const { day, hour } = berlinDayAndHour(now);
  return hour < atHour ? null : day;
}
