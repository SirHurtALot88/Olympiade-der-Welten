/**
 * LOHNKLASSEN fuer die Auslandswelt (Schritt 4, 20.12., Stempel `lohnKlassen`): fuehrt eine Arbeit des Kerns (`schatten-kern.ts`, `auslands-kern.ts`) mit der Lohnkurve dieses Spielstands aus.
 * Mit alten Lohnklassen ist die Kurve `null` und alles bleibt wie bisher. Synchron und verschachtelbar (siehe `mitLohnKurve`).
 */
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import { hatKlaresPotenzial } from "@/lib/contracts/laufzeit-plan-spielstand";
import { geldGebietWirktFuer, lohnGebietWirktFuer, lohnKlassenRelativFuer } from "@/lib/contracts/gehaltskurve";
import type { GameState } from "@/lib/data/olyDataTypes";
import { auslandGehaltWeltAktivFuer } from "@/lib/resolve/ausland-gehalt-welt";
import { auslandKaderAktivFuer } from "@/lib/resolve/ausland-kader";
import { auslandGeldAktivFuer } from "@/lib/resolve/ausland-geld";
import { laufzeitPlanAktivFuer } from "@/lib/resolve/laufzeit-plan";
import { gehaltPufferAktivFuer } from "@/lib/resolve/gehalt-puffer";
import { geldVerteilungAktivFuer } from "@/lib/resolve/geld-verteilung";
import { kaderSicherungAktivFuer } from "@/lib/resolve/kader-sicherung";
import { mitLohnKurve, mitSchattenLaufzeitPlan } from "./schatten-kern";

/** GEHALT_PUFFER gilt im Ausland wie bei unseren KI-Klubs erst ab Saison 2 (Saison 1 ist die Erstverteilung). */
function auslandPufferFuer(gameState: Pick<GameState, "seasonState" | "season">): boolean {
  const saisonId = gameState.seasonState?.seasonId ?? gameState.season?.id ?? "";
  return Number(/(\d+)$/.exec(saisonId)?.[1] ?? 1) >= 2 && gehaltPufferAktivFuer(gameState);
}

export function mitLohnKlassen<T>(gameState: Pick<GameState, "players" | "seasonState" | "season"> & Partial<Pick<GameState, "playerLifecycle" | "scenarioMeta">>, arbeit: () => T): T {
  // LAUFZEIT-PLAN (Stempel `laufzeitPlan`): das Ausland waehlt Laufzeiten nach denselben Regeln wie unsere KI-Klubs.
  let spieler: Map<string, GameState["players"][number]> | null = null;
  const info = laufzeitPlanAktivFuer(gameState)
    ? (id: string) => {
        spieler ??= new Map(gameState.players.map((p) => [p.id, p] as const));
        const player = spieler.get(id);
        return { alter: alterVonSpieler(gameState, id), klaresPotenzial: player ? hatKlaresPotenzial(gameState as GameState, player) : false };
      }
    : null;
  return mitSchattenLaufzeitPlan(info, () =>
    mitLohnKurve(lohnKlassenRelativFuer(gameState), arbeit, auslandGehaltWeltAktivFuer(gameState), auslandGeldAktivFuer(gameState), lohnGebietWirktFuer(gameState), geldGebietWirktFuer(gameState), auslandKaderAktivFuer(gameState), auslandPufferFuer(gameState), geldVerteilungAktivFuer(gameState), kaderSicherungAktivFuer(gameState)),
  );
}
