/**
 * START-SCHRITTE (22.12., `docs/regeln/start-ziele.md`): Vorstand, Sponsor und Scouting kommen vor dem Startdraft. Hier steht, was einem
 * Team davon noch fehlt. Mit `sponsorNachDraft` (24.12.) ist der Sponsor kein Schritt davor mehr, er kommt nach dem Draft. Rein, ohne Schreibwege; Shell, Draft-Hinweis und `POST /api/draft` fragen dieselbe Funktion.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { START_ZIEL_BEREICH_NAME, startZielFuer } from "@/lib/board/start-ziele-stand";
import { ersetzendeKarte, getauschtesRangZiel, vereinbarteZielVerschiebung } from "@/lib/finance/vereinbartes-ziel";
import { vereinbarungFehlt } from "@/lib/finance/vorstand-budget-gespraech";
import { sponsorWahlVorSpieltagEinsOffen } from "@/lib/foundation/game-flow-controller";
import { sponsorNachDraftFuer } from "@/lib/resolve/sponsor-nach-draft";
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
  if (!startSchritteLaufen(gameState) || sponsorNachDraftFuer(gameState) === "neu") return false;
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
  return vereinbarungFehlt(gameState, teamId) || (sponsorNachDraftFuer(gameState) !== "neu" && sponsorNochZuWaehlen(gameState, teamId));
}

export function teamsOhneStartSponsor(gameState: GameState): string[] {
  if (!startSchritteLaufen(gameState)) return [];
  return gameState.teams.filter((team) => startSponsorFehlt(gameState, team.teamId)).map((team) => team.teamId);
}

export type StartSchritteStand = {
  vorstandOffen: boolean;
  /** Muss der Sponsor noch VOR dem Draft gewaehlt werden? Mit `sponsorNachDraft` nie. */
  sponsorOffen: boolean;
  /** Reihenfolge Vorstand, Scouting, Draft, Sponsor. */
  sponsorNachDraft: boolean;
};

/** Was fehlt dem Team vor dem Draft? `null`, wenn die Reihenfolge hier nicht gilt. */
export function startSchritteStand(gameState: GameState | null | undefined, teamId: string | null | undefined): StartSchritteStand | null {
  if (!gameState || !teamId || !startSchritteLaufen(gameState)) return null;
  return {
    vorstandOffen: vereinbarungFehlt(gameState, teamId),
    sponsorOffen: startSponsorFehlt(gameState, teamId),
    sponsorNachDraft: sponsorNachDraftFuer(gameState) === "neu",
  };
}

export type StartZielText = { rang: string; bereich: string; bereichKey: "pow" | "spe" | "men" | "soc"; dazu?: string };

/**
 * Die zwei festen Vorstandsziele in Worten, fuer jede Seite dieselben, so wie sie gewertet werden: ein ausgehandeltes Rang-Ziel und ein
 * getauschtes Bereichsziel ERSETZEN die Zeile. `dazu` gibt es nur fuer Vereinbarungen ohne `vorstandEinZiel` (dort kommt es nur dazu).
 */
export function startZielText(gameState: GameState | null | undefined, teamId: string | null | undefined): StartZielText | null {
  if (!gameState || !teamId) return null;
  const ziel = startZielFuer(gameState, teamId);
  if (!ziel) return null;
  const zustand = gameState.seasonState.vorstandBudget?.[teamId];
  const tisch = zustand && zustand.seasonId === gameState.season.id ? zustand : null;
  const tausch = tisch?.tisch?.bereich;
  const bereichName = START_ZIEL_BEREICH_NAME[ziel.bereich];
  // „Alles auf eine Karte“ nennt seine Marke selbst.
  const rang = Math.min(ziel.ligaGroesse, Math.max(1, ersetzendeKarte(gameState, teamId)?.zielRang ?? (getauschtesRangZiel(gameState, teamId) ?? ziel.rang) + vereinbarteZielVerschiebung(gameState, teamId)));
  return {
    rang: rang === 1 ? `Platz 1 von ${ziel.ligaGroesse}` : `Unter die besten ${rang} von ${ziel.ligaGroesse}`,
    bereich: tausch?.art === "stimmung" ? "Stimmung ab 60" : `Bereich ${bereichName}: unter die besten ${tausch?.rang ?? ziel.bereichRang}`,
    bereichKey: ziel.bereich,
    ...(tisch?.zielTief?.ausTisch && !tisch.zielTief.ersetzt ? { dazu: `Dazu vereinbart: unter die besten ${tisch.zielTief.zielRang}` } : {}),
  };
}
