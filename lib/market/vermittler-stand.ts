/**
 * Was zu einem Vermittler-Auftrag laeuft (22.12.): noch gesucht, ein Angebot im Postfach oder eine Zusage.
 * Client-sicher (nur Lesen aus dem Spielstand): die Marken in Kader-Listen fragen hier, nicht beim Vorgang selbst.
 */
import type { GameState } from "@/lib/data/olyDataTypes";

/** `angebotId` und `ausland` sagen, ueber welchen Weg man antwortet. */
export type VermittlerStand = { angebotId: string; ausland: boolean; status: "offen" | "angenommen"; klubId: string; klubName: string; betrag: number };

/** `null`: noch kein Angebot, er sucht. */
export function vermittlerAngebotStand(gameState: GameState, teamId: string, playerId: string): VermittlerStand | null {
  const zaehlt = (status: string) => status === "offen" || status === "angenommen";
  const angebot = (gameState.seasonState.angebote ?? []).find(
    (a) => a.vermittler && a.seasonId === gameState.season.id && a.verkaeuferTeamId === teamId && a.playerId === playerId && zaehlt(a.status),
  );
  if (angebot) {
    const klubName = gameState.teams.find((t) => t.teamId === angebot.kaeuferTeamId)?.name ?? angebot.kaeuferTeamId;
    return { angebotId: angebot.id, ausland: false, status: angebot.status as VermittlerStand["status"], klubId: angebot.kaeuferTeamId, klubName, betrag: angebot.betrag };
  }
  const dort = (gameState.seasonState.auslandsAngebotListe ?? []).find(
    (a) => a.verkaufsweg?.art === "vermittler" && a.seasonId === gameState.season.id && a.teamId === teamId && a.playerId === playerId && zaehlt(a.status),
  );
  return dort ? { angebotId: dort.id, ausland: true, status: dort.status as VermittlerStand["status"], klubId: dort.kaeuferId, klubName: `${dort.kaeuferName} (Ausland)`, betrag: dort.betrag } : null;
}
