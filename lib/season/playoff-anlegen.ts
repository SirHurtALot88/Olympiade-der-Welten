/**
 * PLAYOFF ANLEGEN (Teil 2, 22.12.): Paarungen und Disziplinen nach dem vollständig gewerteten letzten Spieltag, Stand je Duell. Rein,
 * ohne Arena-Engine.
 *
 * DIE ENDTABELLE MUSS FERTIG SEIN (23.12.): erst beide Disziplinen des letzten Spieltags, dann die Formkarten-Strafe, dann die
 * Paarungen. Vorher entstanden sie schon nach der ersten Disziplin und die Strafe verschob die Ränge erst nach dem Playoff; der
 * Saisonwechsel passte dann nicht mehr zu den gespielten Duellen.
 */
import type { GameState, PlayoffArenaDuell } from "@/lib/data/olyDataTypes";
import { aufstiegPlayoffFuer } from "@/lib/resolve/aufstieg-playoff";
import { applyFormCardPenaltyWithRerank } from "@/lib/season/form-card-penalty-service";
import { computeLeagueMovement, findLeagueMovementLog } from "@/lib/season/league-movement-service";
import { isLeagueSplitActive } from "@/lib/season/league-split";
import { playoffDisziplinenFuerDuell, serienStand } from "@/lib/season/playoff-serie";
import { findePlayoffSpieltagTeile, istPlayoffSpieltagId } from "@/lib/season/playoff-spielstand";
import { isMatchdayResultFullyCommitted } from "@/lib/season/season-discipline-schedule";

const playoffRegelAktiv = (gameState: GameState): boolean => isLeagueSplitActive(gameState) && aufstiegPlayoffFuer(gameState) === "neu";

function endtabelleSteht(gameState: GameState): boolean {
  const letzter = gameState.season.matchdayIds[gameState.season.matchdayIds.length - 1];
  return Boolean(letzter) && isMatchdayResultFullyCommitted(gameState, letzter!);
}

/** Die Formkarten-Strafe gehört in die Endtabelle, BEVOR die Paarungen entstehen. Unverändert ohne Playoff oder ohne Strafe. */
export function bucheStrafeVorDemPlayoff(gameState: GameState): GameState {
  if (!playoffRegelAktiv(gameState) || !endtabelleSteht(gameState)) return gameState;
  return applyFormCardPenaltyWithRerank(gameState, gameState.season.id).gameState;
}

const paarungsKennung = (duelle: readonly PlayoffArenaDuell[]): string =>
  duelle.map((d) => `${d.nr}:${d.liga1TeamId}:${d.liga1Rang}:${d.liga2TeamId}:${d.liga2Rang}`).join("|");

/** Aufstellungen für ein Duell, in dem das Team nicht (mehr) steht, verfallen (samt darin gelegter Karten). */
function ohneVerwaisteAufstellungen(gameState: GameState, duelle: readonly PlayoffArenaDuell[]) {
  return gameState.seasonState.lineupDrafts?.filter((entwurf) => {
    if (entwurf.seasonId !== gameState.season.id || !istPlayoffSpieltagId(entwurf.matchdayId)) return true;
    const nr = findePlayoffSpieltagTeile(entwurf.matchdayId)?.duellNr;
    return duelle.some((d) => d.nr === nr && (d.liga1TeamId === entwurf.teamId || d.liga2TeamId === entwurf.teamId));
  });
}

/**
 * Legt die Paarungen an und gleicht sie ab, solange noch kein Playoff-Spiel gespielt ist. Ein gespieltes Playoff wird nie
 * angefasst. Unverändert (dieselbe Referenz), wenn die Regel nicht gilt, der Wechsel schon gebucht ist oder alles stimmt.
 */
export function erstellePlayoffSerie(gameState: GameState): GameState {
  const seasonId = gameState.season.id;
  if (!playoffRegelAktiv(gameState) || findLeagueMovementLog(gameState, seasonId)) return gameState;
  const vorhanden = gameState.seasonState.playoffSerie?.seasonId === seasonId ? gameState.seasonState.playoffSerie : null;
  if (vorhanden?.duelle.some((d) => d.spiele.length > 0)) return gameState;
  if (!endtabelleSteht(gameState)) {
    // Zu früh angelegte Paarungen (alter Stand nach der ersten Disziplin) verschwinden bis zum Ende des Spieltags.
    return vorhanden ? { ...gameState, seasonState: { ...gameState.seasonState, playoffSerie: undefined } } : gameState;
  }
  const stand = bucheStrafeVorDemPlayoff(gameState);
  const paarungen = computeLeagueMovement(stand, { frischRechnen: true }).playoff ?? [];
  if (paarungen.length === 0) return gameState;
  const duelle: PlayoffArenaDuell[] = paarungen.map((p, i) => ({
    nr: p.nr,
    liga1TeamId: p.liga1.teamId,
    liga1Rang: p.liga1.rank,
    liga2TeamId: p.liga2.teamId,
    liga2Rang: p.liga2.rank,
    disziplinen: playoffDisziplinenFuerDuell(seasonId, i),
    spiele: [],
  }));
  if (vorhanden && paarungsKennung(vorhanden.duelle) === paarungsKennung(duelle)) return stand;
  return {
    ...stand,
    seasonState: {
      ...stand.seasonState,
      playoffSerie: { seasonId, duelle },
      ...(vorhanden ? { lineupDrafts: ohneVerwaisteAufstellungen(stand, duelle) } : {}),
    },
  };
}

export const standDesDuells = (d: PlayoffArenaDuell) => serienStand(d.liga1TeamId, d.liga2TeamId, d.spiele);
