import { getTransferControlSettings as getTeamControlSettings } from "@/lib/ai/ki-delegierte-transfers";
import { PRESEASON_REPAIR_MARKET_VALUE_CAP } from "@/lib/ai/chunked-redraft-topup-service";
import type { GameState } from "@/lib/data/olyDataTypes";
import { resolvePlayerEconomyContract } from "@/lib/foundation/player-economy-contract";
import { pflichtKaderFuer } from "@/lib/finance/vorstand-budgetfreigabe";
import { executeLocalTransfermarktBuy, previewLocalTransfermarktBuy } from "@/lib/market/transfermarkt-local-service";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import type { PersistenceService } from "@/lib/persistence/types";
import { kiNotkaderAktivFuer } from "@/lib/resolve/ki-notkader";
import { schattenSpielerIds } from "@/lib/schatten/schatten-spielstand";

/**
 * KI-NOTKADER (22.12., Stempel `kiNotkader`, Rueckweg `OLY_KI_NOTKADER=alt`, Doku `docs/regeln/ki-notkader.md`).
 *
 * Hat ein KI-Team vor einem Spieltag weniger als den Pflichtkader (11) Spieler, fuellt es SOFORT auf 11 auf, auch ausserhalb des Fensters
 * (Vorbild Football Manager: Vereinslose gehen immer). Gekauft wird nur ueber den normalen Kaufweg (`previewLocalTransfermarktBuy` / `executeLocalTransfermarktBuy`),
 * nur Vereinslose (nie ein Auslandsspieler), guenstigstes Gehalt zuerst. Im Notstand muss die Kasse nicht das ganze Jahresgehalt tragen, nur die ersten
 * `NOTKADER_RATEN` Spieltagsraten (Gehalt / Spieltage der Saison); ins Minus geht kein Team. Die Grenze von 4 Kaeufen je Lauf des Fenster-Auffuellens gilt hier nicht.
 * Kein Mensch-Team und keines mit delegiertem Bereich: es fasst nur Teams mit `controlMode === "ai"` an.
 */
export const AI_NOTKADER_TRANSFER_SOURCE = "ai_mindestkader_ersatz";
/** So viele Spieltagsraten des Gehalts muss die Kasse im Notstand tragen. */
export const NOTKADER_RATEN = 5;
/** Spieltage je Saison fuer die Rate (20 im Spielplan). */
export const NOTKADER_SPIELTAGE = 20;
/** So viele Kandidaten (guenstigstes Gehalt zuerst) probiert der Kaufweg je Platz. */
export const NOTKADER_MAX_VERSUCHE_JE_PLATZ = 60;

export type AiNotkaderTeamResult = { teamId: string; rosterBefore: number; ziel: number; boughtPlayerIds: string[]; skipReason: string | null };
export type AiNotkaderSummary = { teams: AiNotkaderTeamResult[]; playersBoughtTotal: number };

/** Die Kasse traegt im Notstand die ersten Raten des Gehalts (rein, damit der Test die Zahl prueft). */
export function notkaderKasseReicht(cash: number, salary: number): boolean {
  return cash - (Math.max(0, salary) * NOTKADER_RATEN) / NOTKADER_SPIELTAGE >= 0;
}

/** Fuellt ein Team auf den Pflichtkader auf. Ohne Stempelpruefung (die macht `fuelleKiNotkader`); fuer Messsonden. */
export function fuelleNotkaderFuerTeam(input: { saveId: string; seasonId: string; teamId: string }): AiNotkaderTeamResult {
  const { saveId, seasonId, teamId } = input;
  const start = createPersistenceService().getSaveById(saveId);
  const ziel = start ? pflichtKaderFuer(start.gameState) : 0;
  const rosterBefore = start ? start.gameState.rosters.filter((entry) => entry.teamId === teamId).length : 0;
  const boughtPlayerIds: string[] = [];
  let skipReason: string | null = null;
  const abgelehnt = new Set<string>();
  for (let platz = rosterBefore; platz < ziel; platz += 1) {
    const frisch = createPersistenceService().getSaveById(saveId);
    const state: GameState | undefined = frisch?.gameState;
    const team = state?.teams.find((entry) => entry.teamId === teamId);
    if (!state || !team) {
      skipReason = "team_not_found";
      break;
    }
    const cash = team.cash ?? 0;
    const vergeben = new Set<string>([...state.rosters.map((entry) => entry.playerId), ...schattenSpielerIds(state)]);
    const kandidaten = state.players
      .filter((player) => !vergeben.has(player.id) && !abgelehnt.has(player.id))
      .map((player) => ({
        player,
        marketValue: resolvePlayerEconomyContract({ player }).marketValue ?? 0,
        salary: player.salaryDemand ?? player.displaySalary ?? 0,
      }))
      .filter((entry) => entry.marketValue > 0 && entry.marketValue <= PRESEASON_REPAIR_MARKET_VALUE_CAP && entry.salary > 0 && entry.marketValue + (entry.salary * NOTKADER_RATEN) / NOTKADER_SPIELTAGE <= cash)
      .sort((links, rechts) => links.salary - rechts.salary || (rechts.player.rating ?? 0) - (links.player.rating ?? 0));
    if (kandidaten.length === 0) {
      skipReason = "no_affordable_candidate";
      break;
    }
    let gekauft = false;
    for (const kandidat of kandidaten.slice(0, NOTKADER_MAX_VERSUCHE_JE_PLATZ)) {
      const params = { saveId, seasonId, teamId, playerId: kandidat.player.id, transferSource: AI_NOTKADER_TRANSFER_SOURCE };
      const vorschau = previewLocalTransfermarktBuy(params);
      if (!vorschau.canBuy) {
        skipReason = vorschau.blockingReasons[0] ?? "buy_preview_blocked";
        abgelehnt.add(kandidat.player.id);
        continue;
      }
      const ergebnis = executeLocalTransfermarktBuy(params);
      if (!ergebnis.canBuy || !ergebnis.transferCreated) {
        skipReason = ergebnis.blockingReasons?.[0] ?? "buy_execute_failed";
        abgelehnt.add(kandidat.player.id);
        continue;
      }
      boughtPlayerIds.push(kandidat.player.id);
      skipReason = null;
      gekauft = true;
      break;
    }
    if (!gekauft) break;
  }
  return { teamId, rosterBefore, ziel, boughtPlayerIds, skipReason };
}

/** Vor einem Spieltag: jedes KI-Team unter dem Pflichtkader wird aufgefuellt. Ohne Stempel `neu` ein Nichtstun. */
export function fuelleKiNotkader(input: { saveId: string; persistence?: PersistenceService }): AiNotkaderSummary {
  const teams: AiNotkaderTeamResult[] = [];
  const start = (input.persistence ?? createPersistenceService()).getSaveById(input.saveId);
  if (!start || !kiNotkaderAktivFuer(start.gameState)) return { teams, playersBoughtTotal: 0 };
  const seasonId = start.gameState.season.id;
  const pflicht = pflichtKaderFuer(start.gameState);
  for (const team of start.gameState.teams) {
    const rosterBefore = start.gameState.rosters.filter((entry) => entry.teamId === team.teamId).length;
    if (rosterBefore >= pflicht) continue;
    if (getTeamControlSettings(start.gameState, team.teamId)?.controlMode !== "ai") continue;
    teams.push(fuelleNotkaderFuerTeam({ saveId: input.saveId, seasonId, teamId: team.teamId }));
  }
  return { teams, playersBoughtTotal: teams.reduce((summe, eintrag) => summe + eintrag.boughtPlayerIds.length, 0) };
}
