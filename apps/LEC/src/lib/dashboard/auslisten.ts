/**
 * Auslisten vorgemerkt (Chris 14.12.2026): Chris merkt einen Artikel nur noch zum Auslisten vor; er bleibt zunächst in der Sortiments-Übersicht
 * (mit Kennzeichnung) und verschwindet nach 30 Tagen von selbst aus ihr. Rein eine ANZEIGE-Regel: der Artikel wird nicht gelöscht und nicht
 * als „hidden“ markiert, bleibt über Suche und Filter „Zum Auslisten markiert“ auffindbar und geht unverändert in alle Auswertungen ein
 * (Umsatz, Jahreswerte, Steuer-Töpfe, § 25a-Aufzeichnung).
 */
export const AUSLIST_AUSBLENDEN_TAGE = 30;

const TAG_MS = 86_400_000;

/** Tage seit der Vormerkung (null ohne Vormerkung). */
export function auslistTageSeit(delistMarkedAt: string | null | undefined, now: number = Date.now()): number | null {
  if (!delistMarkedAt) return null;
  const t = new Date(delistMarkedAt).getTime();
  return Number.isFinite(t) ? Math.max(0, Math.floor((now - t) / TAG_MS)) : null;
}

/** Noch so viele Tage in der Übersicht sichtbar (0 = ab jetzt ausgeblendet; null ohne Vormerkung). */
export function auslistTageUebrig(delistMarkedAt: string | null | undefined, now: number = Date.now()): number | null {
  const seit = auslistTageSeit(delistMarkedAt, now);
  return seit === null ? null : Math.max(0, AUSLIST_AUSBLENDEN_TAGE - seit);
}

/** Vorgemerkt und seit mindestens 30 Tagen: nicht mehr in der Standard-Übersicht (nur Suche, Filter, Direktlink). */
export function istAuslistAusgeblendet(r: { delistMarkedAt?: string | null }, now: number = Date.now()): boolean {
  const seit = auslistTageSeit(r.delistMarkedAt, now);
  return seit !== null && seit >= AUSLIST_AUSBLENDEN_TAGE;
}

/** Kennzeichnung in der Liste und im Drawer. */
export function auslistText(delistMarkedAt: string | null | undefined, now: number = Date.now()): string | null {
  const rest = auslistTageUebrig(delistMarkedAt, now);
  if (rest === null) return null;
  if (rest <= 0) return "Auslisten vorgemerkt · nicht mehr in der Übersicht";
  return `Auslisten vorgemerkt · noch ${rest} ${rest === 1 ? "Tag" : "Tage"} in der Übersicht`;
}
