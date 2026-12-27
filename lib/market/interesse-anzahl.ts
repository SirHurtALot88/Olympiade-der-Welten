/**
 * INTERESSE_STUFEN (27.12., Paket KM3): wie viele andere Klubs einen Spieler wenigstens „interessiert“ (Wunsch im Klub-Plan oder KI-Angebot).
 * Für die Gehaltsforderung; bewusst ohne schwere Abhängigkeiten. Im Browser fehlt der geheime Plan, dort zählen nur die Angebote: die Forderung
 * rechnet deshalb der Server.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { angebotLebt } from "@/lib/market/angebot-lesen";

export function interessierteKlubsAnzahl(gameState: Pick<GameState, "seasonState" | "season">, teamId: string | null | undefined, playerId: string): number {
  const saison = gameState.season?.id;
  const klubs = new Set<string>();
  for (const [id, plan] of Object.entries(gameState.seasonState?.klubPlan ?? {})) {
    if (plan.seasonId === saison && plan.wuensche.some((w) => w.playerId === playerId)) klubs.add(id);
  }
  for (const a of gameState.seasonState?.angebote ?? []) {
    if (a.seasonId === saison && a.playerId === playerId && a.anbieterart === "ki" && angebotLebt(a)) klubs.add(a.kaeuferTeamId);
  }
  if (teamId) klubs.delete(teamId);
  return klubs.size;
}
