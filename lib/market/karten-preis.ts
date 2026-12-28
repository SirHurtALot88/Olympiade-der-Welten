/**
 * DER PREIS VON DER KARTE: ab wann ein gelisteter Spieler heute wirklich zu haben ist (mit „Zu haben“ samt Nachlass, auf 0,1 C aufgerundet),
 * sonst der ausgeschriebene Preis; `null`, wenn er nicht gelistet ist. EINE Quelle für „Zu haben“-Karte, Verhandlungstisch und Angebotsfenster.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { listenAnnahmeAb } from "@/lib/market/ki-markt-annahme";
import { ausgeschriebenerPreis } from "@/lib/market/transferliste-markt";
import { zuHabenAktivFuer } from "@/lib/resolve/zu-haben";

export function kartenPreis(gameState: GameState, teamId: string, playerId: string): number | null {
  const schild = ausgeschriebenerPreis(gameState, teamId, playerId);
  if (schild == null) return null;
  return zuHabenAktivFuer(gameState) ? Math.ceil(listenAnnahmeAb(gameState, teamId, playerId, schild) * 10 - 1e-6) / 10 : schild;
}
