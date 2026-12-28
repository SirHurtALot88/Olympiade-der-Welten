/**
 * MARKTWERT-BUCHUNG AM SPIELTAG mit FRISCHEM Leistungswert (28.12., Doku `docs/regeln/marktwert.md`).
 *
 * Der Leistungswert (`player.marketValue`) wird beim Laden des Spielstands aus den aktuellen Disziplinwerten neu gerechnet (`repairImportedPlayerData`), im
 * laufenden Server aber nicht nach dem Training eines Spieltags. Das Marktwert-Buch bekam deshalb einen Leistungswert vom letzten Neuladen und hinkte dem Training
 * hinterher (Grimbolt Ironscar: gebuchtes Ziel 31,3 statt 35,4). Darum rechnet die Buchung den Leistungswert selbst nach Rang, genau wie das Laden.
 * Nur das Buch wird geschrieben; `player.marketValue`, Gehalt und Kaderwerte bleiben unberuehrt. Ohne Stempel `marktwertModell` passiert nichts.
 *
 * Nur Server (liest die Formeltabellen).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { schreibeMarktwertBuchFort } from "@/lib/marktwert/marktwert-spielstand";
import { resolveLeagueMarketValueMap } from "@/lib/player-formulas/league-market-value-snapshot";
import { marktwertModellAktivFuer } from "@/lib/resolve/marktwert-modell";

export function bucheMarktwertSpieltag(gameState: GameState, matchdayId: string, ereignisIds?: ReadonlySet<string>): GameState {
  if (!gameState?.seasonState || !marktwertModellAktivFuer(gameState as never, matchdayId)) return gameState;
  const leistungswerte = resolveLeagueMarketValueMap(gameState);
  const frisch: GameState = {
    ...gameState,
    players: gameState.players.map((p) => {
      const lw = leistungswerte.get(p.id);
      return lw == null || lw === p.marketValue ? p : { ...p, marketValue: lw };
    }),
  };
  const gebucht = schreibeMarktwertBuchFort(frisch, matchdayId, ereignisIds);
  if (gebucht === frisch) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, marktwertBuch: (gebucht.seasonState as { marktwertBuch?: unknown }).marktwertBuch } } as GameState;
}
