import { filterSchluessel, schreibeGemerkt } from "@/app/foundation/shared/filter-gedaechtnis";
import { FIT_AUS } from "@/lib/market/transfermarkt-fit";
import { LEERE_FILTER } from "@/lib/market/transfermarkt-weitere-filter";

/**
 * „Mit N Favoriten in den Draft“ (23.12.): das Brett soll beim Öffnen die Merkliste zeigen. Das Brett liest seine Filter beim
 * Aufbau aus `filter-gedaechtnis`; deshalb wird hier VOR dem Öffnen dorthin geschrieben. Suche, Blatt und alle anderen Filter
 * gehen zurück auf den Anfang, damit nichts Altes die Favoriten versteckt (den Fit-Filter übergeht die Merkliste im Brett selbst).
 */
export function merkeBrettAufMerkliste(saveId: string, teamId: string | null | undefined): void {
  const k = (feld: string) => filterSchluessel("draft-brett", saveId, feld, teamId ?? null);
  schreibeGemerkt(k("wunsch"), true, false);
  schreibeGemerkt(k("reiter"), "frei", "frei");
  schreibeGemerkt(k("suche"), "", "");
  schreibeGemerkt(k("blatt"), 0, 0);
  schreibeGemerkt(k("leistbar"), false, false);
  schreibeGemerkt(k("scouting"), false, false);
  schreibeGemerkt(k("fitMin"), FIT_AUS, FIT_AUS);
  schreibeGemerkt(k("achsenMin"), {}, {});
  schreibeGemerkt(k("weitere"), LEERE_FILTER, LEERE_FILTER);
}
