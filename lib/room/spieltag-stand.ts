import type { GameState } from "@/lib/data/olyDataTypes";
import { ligaDraftLaeuft } from "@/lib/draft/liga-draft-modell";
import { startDraftOffen } from "@/lib/draft/draft-gehalt-anzeige";
import { namenListe } from "@/lib/foundation/discipline-stage/offene-menschen";
import { evaluateGamePhaseAction } from "@/lib/foundation/game-phase-action-policy";
import { buildTeamControlSettingsMap } from "@/lib/foundation/team-control-settings";
import { isBereichDelegiert } from "@/lib/foundation/team-delegation";
import { istAbgabeFest } from "@/lib/lineups/matchday-lineup-lock";
import { kalenderSperrtSpieltag } from "@/lib/season/kalender-sperre";
import { findePlayoffRunde } from "@/lib/season/playoff-spielstand";
import type { OlyRoomState } from "@/types/game";

/**
 * DER ECHTE STAND DES SPIELTAGS IM RAUM (23.12.): wer hat aufgestellt, wer abgegeben, auf wen wird gewartet. Reine Anzeige aus dem
 * gespeicherten Spielstand — keine eigene Abstimmung, keine Bereit-Meldung. „Abgegeben“ heisst festgenagelt (`locked`/`resolved`).
 * Teams mit an die KI abgegebener Einsatzliste zaehlen nie zum Warten.
 */
export type SpieltagStandTeilnehmer = {
  participantId: string;
  name: string;
  offline: boolean;
  /** Teams, die dieser Mensch selbst abgeben muss. */
  teams: number;
  abgegeben: number;
  /** Aufgestellt und gespeichert, aber noch nicht abgegeben. */
  aufgestellt: number;
};

export type SpieltagStand = {
  /** `keiner`: gerade steht kein Spieltag an (Draft, Transferfenster, Saisonende). */
  art: "keiner" | "aufstellen" | "alle_abgegeben";
  spieltag: number | null;
  playoff: boolean;
  teilnehmer: SpieltagStandTeilnehmer[];
  /** Namen der Menschen, deren Abgabe noch fehlt. */
  wartetAuf: string[];
};

const KEIN_SPIELTAG: SpieltagStand = { art: "keiner", spieltag: null, playoff: false, teilnehmer: [], wartetAuf: [] };

export function spieltagStandFuerRaum(
  gameState: GameState,
  room: Pick<OlyRoomState, "roomParticipants" | "teamOwnership">,
): SpieltagStand {
  const matchdayId = gameState.matchdayState?.matchdayId;
  if (!matchdayId || ligaDraftLaeuft(gameState) || startDraftOffen(gameState)) return KEIN_SPIELTAG;
  const playoff = findePlayoffRunde(gameState, matchdayId);
  if (!playoff && !evaluateGamePhaseAction(gameState, "set_lineup").allowed) return KEIN_SPIELTAG;
  // Woche ohne Spiel: noch wartet niemand auf eine Aufstellung, und „Ins Spiel“ führt auf die Wochenseite statt zur Taktik.
  if (kalenderSperrtSpieltag(gameState, room)) return KEIN_SPIELTAG;

  const einstellungen = buildTeamControlSettingsMap(gameState.teams, gameState.seasonState.teamControlSettings);
  const playoffTeams = playoff ? new Set([playoff.duell.liga1TeamId, playoff.duell.liga2TeamId]) : null;
  const drafts = (gameState.seasonState.lineupDrafts ?? []).filter(
    (draft) => draft.seasonId === gameState.season.id && draft.matchdayId === matchdayId,
  );

  const teilnehmer: SpieltagStandTeilnehmer[] = [];
  for (const person of room.roomParticipants) {
    if (person.role === "spectator") continue;
    const teamIds = room.teamOwnership
      .filter((entry) => entry.controllerType === "human" && entry.participantId === person.participantId)
      .map((entry) => entry.teamId);
    if (teamIds.length === 0) continue;
    const selbst = teamIds.filter((teamId) => {
      if (playoffTeams && !playoffTeams.has(teamId)) return false;
      const einstellung = einstellungen[teamId];
      return !(einstellung && isBereichDelegiert({ ...einstellung, controlMode: "manual" }, "einsatzliste"));
    });
    let abgegeben = 0;
    let aufgestellt = 0;
    for (const teamId of selbst) {
      const draft = drafts.find((entry) => entry.teamId === teamId && entry.entries.length > 0);
      if (!draft) continue;
      if (istAbgabeFest(draft)) abgegeben += 1;
      else aufgestellt += 1;
    }
    teilnehmer.push({
      participantId: person.participantId,
      name: person.displayName,
      offline: person.connectionStatus === "offline",
      teams: selbst.length,
      abgegeben,
      aufgestellt,
    });
  }

  if (teilnehmer.length === 0) return KEIN_SPIELTAG;
  const wartetAuf = teilnehmer.filter((entry) => entry.abgegeben < entry.teams).map((entry) => entry.name);
  return {
    art: wartetAuf.length === 0 ? "alle_abgegeben" : "aufstellen",
    spieltag: gameState.season.currentMatchday ?? null,
    playoff: Boolean(playoff),
    teilnehmer,
    wartetAuf,
  };
}

/** Kurztext je Mensch, fuer Leiste und Warteraum dieselbe Formulierung. */
export function standTextFuer(entry: SpieltagStandTeilnehmer): string {
  if (entry.teams === 0) return "KI stellt auf";
  if (entry.abgegeben >= entry.teams) return "abgegeben";
  if (entry.teams === 1) return entry.aufgestellt > 0 ? "aufgestellt, noch nicht abgegeben" : "noch offen";
  return `${entry.abgegeben}/${entry.teams} Teams abgegeben`;
}

export function standUeberschrift(stand: SpieltagStand): string {
  if (stand.art === "keiner") return "Gerade steht kein Spieltag an";
  return stand.playoff ? "Playoff-Spieltag" : `Spieltag ${stand.spieltag ?? ""}`.trim();
}

export function standWarteText(stand: SpieltagStand): string {
  if (stand.art === "alle_abgegeben") return "Alle haben abgegeben";
  if (stand.art === "aufstellen") return `Warten auf ${namenListe(stand.wartetAuf)}`;
  return "";
}
