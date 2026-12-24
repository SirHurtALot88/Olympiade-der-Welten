/** BEHANDLUNG (rein): wer im Team einen der Reha-Plätze belegt. Buchung und Anzeige fragen dieselbe Funktion. */
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { getFacilityLevel, getTeamFacilityState } from "@/lib/facilities/facility-effects";
import { BEHANDLUNGS_PLAETZE, PSYCHOLOGISCHER_DIENST_AB, leidenArt } from "./leiden-tabelle";

export function rehaStufeVon(gameState: GameState, teamId: string): number {
  return Math.max(0, Math.min(5, Math.floor(getFacilityLevel(getTeamFacilityState(gameState, teamId), "recovery_center"))));
}

export const behandlungsSchluessel = (playerId: string, leidenId: string) => `${playerId}|${leidenId}`;

/**
 * Die schwersten Fälle zuerst, bei Gleichstand der ältere. Kopf und Umgang brauchen den Psychologischen Dienst (ab Reha-Stufe 3).
 * Chronische Fälle belegen keinen Platz (sie heilen nicht).
 */
export function behandlungsPlan(spieler: ReadonlyArray<Pick<Player, "id" | "leiden">>, rehaStufe: number): Set<string> {
  const faelle = spieler
    .flatMap((p) => (p.leiden ?? []).filter((l) => !l.bleibt && l.rest != null).map((l) => ({ playerId: p.id, l })))
    .filter(({ l }) => leidenArt(l.id) === "koerper" || rehaStufe >= PSYCHOLOGISCHER_DIENST_AB)
    .sort((a, b) => b.l.stufe - a.l.stufe || (b.l.rest ?? 0) - (a.l.rest ?? 0) || behandlungsSchluessel(a.playerId, a.l.id).localeCompare(behandlungsSchluessel(b.playerId, b.l.id)));
  return new Set(faelle.slice(0, BEHANDLUNGS_PLAETZE[rehaStufe] ?? 0).map(({ playerId, l }) => behandlungsSchluessel(playerId, l.id)));
}
