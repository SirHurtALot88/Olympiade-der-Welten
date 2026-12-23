/**
 * DIE EINE GEHALTSRECHNUNG (Chris 22.12.: „es darf ja nur ein Gehalt geben“): Grundgehalt des Spielers mal Gehaltskurve. Damit rechnen die Buchung eines Kaufs,
 * die KI beim Planen (Draft, Fenster, Notkader) und die Anzeige (Markt, Draft-Brett, Scouting). Verhandlungs-Bedingungen (Laufzeit, Form, Klausel, Aufschläge) kommen
 * beim Vertrag dazu.
 *
 * Vorher las die KI das Grundgehalt OHNE Kurve: gemessen am Startdraft für 493 von 591 Picks mehr als 10 % zu hoch (schwache Spieler das Zwei- bis Dreifache),
 * sie hielt ihren Gehaltstopf für voll. `salaryDemand` nie direkt als Preis eines Vertrags lesen (Wächter `tests/eine-gehaltsrechnung.test.ts`).
 *
 * Für einen Spieler UNTER VERTRAG gilt nicht diese Zahl, sondern das Vertragsgehalt (`RosterEntry.salary`).
 */
import { gehaltskurveFaktorFuer, gehaltskurveNormFuer } from "@/lib/contracts/gehaltskurve";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { spielerWirtschaftGemerkt } from "@/lib/foundation/player-economy-contract";

type GehaltsStand = Parameters<typeof gehaltskurveFaktorFuer>[0];

/**
 * `norm`: die Normierung der Kurve hängt am Kaderstand; eine Seite, deren Kader den Server-Stand nachlaufen, rechnet mit der Normierung des Servers.
 * `null` nur, wenn der Spieler kein Grundgehalt hat.
 */
export function grundGehaltFuer(gameState: GehaltsStand, player: Player, norm?: number | null): number | null {
  // Gemerkt je Spieler: die KI fragt beim Planen jeden Spieler des Markts bei jedem Pick (sonst wird das Vorrechnen im Draft spuerbar langsam).
  const grund = spielerWirtschaftGemerkt(player).salary;
  if (grund == null) return null;
  let faktor = gehaltskurveFaktorFuer(gameState, player);
  if (faktor !== 1 && norm != null) {
    const eigene = gehaltskurveNormFuer(gameState as GameState);
    if (eigene !== norm) faktor = (faktor / eigene) * norm;
  }
  return faktor !== 1 ? Number((grund * faktor).toFixed(2)) : grund;
}
