/**
 * FREMDE SPIELER IM SPANNEN-SPIEL (23.12.): die Brücke für Listen, Aufstellung und Arena (Spieler, Team-Ansichten, Gegner, Arena).
 * KEINE EIGENE RECHNUNG: alle Spannen kommen aus `scout-sicht.ts` (wie Profil, Markt, Ränge). Hier nur die Frage „ist der Spieler für
 * dieses Team verdeckt?“, ein Zwischenspeicher je Spielstand und die Schreibweise. Alte Spielstände, „Fog of War aus“ und eigene
 * Spieler liefern `null`: dann gilt die bisherige Anzeige.
 *
 * Reine Anzeige: nichts hier schreibt in den Spielstand oder ändert eine Wertung.
 */
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { marktwertSummeVerdeckt, type MwAnzeige } from "@/lib/marktwert/marktwert-anzeige";
import { potenzialAnzeigeFuer } from "@/lib/foundation/potenzial-anzeige";
import { isScoutingNebelAus } from "@/lib/market/transfermarkt-nebel-einstellung";
import { scoutSpannenAktivFuer } from "@/lib/resolve/scout-spannen";
import { scoutPotenzialWert } from "@/lib/scouting/scout-potenzial-wert";
import { istEigenerSpieler, scoutListenSichtFuer, scoutSichtFuer, type ScoutListenSicht } from "@/lib/scouting/scout-sicht";
import type { Spanne } from "@/lib/scouting/scout-spanne";

type SpielerWerte = Pick<Player, "id" | "disciplineRatings" | "currentDisciplineValues" | "coreStats" | "attributeSheetStats">;

/** Ob `teamId` diesen Spieler nur als Spanne sehen darf. Ohne Team (`null`) weiß niemand etwas. */
export function scoutFremdVerdeckt(gameState: GameState, teamId: string | null | undefined, playerId: string): boolean {
  if (!scoutSpannenAktivFuer(gameState) || isScoutingNebelAus(gameState)) return false;
  return !(teamId && istEigenerSpieler(gameState, teamId, playerId));
}

const SPEICHER = new WeakMap<object, Map<string, ScoutListenSicht>>();

/** Die Spannen eines verdeckten Spielers (Disziplinen, Achsen, Attribute, Stärke); `null`, wenn er exakt gezeigt wird. */
export function scoutFremdSichtFuer(gameState: GameState, teamId: string | null | undefined, player: SpielerWerte): ScoutListenSicht | null {
  if (!scoutFremdVerdeckt(gameState, teamId, player.id)) return null;
  let jeStand = SPEICHER.get(gameState);
  if (!jeStand) SPEICHER.set(gameState, (jeStand = new Map()));
  const schluessel = `${teamId ?? ""}|${player.id}`;
  let sicht = jeStand.get(schluessel);
  if (!sicht) {
    sicht = scoutListenSichtFuer(gameState, teamId ?? "", player, { staerke: potenzialAnzeigeFuer(gameState, player.id)?.staerke ?? null });
    jeStand.set(schluessel, sicht);
  }
  return sicht;
}

/** Potenzial-Spanne (teurer, darum getrennt): dieselben Eingaben wie im Profil. */
export function scoutFremdPotenzialFuer(gameState: GameState, teamId: string | null | undefined, player: Player): Spanne | null {
  if (!scoutFremdVerdeckt(gameState, teamId, player.id)) return null;
  return scoutSichtFuer(gameState, teamId ?? "", player, {
    staerke: potenzialAnzeigeFuer(gameState, player.id)?.staerke ?? null,
    potenzial: scoutPotenzialWert(gameState, player),
  }).potenzial;
}

/** „45“ bzw. „30–50“. */
export const spannenText = (s: Pick<Spanne, "von" | "bis">): string => (s.von === s.bis ? String(s.von) : `${s.von}–${s.bis}`);

/**
 * Kaderwert eines fremden Teams im Spannen-Spiel: die Summe der sichtbaren Marktwert-Spannen seiner Spieler (dieselben wie in Profil und
 * Liste). `null`, wenn nichts verschleiert ist: dann gilt die genaue Zahl wie bisher (eigenes Team, alte Spielstände, Fog of War aus).
 */
export function scoutKaderwertSpanneFuer(gameState: GameState, teamId: string): MwAnzeige | null {
  if (!scoutSpannenAktivFuer(gameState)) return null;
  const ids = new Set(gameState.rosters.filter((r) => r.teamId === teamId).map((r) => r.playerId));
  return marktwertSummeVerdeckt(gameState.players.filter((p) => ids.has(p.id)).map((p) => p.marktwertAnzeige));
}
