/**
 * VERLORENE ANTWORT (02.01.): Bricht der Browser ein volles Speichern ab (Zeitlimit, Netz), hat der Server oft trotzdem geschrieben. Der
 * Browser kennt dann die neue Versionsnummer nicht und sein nächstes Speichern wäre ein Konflikt mit sich selbst, samt verworfener Änderung.
 *
 * Darum nennt jedes volle Speichern eine `schreibId` und die IDs der eigenen Sendungen, deren Antwort nie ankam. Liegt beim Server noch genau
 * der Stand, den eine davon geschrieben hat (niemand sonst hat seither geschrieben), gilt der Browser als aktuell: sein Stand enthält diese
 * Änderung schon. Jeder fremde Schreibvorgang erhöht die Version, dann bleibt es beim Konflikt. Nur im Speicher: nach einem Neustart ebenso.
 */
const MERKPLAETZE = 8;

type Vermerk = { schreibId: string; version: number };

const ablage = ((globalThis as Record<symbol, unknown>)[Symbol.for("oly.eigenerSchreibstand")] ??= new Map()) as Map<string, Vermerk>;

export function merkeSchreibstand(saveId: string, schreibId: unknown, version: number | undefined): void {
  if (typeof schreibId !== "string" || !schreibId || version == null) return;
  ablage.delete(saveId);
  ablage.set(saveId, { schreibId, version });
  if (ablage.size > MERKPLAETZE) ablage.delete(ablage.keys().next().value as string);
}

/** Stammt der gespeicherte Stand aus einer eigenen Sendung, deren Antwort der Browser nie bekommen hat? */
export function istEigenerVerlorenerStand(saveId: string, gespeicherteVersion: number, offeneSchreibIds: unknown): boolean {
  const vermerk = ablage.get(saveId);
  return Boolean(vermerk && vermerk.version === gespeicherteVersion && Array.isArray(offeneSchreibIds) && offeneSchreibIds.includes(vermerk.schreibId));
}
