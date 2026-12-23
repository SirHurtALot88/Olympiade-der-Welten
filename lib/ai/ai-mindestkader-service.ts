import { isPreseasonRepairCandidateEligible, PRESEASON_REPAIR_MARKET_VALUE_CAP } from "@/lib/ai/chunked-redraft-topup-service";
import { grundGehaltFuer } from "@/lib/contracts/grund-gehalt";
import { getTransferControlSettings as getTeamControlSettings } from "@/lib/ai/ki-delegierte-transfers";
import { resolveSpitzenbedarf } from "@/lib/ai/ki-schonung-reha-regeln";
import type { GameState } from "@/lib/data/olyDataTypes";
import { resolvePlayerEconomyContract } from "@/lib/foundation/player-economy-contract";
import { schattenSpielerIds } from "@/lib/schatten/schatten-spielstand";
import { kaufRahmen } from "@/lib/finance/vorstand-budgetfreigabe";
import { getTeamPlayerMax } from "@/lib/foundation/roster-limits";
import { executeLocalTransfermarktBuy, previewLocalTransfermarktBuy } from "@/lib/market/transfermarkt-local-service";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { kiMindestkaderFuer } from "@/lib/resolve/ki-mindestkader";
import { klubWissenFuer } from "@/lib/scouting/klub-wissen";

/**
 * KI-MINDESTKADER (18.12., Stempel `kiMindestkader`, Rueckweg `OLY_KI_MINDESTKADER=alt`).
 *
 * BEFUND (PR #2478): KI-Teams P-S, R-L und B-P hatten nur 11 Spieler. An Spieltagen mit 6+5 Plaetzen
 * (Spitzenbedarf 11) fehlt dann jeder Ersatz; bei Sperre oder Verletzung bleibt ein Platz leer.
 *
 * REGEL: Die KI haelt ihren Kader auf mindestens `Spitzenbedarf + 2` (Spitzenbedarf = hoechste Summe der
 * Spieltagsplaetze im Spielplan der Saison, `resolveSpitzenbedarf`), hoechstens aber das Kadermaximum.
 * Gekauft wird NUR ueber den normalen Kaufweg (`previewLocalTransfermarktBuy` / `executeLocalTransfermarktBuy`):
 * echter Marktpreis, echtes Gehalt, Vorstands-Freigabe und Kassenpruefung gelten wie sonst. Ein Team ohne Geld
 * bleibt duenn, das ist ein zulaessiges Ergebnis. Es wird nie verkauft und nie ein Mensch-Team angefasst (Spieler ohne Kader haben keinen Verletzungsstand).
 *
 * Gekauft wird der teuerste noch bezahlbare Spieler unter der Reparatur-Obergrenze
 * (`PRESEASON_REPAIR_MARKET_VALUE_CAP`), der hoechstens die Haelfte der Kasse kostet, damit ein Team seine
 * Kasse nicht fuer Bankspieler leert. Das ist ausdruecklich KEIN Fuell-Lauf mit eigener Bewertung (Chris:
 * „keine Filler“): es sind wenige Zukaeufe pro Team, nur dort, wo der Kader unter der Marke liegt.
 *
 * KI_KLUB_WISSEN (22.12.): „teuerster“ und „Staerke je Gehalt“ nach dem, was der Klub weiss (Schaetzung), nicht nach den echten Werten. Ob die
 * Kasse reicht, prueft weiter der echte Preis: den nennt der Kaufweg wie beim Menschen.
 */

export const AI_MINDESTKADER_TRANSFER_SOURCE = "ai_mindestkader_ersatz";
/** Ersatzspieler ueber dem Spitzenbedarf. */
export const KI_MINDESTKADER_ERSATZ = 2;
/** Hoechstens so viele Zukaeufe je Team und Lauf (die Sicherung gegen einen Endlos-Lauf). */
export const KI_MINDESTKADER_MAX_KAEUFE_JE_TEAM = 4;
/** So viele Kandidaten (teuerster zuerst) probiert der Kaufweg je Platz, bevor das Team als „duenn“ gemeldet wird. */
export const KI_MINDESTKADER_MAX_VERSUCHE_JE_PLATZ = 60;
/** Liegt der freie Gehaltsrahmen darunter, waehlt die KI nach Staerke je Gehalt statt nach dem hoechsten Marktwert. */
export const KI_MINDESTKADER_ENGER_GEHALTSRAHMEN = 2;
/** Ein Zukauf darf hoechstens diesen Anteil der Kasse kosten. */
export const KI_MINDESTKADER_KASSEN_ANTEIL = 0.5;

/** Zielgroesse: Spitzenbedarf + 2, nie ueber dem Kadermaximum des Teams. */
export function resolveMindestkaderZiel(gameState: GameState, teamId: string): number {
  const team = gameState.teams.find((entry) => entry.teamId === teamId);
  const identity = gameState.teamIdentities.find((entry) => entry.teamId === teamId);
  const ziel = resolveSpitzenbedarf(gameState) + KI_MINDESTKADER_ERSATZ;
  return Math.min(ziel, getTeamPlayerMax(team, identity));
}

export type AiMindestkaderTeamResult = {
  teamId: string;
  rosterBefore: number;
  ziel: number;
  boughtPlayerIds: string[];
  totalSpend: number;
  skipReason: string | null;
};

export type AiMindestkaderSummary = {
  teams: AiMindestkaderTeamResult[];
  playersBoughtTotal: number;
  totalSpend: number;
  warnings: string[];
};

function roundMoney(value: number) {
  return Math.round(value * 100) / 100;
}

export function applyAiMindestkader(input: { saveId: string; seasonId: string; aiTeamIds: string[] }): AiMindestkaderSummary {
  const teams: AiMindestkaderTeamResult[] = [];
  const warnings: string[] = [];
  let playersBoughtTotal = 0;
  let totalSpend = 0;

  const start = createPersistenceService().getSaveById(input.saveId);
  if (!start) {
    return { teams, playersBoughtTotal, totalSpend, warnings: ["mindestkader:save_not_found"] };
  }
  // Rueckweg: ohne den neuen Stempel bleibt alles wie vorher (Regel steht im Spielstand, nie in einer Prozessvariable).
  if (kiMindestkaderFuer(start.gameState) !== "neu") {
    return { teams, playersBoughtTotal, totalSpend, warnings };
  }

  for (const teamId of input.aiTeamIds) {
    const persistence = createPersistenceService();
    const latest = persistence.getSaveById(input.saveId);
    if (!latest) {
      warnings.push(`mindestkader:${teamId}:save_not_found`);
      continue;
    }
    // Gegenprobe wie beim Verletzungs-Topup: nie fuer ein Mensch- oder Manuell-Team kaufen.
    if (getTeamControlSettings(latest.gameState, teamId)?.controlMode !== "ai") continue;

    const rosterBefore = latest.gameState.rosters.filter((entry) => entry.teamId === teamId).length;
    const ziel = resolveMindestkaderZiel(latest.gameState, teamId);
    if (rosterBefore >= ziel) continue;

    const boughtPlayerIds: string[] = [];
    let teamSpend = 0;
    let skipReason: string | null = null;
    const gesucht = Math.min(ziel - rosterBefore, KI_MINDESTKADER_MAX_KAEUFE_JE_TEAM);

    // Kandidaten, die der Kaufweg abgelehnt hat (z. B. Spieler eines Auslandsklubs, im selben Saisonwechsel entlassen, Gehaltsrahmen): der naechste Versuch nimmt den naechsten Kandidaten, statt den Lauf zu beenden.
    const abgelehnt = new Set<string>();
    for (let versuch = 0; versuch < gesucht; versuch += 1) {
      const frisch = createPersistenceService().getSaveById(input.saveId);
      if (!frisch) {
        skipReason = "save_not_found";
        break;
      }
      const state = frisch.gameState;
      const team = state.teams.find((entry) => entry.teamId === teamId) ?? null;
      if (!team) {
        skipReason = "team_not_found";
        break;
      }
      const cash = team.cash ?? 0;
      // Nur echte Vereinslose: Spieler der Auslandsklubs (Schatten-Welt) sind nicht verfuegbar (22.12.: der teuerste "Kandidat" war regelmaessig ein Auslandsspieler, der Lauf brach beim ersten Fehlschlag ab).
      const vergeben = new Set<string>([...state.rosters.map((entry) => entry.playerId), ...schattenSpielerIds(state)]);
      const kandidaten = state.players
        .filter((player) => !vergeben.has(player.id) && !abgelehnt.has(player.id))
        .map((player) => ({ player, marketValue: resolvePlayerEconomyContract({ player }).marketValue ?? 0 }))
        .filter(
          (entry) =>
            entry.marketValue > 0 &&
            entry.marketValue <= PRESEASON_REPAIR_MARKET_VALUE_CAP &&
            entry.marketValue <= cash * KI_MINDESTKADER_KASSEN_ANTEIL &&
            isPreseasonRepairCandidateEligible({ marketValue: entry.marketValue, teamCash: cash }),
        )
        .sort((links, rechts) => rechts.marketValue - links.marketValue);
      const wissen = klubWissenFuer(state, teamId);
      if (wissen) {
        const geschaetzt = new Map(kandidaten.map((entry) => [entry.player.id, wissen.spieler(entry.player).marktwert]));
        kandidaten.sort((links, rechts) => geschaetzt.get(rechts.player.id)! - geschaetzt.get(links.player.id)!);
      }
      // Team ohne Luft im Gehaltsrahmen (Stempel `mindestkaderAusnahme` laesst den Kauf trotzdem zu): nicht den teuersten nehmen, sondern gute Eignung bei kleinem Gehalt (Staerke je Gehalt).
      const rahmen = kaufRahmen(state, teamId);
      if (rahmen.gedeckelt && rahmen.gehaltFrei <= KI_MINDESTKADER_ENGER_GEHALTSRAHMEN) {
        const staerke = wissen ? new Map(kandidaten.map((e) => [e.player.id, wissen.staerke(e.player)])) : null;
        const wert = (e: (typeof kandidaten)[number]) => (staerke ? staerke.get(e.player.id)! : (e.player.rating ?? 0)) / ((grundGehaltFuer(state, e.player) ?? e.player.displaySalary ?? 1) + 1);
        kandidaten.sort((links, rechts) => wert(rechts) - wert(links));
      }
      if (kandidaten.length === 0) {
        skipReason = "no_affordable_candidate";
        break;
      }

      let gekauft = false;
      let letzterGrund: string | null = null;
      for (const kandidat of kandidaten.slice(0, KI_MINDESTKADER_MAX_VERSUCHE_JE_PLATZ)) {
        const params = {
          saveId: input.saveId,
          seasonId: input.seasonId,
          teamId,
          playerId: kandidat.player.id,
          transferSource: AI_MINDESTKADER_TRANSFER_SOURCE,
        };
        const vorschau = previewLocalTransfermarktBuy(params);
        if (!vorschau.canBuy) {
          letzterGrund = vorschau.blockingReasons[0] ?? "buy_preview_blocked";
          abgelehnt.add(kandidat.player.id);
          continue;
        }
        const ergebnis = executeLocalTransfermarktBuy(params);
        if (!ergebnis.canBuy || !ergebnis.transferCreated) {
          letzterGrund = ergebnis.blockingReasons?.[0] ?? "buy_execute_failed";
          abgelehnt.add(kandidat.player.id);
          continue;
        }
        boughtPlayerIds.push(kandidat.player.id);
        teamSpend = roundMoney(teamSpend + kandidat.marketValue);
        gekauft = true;
        break;
      }
      if (!gekauft) {
        skipReason = letzterGrund ?? "buy_preview_blocked";
        break;
      }
    }

    playersBoughtTotal += boughtPlayerIds.length;
    totalSpend = roundMoney(totalSpend + teamSpend);
    teams.push({ teamId, rosterBefore, ziel, boughtPlayerIds, totalSpend: teamSpend, skipReason });
    if (rosterBefore + boughtPlayerIds.length < ziel) {
      warnings.push(`mindestkader:${teamId}:unter_ziel:${rosterBefore + boughtPlayerIds.length}/${ziel}${skipReason ? `:${skipReason}` : ""}`);
    }
  }

  return { teams, playersBoughtTotal, totalSpend, warnings };
}
