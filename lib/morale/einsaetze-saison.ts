import type { PlayerFormState } from "@/lib/data/olyDataTypes";

/**
 * Einsaetze DIESER Saison aus dem Formverlauf; `null` ohne Daten aus dieser Saison. Nicht `appearances` nehmen: der Zaehler laeuft ueber die
 * ganze Laufbahn (`resetPlayerFormForNewSeason` laesst ihn stehen), der Verlauf wird beim Saisonwechsel geleert.
 */
export function einsaetzeDieserSaison(form: PlayerFormState | null | undefined, seasonId: string): number | null {
  if (!form || form.lastSeasonId !== seasonId || !form.verlauf) return null;
  return form.verlauf.filter((eintrag) => eintrag.e === 1).length;
}
