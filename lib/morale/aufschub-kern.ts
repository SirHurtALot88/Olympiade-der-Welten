/** Teil "gespraech-zwei": darf zu diesem offenen Versprechen um Aufschub gebeten werden? Eine Pruefung fuer Knopf und Buchung. */
import type { GameState } from "@/lib/data/olyDataTypes";
import { aktuelleSaisonId } from "@/lib/ereignisse/buch";
import type { EreignisEintrag } from "@/lib/ereignisse/typen";
import { gespraechZweiAktiv } from "@/lib/morale/beschwerde-vergleich";

/** `null` = ja, sonst der Grund, warum nicht. */
export function darfAufschubBitten(gameState: GameState, eintrag: EreignisEintrag | undefined): string | null {
  if (!gespraechZweiAktiv(gameState)) return "Einen Aufschub gibt es in diesem Spiel nicht.";
  const z = eintrag?.zusage;
  if (!eintrag || !z || z.status !== "offen" || eintrag.seasonId !== aktuelleSaisonId(gameState)) return "Da ist kein offenes Versprechen.";
  if (z.kabine || z.bedingung || z.nurSpieltag) return "Diese Zusage lässt sich nicht verschieben.";
  if (z.aufschub) return "Um Aufschub wurde schon gebeten.";
  if (!z.gebaeude && z.bisSpieltag >= (gameState.season.matchdayIds?.length || 20)) return "Die Saison ist zu Ende.";
  return null;
}
