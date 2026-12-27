import type { GameState } from "@/lib/data/olyDataTypes";
import { ligaDraftDieserSaisonFertig, offenePflichtplaetzeNachDraft, teamHasFormCardPool } from "@/lib/foundation/form-card-flow";
import { ensureLocalFormCardsForSeason } from "@/lib/lineups/legacy-lineup-modifiers";
import { ensureSeasonApronLinesFrozen } from "@/lib/season/apron-settlement-service";

/**
 * TRANSFERS MIT DEM DRAFT-ENDE ABGESCHLOSSEN (Chris, 24.12.: „beim draft hat man ja den button für ich bin fertig oder sobald er zu
 * ende ist müsste das automatisch abgeschlossen sein").
 *
 * Dasselbe wie der Klick „Transfers finalisieren" (`ensureLocalLegacyFormCardsForSeason`): Formkarten der Saison anlegen, dann die
 * Apron-Linien einfrieren. Kauf und Verkauf vor Spieltag 1 bleiben offen; neue Spieler bekommen ihre Karten beim nächsten Lauf.
 *
 * Erst wenn der GANZE Draft fertig ist: vorher sind die KI-Kader (und damit der Gehalts-Median der Apron-Linien) unvollständig, und
 * zu zweit ist der Mitspieler noch dran. Ein Menschen-Team unter dem Mindestkader bleibt offen; der Ablauf nennt den Grund.
 */
export function schliesseTransfersNachDraftAb(gameState: GameState, saveId: string): GameState {
  const draft = gameState.seasonState.ligaDraft;
  if (!draft || !ligaDraftDieserSaisonFertig(gameState)) return gameState;
  const kaderTeamIds = new Set(gameState.rosters.map((eintrag) => eintrag.teamId));
  // Wer im Draft als Mensch mitgespielt hat (auch wenn der GM für ihn pickte), dazu jedes menschlich geführte Team.
  const menschen = gameState.teams.filter(
    (team) => (draft.teams[team.teamId]?.art === "mensch" || team.humanControlled) && kaderTeamIds.has(team.teamId),
  );
  return schliesseFuerMenschenAb(gameState, saveId, menschen.map((team) => team.teamId));
}

/**
 * Dasselbe am Ende der Preseason-Woche 3 „Der Kader steht“ (Saisonkalender): das Fenster ist zu, ab Saison 2 gibt es dafür keinen
 * Draft. Ein Menschen-Team unter dem Mindestkader behält auch hier seinen offenen Schritt.
 */
export function schliesseTransfersNachPreseasonAb(gameState: GameState, saveId: string): GameState {
  const kaderTeamIds = new Set(gameState.rosters.map((eintrag) => eintrag.teamId));
  const menschen = gameState.teams.filter((team) => team.humanControlled && kaderTeamIds.has(team.teamId));
  return schliesseFuerMenschenAb(gameState, saveId, menschen.map((team) => team.teamId));
}

function schliesseFuerMenschenAb(gameState: GameState, saveId: string, menschen: string[]): GameState {
  if (!menschen.some((teamId) => offenePflichtplaetzeNachDraft(gameState, teamId) === 0)) return gameState;

  const seasonId = gameState.season.id;
  const mitKarten = ensureLocalFormCardsForSeason(gameState, saveId, seasonId);
  // Der Kartenlauf geht über alle Teams; wer noch Pflichtplätze offen hat, behält seinen offenen Schritt.
  const bleibtOffen = new Set(
    menschen.filter((teamId) => offenePflichtplaetzeNachDraft(gameState, teamId) > 0 && !teamHasFormCardPool(gameState, teamId)),
  );
  const nurFertige: GameState = bleibtOffen.size
    ? {
        ...mitKarten,
        seasonState: {
          ...mitKarten.seasonState,
          formCards: (mitKarten.seasonState.formCards ?? []).filter(
            (karte) => karte.seasonId !== seasonId || !bleibtOffen.has(karte.teamId),
          ),
        },
      }
    : mitKarten;
  return ensureSeasonApronLinesFrozen(nurFertige, "transfers_finalized");
}
