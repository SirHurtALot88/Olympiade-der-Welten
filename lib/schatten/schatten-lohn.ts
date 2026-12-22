/**
 * LOHNKLASSEN fuer die Auslandswelt (Schritt 4, 20.12., Stempel `lohnKlassen`): fuehrt eine Arbeit des Kerns (`schatten-kern.ts`, `auslands-kern.ts`) mit der Lohnkurve dieses Spielstands aus.
 * Mit alten Lohnklassen ist die Kurve `null` und alles bleibt wie bisher. Synchron und verschachtelbar (siehe `mitLohnKurve`).
 */
import { geldGebietWirktFuer, lohnGebietWirktFuer, lohnKlassenRelativFuer } from "@/lib/contracts/gehaltskurve";
import type { GameState } from "@/lib/data/olyDataTypes";
import { auslandGehaltWeltAktivFuer } from "@/lib/resolve/ausland-gehalt-welt";
import { auslandKaderAktivFuer } from "@/lib/resolve/ausland-kader";
import { auslandMarktAktivFuer } from "@/lib/resolve/ausland-markt";
import { auslandGeldAktivFuer } from "@/lib/resolve/ausland-geld";
import { gehaltPufferAktivFuer } from "@/lib/resolve/gehalt-puffer";
import { kaderSicherungAktivFuer } from "@/lib/resolve/kader-sicherung";
import { geldVerteilungAktivFuer } from "@/lib/resolve/geld-verteilung";
import { mitLohnKurve } from "./schatten-kern";

/** GEHALT_PUFFER gilt im Ausland wie bei unseren KI-Klubs erst ab Saison 2 (Saison 1 ist die Erstverteilung). */
function auslandPufferFuer(gameState: Pick<GameState, "seasonState" | "season">): boolean {
  const saisonId = gameState.seasonState?.seasonId ?? gameState.season?.id ?? "";
  return Number(/(\d+)$/.exec(saisonId)?.[1] ?? 1) >= 2 && gehaltPufferAktivFuer(gameState);
}

export function mitLohnKlassen<T>(gameState: Pick<GameState, "players" | "seasonState" | "season">, arbeit: () => T): T {
  return mitLohnKurve(lohnKlassenRelativFuer(gameState), arbeit, auslandGehaltWeltAktivFuer(gameState), auslandGeldAktivFuer(gameState), lohnGebietWirktFuer(gameState), geldGebietWirktFuer(gameState), auslandKaderAktivFuer(gameState), auslandPufferFuer(gameState), kaderSicherungAktivFuer(gameState), geldVerteilungAktivFuer(gameState), auslandMarktAktivFuer(gameState));
}
