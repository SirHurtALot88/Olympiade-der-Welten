/**
 * MARKETING-AKTION im Postfach (26.12.): ein nicht sperrender Hinweis, solange der Manager in diesem Block noch nicht gewaehlt hat.
 * Delegiert („Marketing-Aktionen“) oder KI: keine Meldung, dort waehlt die KI.
 */
import type { GameInboxItem, GameState } from "@/lib/data/olyDataTypes";
import { aktuelleSaisonId } from "@/lib/ereignisse/buch";
import { isBereichDelegiert } from "@/lib/foundation/team-delegation";
import { aktionsLage } from "@/lib/marketing/marketing-aktionen";

export const MARKETING_AKTION_QUELLE = "marketing_aktion";

export function buildMarketingAktionMeldungen(input: { saveId: string; gameState: GameState; teamId: string; controlMode: string; createdAt: string }): GameInboxItem[] {
  if (input.controlMode !== "manual" || isBereichDelegiert(input.gameState.seasonState.teamControlSettings?.[input.teamId], "marketing")) return [];
  const lage = aktionsLage(input.gameState, input.teamId);
  if (!lage?.offen) return [];
  const saison = aktuelleSaisonId(input.gameState);
  return [
    {
      itemId: `marketing_aktion:${input.teamId}:${saison}:${lage.block}`,
      saveId: input.saveId,
      seasonId: saison,
      matchday: input.gameState.matchdayState.matchdayId,
      teamId: input.teamId,
      playerId: null,
      category: "task",
      severity: "info",
      title: `Marketing: Wähle deine Aktion bis Spieltag ${lage.bis}`,
      description: "Eine Aktion je Abschnitt. Ohne Wahl verfällt sie, „Weiter“ bleibt frei.",
      ctaLabel: "Zum Marketing",
      targetView: "marketing",
      targetParams: { team: input.teamId },
      status: "open",
      createdAt: input.createdAt,
      source: MARKETING_AKTION_QUELLE,
    },
  ];
}
