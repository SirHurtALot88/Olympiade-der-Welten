/**
 * BEI WEM SPIELT ER? Eigene Liga (Kader) und Auslandsklubs, je Spielstand einmal gesammelt. Wer fehlt, ist vereinslos. Offene Angabe,
 * nichts davon liegt im Scouting-Nebel.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { SCHATTEN_STAMM } from "@/lib/schatten/schatten-spielstand";

export type ScoutVerein = { id: string; name: string };

const JE_STAND = new WeakMap<GameState, Map<string, ScoutVerein>>();

export function vereinJeSpieler(gameState: GameState): Map<string, ScoutVerein> {
  let karte = JE_STAND.get(gameState);
  if (karte) return karte;
  karte = new Map();
  const klubNamen = new Map(SCHATTEN_STAMM.map((s) => [s.id, s.name] as const));
  for (const klub of gameState.schattenWelt?.teams ?? []) for (const v of klub.spieler) karte.set(v.p, { id: klub.id, name: klubNamen.get(klub.id) ?? klub.id });
  const teamNamen = new Map(gameState.teams.map((t) => [t.teamId, t.name] as const));
  for (const r of gameState.rosters ?? []) karte.set(r.playerId, { id: r.teamId, name: teamNamen.get(r.teamId) ?? r.teamId });
  JE_STAND.set(gameState, karte);
  return karte;
}
