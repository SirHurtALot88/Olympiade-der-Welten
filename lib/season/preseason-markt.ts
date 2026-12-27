/**
 * DIE KI KAUFT ERST, WENN ALLE MENSCHEN DIE WOCHE „DER GROSSE MARKT“ BEENDET HABEN (P4, 27.12.).
 *
 * Nur Spiele mit Saisonkalender. Bis Preseason Woche 2 zu ist, bleibt das Kauffenster der KI zu; danach stösst
 * `fuehreWochenWirkungAus` den Lauf an (und, falls das ausfällt, die Oberfläche in Woche 3 wie bisher). Saison 1 hat den
 * Start-Draft statt eines Kauffensters. Ohne Menschen (oder wenn alle abgegeben haben) hält nichts zurück, damit reine
 * KI-Läufe weiterspielen können.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { kalenderHaltStand } from "@/lib/season/kalender-halt";
import { kalenderFuer } from "@/lib/season/saison-kalender";

export const KI_WARTET_GRUND = "kalender_markt_offen";

export function kiWartetMitKaeufen(gameState: GameState): boolean {
  if (/season[-_\s]*1\b/i.test(`${gameState.season.id} ${gameState.season.name ?? ""}`)) return false;
  const woche = kalenderFuer(gameState)?.aktuell;
  if (!woche || woche.art !== "preseason" || woche.imBlock > 2) return false;
  return (kalenderHaltStand(gameState)?.wartetAuf.length ?? 0) > 0;
}
