/**
 * VORVERTRAG, ALTER (22.12.): wie weit ein KI- oder Auslandsklub bei Alten und Spielern im Abbau geht. Er zahlt hoechstens `faktor` mal das Marktgehalt und bindet
 * sich hoechstens `maxLaufzeit` Saisons. Ohne bekanntes Alter keine Grenze. Zahlen sind Vorschlaege, ungemessen.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import { alterSaisonFuer } from "@/lib/training/entwicklung-alter-tag";

export function vorvertragAltersGrenze(alter: number | null, imAbbau: boolean): { faktor: number; maxLaufzeit: number } {
  const jahre = alter ?? 0;
  const faktor = jahre >= 35 ? 0.95 : jahre >= 33 ? 1.05 : jahre >= 30 ? 1.2 : 1.6;
  const maxLaufzeit = jahre >= 35 ? 1 : jahre >= 32 || imAbbau ? 2 : 5;
  return { faktor: imAbbau ? Math.round(faktor * 0.9 * 1000) / 1000 : faktor, maxLaufzeit };
}

export function vorvertragAltersGrenzeFuer(gameState: GameState, playerId: string): { faktor: number; maxLaufzeit: number } {
  const player = gameState.players.find((p) => p.id === playerId);
  const imAbbau = player ? (alterSaisonFuer(gameState, player)?.imAbbau ?? false) : false;
  return vorvertragAltersGrenze(alterVonSpieler(gameState, playerId), imAbbau);
}
