/**
 * START-SCHRITTE (22.12., `docs/regeln/start-ziele.md`): Vorstand, Sponsor und Scouting kommen vor dem Startdraft. Hier steht, was einem
 * Team davon noch fehlt. Rein, ohne Schreibwege; Shell, Draft-Hinweis und `POST /api/draft` fragen dieselbe Funktion.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { START_ZIEL_BEREICH_NAME, startZielFuer } from "@/lib/board/start-ziele-stand";
import { vereinbarungFehlt } from "@/lib/finance/vorstand-budget-gespraech";
import { sponsorWahlVorSpieltagEinsOffen } from "@/lib/foundation/game-flow-controller";
import { startZieleAktivFuer } from "@/lib/resolve/start-ziele";
import { getTeamSponsorOffers } from "@/lib/sponsor/sponsor-offer-read";

/** Gilt die neue Reihenfolge gerade? Nur mit Regel, nur in Saison 1 und nur vor dem ersten Pick. */
export function startSchritteLaufen(gameState: GameState | null | undefined): boolean {
  if (!gameState || gameState.season.id !== "season-1" || !startZieleAktivFuer(gameState)) return false;
  const draft = gameState.seasonState.ligaDraft;
  // Ohne Startdraft (Manager-Modus) gibt es keine Reihenfolge davor.
  return draft != null && draft.saisonId === gameState.season.id && draft.verlauf.length === 0;
}

/** Ein selbst gefuehrtes Menschen-Team ohne Sponsor, obwohl Angebote da sind. Delegierte Teams erledigt die KI. */
export function startSponsorFehlt(gameState: GameState, teamId: string): boolean {
  if (!startSchritteLaufen(gameState)) return false;
  return sponsorNochZuWaehlen(gameState, teamId);
}

function sponsorNochZuWaehlen(gameState: GameState, teamId: string): boolean {
  return sponsorWahlVorSpieltagEinsOffen(gameState, teamId) && getTeamSponsorOffers(gameState, teamId).length > 0;
}

/**
 * SAISON-VORSCHAU (24.12., Chris): in dieser Reihenfolge geht „Saison 1“ nicht sofort auf, sondern erst, wenn Vorstand und Sponsor
 * erledigt sind. Haelt nur das Aufgehen VON SELBST an (auch waehrend der Server den Draft noch anlegt); von Hand oeffnen geht immer.
 */
export function saisonVorschauWartet(gameState: GameState | null | undefined, teamId: string | null | undefined): boolean {
  if (!gameState || !teamId) return false;
  const { ligaDraft, leagueSetupStatus } = gameState.seasonState;
  const draftWirdAngelegt =
    ligaDraft == null && leagueSetupStatus === "in_progress" && gameState.season.id === "season-1" && startZieleAktivFuer(gameState);
  if (!draftWirdAngelegt && !startSchritteLaufen(gameState)) return false;
  return vereinbarungFehlt(gameState, teamId) || sponsorNochZuWaehlen(gameState, teamId);
}

export function teamsOhneStartSponsor(gameState: GameState): string[] {
  if (!startSchritteLaufen(gameState)) return [];
  return gameState.teams.filter((team) => startSponsorFehlt(gameState, team.teamId)).map((team) => team.teamId);
}

export type StartSchritteStand = { vorstandOffen: boolean; sponsorOffen: boolean };

/** Was fehlt dem Team vor dem Draft? `null`, wenn die Reihenfolge hier nicht gilt. */
export function startSchritteStand(gameState: GameState | null | undefined, teamId: string | null | undefined): StartSchritteStand | null {
  if (!gameState || !teamId || !startSchritteLaufen(gameState)) return null;
  return { vorstandOffen: vereinbarungFehlt(gameState, teamId), sponsorOffen: startSponsorFehlt(gameState, teamId) };
}

export type StartZielText = { rang: string; bereich: string; bereichKey: "pow" | "spe" | "men" | "soc" };

/** Die zwei festen Vorstandsziele in Worten, fuer jede Seite dieselben. */
export function startZielText(gameState: GameState | null | undefined, teamId: string | null | undefined): StartZielText | null {
  if (!gameState || !teamId) return null;
  const ziel = startZielFuer(gameState, teamId);
  if (!ziel) return null;
  return {
    rang: ziel.rang === 1 ? `Platz 1 von ${ziel.ligaGroesse}` : `Unter die besten ${ziel.rang} von ${ziel.ligaGroesse}`,
    bereich: `${START_ZIEL_BEREICH_NAME[ziel.bereich]}: unter die besten ${ziel.bereichRang}`,
    bereichKey: ziel.bereich,
  };
}
