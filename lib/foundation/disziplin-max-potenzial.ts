import type { GameState, PlayerGeneratorAttributeName, PlayerGeneratorAttributes } from "@/lib/data/olyDataTypes";
import type { PlayerAttributeCeilingPreview } from "@/lib/foundation/player-potential-display-service";
import { PROGRESSION_ATTRIBUTE_ORDER } from "@/lib/training/class-progression-config";
import { attributbogenVon, berechneEignungNachAttributen } from "@/lib/training/eignung-aus-attributen";
import { matrixStandFuer } from "@/lib/player-generator/matrix-stand";

/**
 * MAXIMALES POTENZIAL JE DISZIPLIN (Chris, 21.12.): die Eignung, die ein Spieler hätte, wenn jedes Attribut seine Obergrenze erreicht.
 * Gerechnet mit derselben Engine wie die Trainingsprognose (`berechneEignungNachAttributen`), also im selben Maß wie der Wert heute.
 * Nur wenn ALLE zwölf Obergrenzen voll aufgedeckt sind (eigener, fertig gescouteter Spieler); sonst `null`, nie eine Schätzung.
 * REINE ANZEIGE, ändert nichts im Spielstand.
 */
export function maxEignungJeDisziplin(
  gameState: GameState,
  playerId: string,
  decken: ReadonlyArray<PlayerAttributeCeilingPreview>,
): Map<string, number> | null {
  const spieler = gameState.players.find((p) => p.id === playerId);
  if (!spieler || decken.length === 0) return null;
  const bogen = attributbogenVon(spieler);
  if (!bogen) return null;
  const deckeVon = new Map<PlayerGeneratorAttributeName, number>();
  for (const zeile of decken) {
    if (!zeile.ceilingRevealed || zeile.ceiling == null || !Number.isFinite(zeile.ceiling)) return null;
    deckeVon.set(zeile.attribute, zeile.ceiling);
  }
  const maximal: Record<string, number> = { ...(bogen as Record<string, number>) };
  for (const name of PROGRESSION_ATTRIBUTE_ORDER) {
    const decke = deckeVon.get(name);
    if (decke == null) return null;
    maximal[name] = Math.max(maximal[name] ?? 0, decke);
  }
  const ergebnis = berechneEignungNachAttributen({ players: gameState.players, matrixStand: matrixStandFuer(gameState), playerId, neueAttribute: maximal as unknown as PlayerGeneratorAttributes });
  if (!ergebnis) return null;
  return new Map(Object.entries(ergebnis.nachher));
}
