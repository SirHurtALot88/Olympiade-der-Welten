/**
 * Vorschau am Vorstandstisch: Ein Zieltausch oder ein höheres Ziel verschiebt das Vertrauen schon beim Speichern (`vertrauen-abgleich.ts`) und damit
 * unter Umständen die Freigabe. Die Vorschau muss das zeigen (gezeigt = gebucht). Eigene Datei ohne `node:crypto`, weil sie im Browser läuft.
 */
import { buildTeamObjectiveOverview } from "@/lib/board/team-season-objectives-service";
import type { GameState } from "@/lib/data/olyDataTypes";
import { vertrauenAktuellAktivFuer } from "@/lib/resolve/vertrauen-aktuell";

/** `nachher` mit dem Vertrauen, das nach dem Speichern für dieses Team gilt. Ändert die Wahl nichts am errechneten Wert, bleibt `nachher`, wie es ist. */
export function mitVertrauensVorschau(vorher: GameState, nachher: GameState, teamId: string): GameState {
  const gespeichert = nachher.seasonState.boardConfidence?.[teamId];
  if (!gespeichert || gespeichert.berechnet === undefined || !vertrauenAktuellAktivFuer(nachher)) return nachher;
  const neu = buildTeamObjectiveOverview(nachher).boardConfidence[teamId];
  if (!neu || neu.value === gespeichert.berechnet || neu.value === buildTeamObjectiveOverview(vorher).boardConfidence[teamId]?.value) return nachher;
  return {
    ...nachher,
    seasonState: { ...nachher.seasonState, boardConfidence: { ...nachher.seasonState.boardConfidence, [teamId]: { ...neu, berechnet: neu.value } } },
  };
}
