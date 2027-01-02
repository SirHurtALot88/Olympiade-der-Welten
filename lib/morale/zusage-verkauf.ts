/**
 * HINWEIS BEIM VERKAUF: Was passiert mit einem offenen Wort, wenn der Spieler geht? Nur Anzeige, keine Sperre.
 * Die Folge ist die der Abrechnung (`lib/ereignisse/takt.ts` und `takt-kabine.ts`): ist er nicht mehr im Kader, entfällt eine noch
 * offene Zusage ohne Moralabzug (`meldeZusageEnde`, „nicht mehr im Kader“).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { zusageKurz } from "@/lib/ereignisse/zusage-ende";
import { offeneZusagen } from "@/lib/morale/versprechen";

export function zusageVerkaufHinweis(gameState: GameState, teamId: string, playerId: string): string | null {
  const offen = offeneZusagen(gameState, teamId).filter(({ zusage: z }) => z.spielerId === playerId || (z.kabine && "partnerId" in z.kabine && z.kabine.partnerId === playerId));
  if (offen.length === 0) return null;
  const weitere = offen.length > 1 ? ` (und ${offen.length - 1} weitere)` : "";
  return `Zusage offen: ${zusageKurz(offen[0]!.zusage)}${weitere}. Verlässt der Spieler vorher den Kader, entfällt sie ohne Moralabzug.`;
}
