/**
 * EIN VORSTANDSVERTRAUEN (22.12., Stempel `vertrauenAktuell`, Doku `docs/regeln/vertrauen-aktuell.md`).
 *
 * `seasonState.boardConfidence` (Budget-Freigabe, KI, Anzeigen) wurde nur beim Spieltag neu geschrieben, die Vorstandsziele zeigen den frisch berechneten Wert.
 * Mit Stempel folgt der gespeicherte Wert dem berechneten beim Speichern.
 *
 * `berechnet` merkt sich, welcher berechnete Wert zuletzt uebernommen wurde. Nur wenn sich DIESER bewegt, wird `value` ersetzt: ein direkt gebuchter Abzug
 * (Kreditausfall, Abrechnung) schreibt einen Eintrag ohne `berechnet` und bleibt stehen, bis sich die Rechnung aendert.
 * `pressureMomentum` bleibt der gespeicherte Wert, sonst wuerde er mit jedem Speichern weiterlaufen.
 */
import { buildTeamObjectiveOverview } from "@/lib/board/team-season-objectives-service";
import type { GameState, TeamBoardConfidenceRecord } from "@/lib/data/olyDataTypes";
import { vertrauenAktuellAktivFuer } from "@/lib/resolve/vertrauen-aktuell";

export function gleicheVorstandsVertrauenAb(gameState: GameState): GameState {
  if (!vertrauenAktuellAktivFuer(gameState)) return gameState;
  const gespeichert = gameState.seasonState.boardConfidence ?? {};
  if (Object.keys(gespeichert).length === 0) return gameState;

  const berechnet = buildTeamObjectiveOverview(gameState).boardConfidence;
  const naechste: Record<string, TeamBoardConfidenceRecord> = { ...gespeichert };
  let geaendert = false;
  for (const [teamId, alt] of Object.entries(gespeichert)) {
    const neu = berechnet[teamId];
    if (!neu || alt.berechnet === neu.value) continue;
    geaendert = true;
    naechste[teamId] =
      alt.berechnet === undefined
        ? { ...alt, berechnet: neu.value }
        : { ...neu, pressureMomentum: alt.pressureMomentum ?? neu.pressureMomentum, berechnet: neu.value };
  }
  return geaendert ? { ...gameState, seasonState: { ...gameState.seasonState, boardConfidence: naechste } } : gameState;
}
