/**
 * HINWEIS „FAST AUSGEREIFT“ VOR DEM KAUF (29.12.). Reine Anzeige, keine Wertung.
 *
 * Er rechnet mit genau den zwei Zahlen, die das Scouting des Klubs zeigt (Stärke und Potenzial, `potenzial-anzeige.ts` bzw.
 * die Scouting-Spannen), damit er ihnen nie widerspricht und nichts verrät, was dort nicht steht: Er erscheint nur, wenn das
 * obere Ende des Potenzials höchstens `TALENT_REIFE_LUFT` Punkte über dem unteren Ende der Stärke liegt. Unter Stufe
 * `TALENT_REIFE_STUFE` weiß der Klub zu wenig, dann steht nichts da.
 */
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import { potenzialAnzeigeFuer } from "@/lib/foundation/potenzial-anzeige";
import { isScoutingNebelAus } from "@/lib/market/transfermarkt-nebel-einstellung";
import { scoutSpannenAktivFuer } from "@/lib/resolve/scout-spannen";
import { computeCurrentAbilityScore } from "@/lib/scouting/current-ability-score";
import { getEffectiveScoutingLevel } from "@/lib/scouting/scouting-reveal-state";
import { sichtbarerBereich } from "@/lib/scouting/scout-auftraege";
import { scoutFremdPotenzialFuer, scoutFremdSichtFuer, scoutFremdVerdeckt } from "@/lib/scouting/scout-fremd";
import { potenzialSpanneFuerSpieler } from "@/lib/scouting/scout-potenzial";
import { scoutSpannenStufeFuer } from "@/lib/scouting/scout-sicht";

/** Höchstens so viele angezeigte Punkte Luft, damit der Hinweis erscheint. */
export const TALENT_REIFE_LUFT = 10;
export const TALENT_REIFE_STUFE = 2;
/** Ab dieser Stufe ohne „Vermutlich“. */
const SICHER_STUFE = 4;
/** Nur bei Jüngeren: bei älteren erwartet niemand mehr Sprünge. */
export const TALENT_REIFE_ALTER_BIS = 25;

export type TalentReife = { text: string; titel: string };

type Spanne = { von: number; bis: number };
/** Die Spannen, die die Seite schon zeigt (Scouting-Spannen eines fremden Spielers). */
export type GezeigteSpannen = { staerke?: Spanne | null; potenzial?: Spanne | null } | null;

/** Unteres Ende der Stärke und oberes Ende des Potenzials, so wie `teamId` sie sieht. */
function gezeigteLuft(gameState: GameState, teamId: string, player: Player, stufe: number, genau: boolean, gezeigt: GezeigteSpannen): number | null {
  if (!genau && scoutFremdVerdeckt(gameState, teamId, player.id)) {
    const staerke = gezeigt ? gezeigt.staerke : scoutFremdSichtFuer(gameState, teamId, player)?.staerke;
    const potenzial = gezeigt ? gezeigt.potenzial : scoutFremdPotenzialFuer(gameState, teamId, player);
    return staerke && potenzial ? potenzial.bis - staerke.von : null;
  }
  const anzeige = potenzialAnzeigeFuer(gameState, player.id);
  if (!anzeige || anzeige.potenzial == null) return null;
  if (genau) return Math.round(anzeige.potenzial) - Math.round(anzeige.staerke);
  const spanne = potenzialSpanneFuerSpieler(gameState, player, stufe * 20);
  const heute = computeCurrentAbilityScore(player.coreStats);
  if (!spanne || heute == null) return null;
  const bereich = sichtbarerBereich(Math.round(heute), stufe, false);
  const staerke = anzeige.staerkeSpanne(bereich.von, bereich.bis);
  const potenzial = anzeige.potenzialSpanne(spanne.von, spanne.bis);
  return potenzial ? potenzial.bis - staerke.von : null;
}

export function talentReifeFuer(gameState: GameState | null | undefined, teamId: string | null | undefined, playerId: string, gezeigt: GezeigteSpannen = null): TalentReife | null {
  if (!gameState || !teamId) return null;
  const player = gameState.players.find((p) => p.id === playerId);
  if (!player) return null;
  const alter = alterVonSpieler(gameState, playerId);
  if (alter != null && alter > TALENT_REIFE_ALTER_BIS) return null;
  const eigen = gameState.rosters.some((r) => r.teamId === teamId && r.playerId === playerId);
  const genau = eigen || isScoutingNebelAus(gameState);
  const stufe = genau
    ? 5
    : scoutSpannenAktivFuer(gameState)
      ? scoutSpannenStufeFuer(gameState, teamId, playerId)
      : getEffectiveScoutingLevel(gameState, teamId, playerId);
  if (stufe < TALENT_REIFE_STUFE) return null;
  const luft = gezeigteLuft(gameState, teamId, player, stufe, genau, gezeigt);
  if (luft == null || luft > TALENT_REIFE_LUFT) return null;
  const sicher = stufe >= SICHER_STUFE;
  return {
    text: sicher ? "Fast ausgereift" : "Vermutlich fast ausgereift",
    titel:
      "Nach eurem Scouting liegt selbst das beste Potenzial nur knapp über der heutigen Stärke. Viel Zuwachs ist nicht mehr zu erwarten. Eine Schätzung, keine Garantie.",
  };
}
