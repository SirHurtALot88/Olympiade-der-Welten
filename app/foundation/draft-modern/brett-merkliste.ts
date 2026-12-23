import { filterSchluessel, schreibeGemerkt } from "@/app/foundation/shared/filter-gedaechtnis";

/**
 * „Mit N Favoriten in den Draft“ (23.12.): das Brett soll beim Öffnen die Merkliste zeigen. Das Brett liest seine Filter beim
 * Aufbau aus `filter-gedaechtnis`; deshalb wird hier VOR dem Öffnen dorthin geschrieben. Suche und Blatt gehen zurück auf den
 * Anfang, damit nichts Altes die Favoriten versteckt.
 */
export function merkeBrettAufMerkliste(saveId: string, teamId: string | null | undefined): void {
  const k = (feld: string) => filterSchluessel("draft-brett", saveId, feld, teamId ?? null);
  schreibeGemerkt(k("wunsch"), true, false);
  schreibeGemerkt(k("reiter"), "frei", "frei");
  schreibeGemerkt(k("suche"), "", "");
  schreibeGemerkt(k("blatt"), 0, 0);
}
