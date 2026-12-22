/**
 * PLATZHALTER-ZIEL der Sterne-Vertraege (Sichtung 22.12., Fund S4): jeder Sterne-Vertrag traegt eine Komponente "Leistung nach Endrang"
 * mit Zielwert 1 und 0 C (`sponsor-sterne-angebote.ts`). Der Vorstand spiegelt sie als Ziel "Top 1"; das ist kein echtes Ziel (bezahlt wird
 * ueber Praemien-Marken/Platzgeld bzw. TV-Gelder). NUR fuer Anzeigen (keine Warnung); die Vorstandsrechnung bleibt unveraendert.
 */
import type { GameState, TeamSeasonObjectiveRecord } from "@/lib/data/olyDataTypes";
import { getTeamSponsorContract } from "@/lib/sponsor/sponsor-offer-read";

export function istSponsorPlatzhalterZiel(gameState: GameState, objective: Pick<TeamSeasonObjectiveRecord, "objectiveId" | "teamId" | "source">): boolean {
  if (objective.objectiveId !== "sponsor-rank-target" || !(objective.source ?? "").includes("sponsor_v2_contract")) return false;
  const vertrag = getTeamSponsorContract(gameState, objective.teamId);
  const komponente = vertrag?.components.find((c) => c.componentId === "rank-target");
  return Boolean(vertrag?.sponsorTopf?.sterne && komponente && komponente.rewardCash === 0);
}
