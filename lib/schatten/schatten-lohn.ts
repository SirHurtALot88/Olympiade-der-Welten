/**
 * LOHNKLASSEN fuer die Auslandswelt (Schritt 4, 20.12., Stempel `lohnKlassen`): fuehrt eine Arbeit des Kerns (`schatten-kern.ts`, `auslands-kern.ts`) mit der Lohnkurve dieses Spielstands aus.
 * Mit alten Lohnklassen ist die Kurve `null` und alles bleibt wie bisher. Synchron und verschachtelbar (siehe `mitLohnKurve`).
 */
import { geldGebietWirktFuer, lohnGebietWirktFuer, lohnKlassenRelativFuer } from "@/lib/contracts/gehaltskurve";
import type { GameState } from "@/lib/data/olyDataTypes";
import { auslandGehaltWeltAktivFuer } from "@/lib/resolve/ausland-gehalt-welt";
import { auslandKaderAktivFuer } from "@/lib/resolve/ausland-kader";
import { auslandGeldAktivFuer } from "@/lib/resolve/ausland-geld";
import { mitLohnKurve } from "./schatten-kern";

export function mitLohnKlassen<T>(gameState: Pick<GameState, "players" | "seasonState" | "season">, arbeit: () => T): T {
  return mitLohnKurve(lohnKlassenRelativFuer(gameState), arbeit, auslandGehaltWeltAktivFuer(gameState), auslandGeldAktivFuer(gameState), lohnGebietWirktFuer(gameState), geldGebietWirktFuer(gameState), auslandKaderAktivFuer(gameState));
}
