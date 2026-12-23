/**
 * WAS EIN KLUB UEBER FREMDE SPIELER WEISS (22.12.): die EINE Stelle, an der Gebote und Handel den Wert eines Spielers lesen, der nicht im eigenen Kader ist.
 *
 * Chris 22.12.: „KI darf nur das sehen was ein Spieler auch sehen darf -> somit ist Scouting der wichtige Faktor um gute Angebote zu machen“.
 * Heute sind das die wahren Werte; der Thread „KI nur Gescoutetes sehen lassen“ setzt hier seine Scouting-Schätzung ein (Auslandsklubs haben noch keinen Scouting-Speicher).
 * Potenzial liest niemand; der Kauf nach Bedarf (`bedarf.ts`) liest Marktwert, Alter und die vier Kernwerte.
 */
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import type { GameState } from "@/lib/data/olyDataTypes";
import { marktwertFuer } from "@/lib/marktwert/marktwert-spielstand";
import type { SpielerBild } from "@/lib/schatten/bedarf";

export type FremdWert = (klubId: string, playerId: string) => number | undefined;

export function fremdeWerte(wahrerMarktwert: (playerId: string) => number | undefined): FremdWert {
  return (_klubId, playerId) => wahrerMarktwert(playerId);
}

/** Marktwert, Alter und Kernwerte eines Spielers, wie dieser Klub sie sieht. */
export type FremdBild = (klubId: string, playerId: string) => SpielerBild | undefined;

export function fremdeBilder(gameState: GameState): FremdBild {
  const spielerJeId = new Map(gameState.players.map((p) => [p.id, p] as const));
  const gemerkt = new Map<string, SpielerBild>();
  return (_klubId, playerId) => {
    const schon = gemerkt.get(playerId);
    if (schon) return schon;
    const spieler = spielerJeId.get(playerId);
    if (!spieler) return undefined;
    const bild: SpielerBild = { id: playerId, mw: marktwertFuer(gameState, spieler), alter: alterVonSpieler(gameState, playerId), kern: spieler.coreStats };
    gemerkt.set(playerId, bild);
    return bild;
  };
}
