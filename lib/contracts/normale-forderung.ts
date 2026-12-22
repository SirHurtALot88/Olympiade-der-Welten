/**
 * DIE NORMALE GEHALTSFORDERUNG EINES SPIELERS ohne bestimmten Klub: Grundforderung mal Gehaltskurve, dazu seine Aufschläge (Ego, Potenzial).
 * Dieselben Bausteine wie in der Verhandlung (`contract-negotiation-preview.ts`), ohne alles, was vom Team abhängt.
 * Genutzt als Untergrenze für das Gehalt im Gebot eines Auslandsklubs (22.12., Stempel `auslandMarkt`).
 */
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { forderungAufschlagEingabeFuer, wendeForderungAufschlagAn } from "@/lib/contracts/forderung-aufschlag";
import { gehaltskurveFaktorFuer } from "@/lib/contracts/gehaltskurve";
import { resolvePlayerEconomyContract } from "@/lib/foundation/player-economy-contract";

export function normaleGehaltsForderung(gameState: GameState, player: Player | null | undefined): number {
  if (!player) return 0;
  const basis = resolvePlayerEconomyContract({ player }).expectedSalary;
  if (basis == null || !(basis > 0)) return 0;
  const mitKurve = basis * gehaltskurveFaktorFuer(gameState, player);
  return Math.round(wendeForderungAufschlagAn(mitKurve, forderungAufschlagEingabeFuer(gameState, player)).forderung * 100) / 100;
}

/** Dieselbe Rechnung als Nachschlagen nach Kennung, je Spieler einmal gerechnet (der Handel fragt Tausende Male). */
export function normaleForderungNachKennung(gameState: GameState): (playerId: string) => number {
  const spieler = new Map(gameState.players.map((p) => [p.id, p] as const));
  const gemerkt = new Map<string, number>();
  return (id) => {
    let wert = gemerkt.get(id);
    if (wert === undefined) {
      wert = normaleGehaltsForderung(gameState, spieler.get(id));
      gemerkt.set(id, wert);
    }
    return wert;
  };
}
