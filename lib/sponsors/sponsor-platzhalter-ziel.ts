/**
 * PLATZHALTER-ZIEL der Sterne-Vertraege (Sichtung 22.12., Fund S4): jeder Sterne-Vertrag traegt eine Komponente "Leistung nach Endrang"
 * mit Zielwert 1 und 0 C (`sponsor-sterne-angebote.ts`). Der Vorstand spiegelt sie als Ziel "Top 1"; das ist kein echtes Ziel (bezahlt wird
 * ueber Praemien-Marken/Platzgeld bzw. TV-Gelder). Ohne Stempel `sponsorScheinZiel` gilt das NUR fuer Anzeigen (keine Warnung), die Vorstandsrechnung
 * bleibt unveraendert. Mit dem Stempel (neue Spiele) wird das Ziel gar nicht erst angelegt und zaehlt nirgends.
 */
import type { GameState, TeamSeasonObjectiveRecord } from "@/lib/data/olyDataTypes";
import { sponsorScheinZielAktivFuer } from "@/lib/resolve/sponsor-schein-ziel";
import { getTeamSponsorContract } from "@/lib/sponsor/sponsor-offer-read";

export function istSponsorPlatzhalterZiel(gameState: GameState, objective: Pick<TeamSeasonObjectiveRecord, "objectiveId" | "teamId" | "source">): boolean {
  if (objective.objectiveId !== "sponsor-rank-target" || !(objective.source ?? "").includes("sponsor_v2_contract")) return false;
  const vertrag = getTeamSponsorContract(gameState, objective.teamId);
  const komponente = vertrag?.components.find((c) => c.componentId === "rank-target");
  return Boolean(vertrag?.sponsorTopf?.sterne && komponente && komponente.rewardCash === 0);
}

/** Zaehlt dieses Ziel fuer den Vorstand gar nicht (Platzhalter bei aktivem Stempel `sponsorScheinZiel`)? */
export function istAbgeschaltetesScheinZiel(gameState: GameState, objective: Pick<TeamSeasonObjectiveRecord, "objectiveId" | "teamId" | "source">): boolean {
  return sponsorScheinZielAktivFuer(gameState) && istSponsorPlatzhalterZiel(gameState, objective);
}
