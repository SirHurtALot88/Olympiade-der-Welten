/**
 * WAS DAS PLAYOFF GERADE VON EINEM TEAM WILL (22.12., „ein Extra-Spieltag“): aufstellen, spielen, auf den Mitspieler warten oder
 * das Ergebnis ansehen. Eine Quelle für „Weiter“, Einsatzliste, Arena und Route. Rein, ohne Arena-Engine.
 */
import type { GameState, PlayoffArenaDuell } from "@/lib/data/olyDataTypes";
import { isBereichDelegiert } from "@/lib/foundation/team-delegation";
import { buildTeamControlSettingsMap } from "@/lib/foundation/team-control-settings";
import { findLeagueMovementLog } from "@/lib/season/league-movement-service";
import { standDesDuells } from "@/lib/season/playoff-anlegen";
import { findePlayoffRunde, playoffRundeVonSpiel, playoffSpieltagId } from "@/lib/season/playoff-spielstand";

/** Menschlich geführt und die Einsatzliste nicht an die KI abgegeben: dieses Team stellt selbst auf. */
export function playoffStelltSelbstAuf(gameState: GameState, teamId: string): boolean {
  const einstellung = buildTeamControlSettingsMap(gameState.teams, gameState.seasonState.teamControlSettings)[teamId];
  return einstellung?.controlMode === "manual" && !isBereichDelegiert(einstellung, "einsatzliste");
}

/** Die abgegebene Aufstellung eines Teams für einen Playoff-Spieltag. */
export function playoffAufstellung(gameState: GameState, teamId: string, matchdayId: string) {
  return (
    (gameState.seasonState.lineupDrafts ?? []).find(
      (e) => e.teamId === teamId && e.matchdayId === matchdayId && e.status !== "draft" && e.entries.length > 0,
    ) ?? null
  );
}

export type PlayoffLage =
  | { art: "aufstellen" | "spielen"; duellNr: number; spielIndex: number; runde: 1 | 2; matchdayId: string }
  | { art: "wartet"; aufTeamId: string; matchdayId: string | null }
  | { art: "ergebnis"; offen: boolean };

/** Die offene Serie der laufenden Saison (nach dem gebuchten Auf-/Abstieg gibt es keine mehr). */
export function offenePlayoffSerie(gameState: GameState) {
  const serie = gameState.seasonState.playoffSerie;
  if (!serie || serie.seasonId !== gameState.season.id || findLeagueMovementLog(gameState, serie.seasonId)) return null;
  return serie;
}

/** Fehlt in diesem Duell vor dem nächsten Spiel noch die Aufstellung eines Menschen? Liefert dessen Team. */
function fehltAufstellungVon(gameState: GameState, duell: PlayoffArenaDuell, matchdayId: string, ohne?: string | null): string | null {
  return (
    [duell.liga1TeamId, duell.liga2TeamId].find(
      (id) => id !== ohne && playoffStelltSelbstAuf(gameState, id) && !playoffAufstellung(gameState, id, matchdayId),
    ) ?? null
  );
}

export function playoffLage(gameState: GameState, teamId: string | null | undefined): PlayoffLage | null {
  const serie = offenePlayoffSerie(gameState);
  if (!serie || serie.duelle.length === 0) return null;
  const eigenes = serie.duelle.find((d) => d.liga1TeamId === teamId || d.liga2TeamId === teamId);
  const index = eigenes ? standDesDuells(eigenes).naechstesSpiel : null;
  if (teamId && eigenes && index != null) {
    const runde = playoffRundeVonSpiel(index);
    const matchdayId = playoffSpieltagId(serie.seasonId, eigenes.nr, runde);
    const hier = { duellNr: eigenes.nr, spielIndex: index, runde, matchdayId };
    if (playoffStelltSelbstAuf(gameState, teamId) && !playoffAufstellung(gameState, teamId, matchdayId)) return { art: "aufstellen", ...hier };
    const anderer = fehltAufstellungVon(gameState, eigenes, matchdayId, teamId);
    return anderer ? { art: "wartet", aufTeamId: anderer, matchdayId } : { art: "spielen", ...hier };
  }
  // Nicht (mehr) selbst im Duell: offene Duelle anderer Menschen, die selbst aufstellen, spielen nur diese.
  let offen = false;
  for (const duell of serie.duelle) {
    if (standDesDuells(duell).naechstesSpiel == null) continue;
    offen = true;
    const mensch = [duell.liga1TeamId, duell.liga2TeamId].find((id) => playoffStelltSelbstAuf(gameState, id));
    if (mensch) return { art: "wartet", aufTeamId: mensch, matchdayId: null };
  }
  return { art: "ergebnis", offen };
}

/** Der Playoff-Spieltag, auf dem die Einsatzliste dieses Teams gerade steht; sonst `null` (normaler Spieltag). */
export function playoffEinsatzlisteSpieltag(gameState: GameState, teamId: string | null | undefined): string | null {
  const lage = playoffLage(gameState, teamId);
  if (!lage || lage.art === "ergebnis") return null;
  return lage.matchdayId;
}

/** Darf für diesen Playoff-Spieltag noch gespeichert werden? Nur die Runde, deren erstes Spiel noch offen ist. */
export function playoffRundeOffen(gameState: GameState, matchdayId: string): boolean {
  const gefunden = findePlayoffRunde(gameState, matchdayId);
  if (!gefunden || !offenePlayoffSerie(gameState)) return false;
  const index = standDesDuells(gefunden.duell).naechstesSpiel;
  return index != null && playoffRundeVonSpiel(index) === gefunden.runde;
}
