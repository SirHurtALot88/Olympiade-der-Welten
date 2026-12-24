import type { GameState } from "@/lib/data/olyDataTypes";
import type { FoundationViewId } from "@/lib/foundation/foundation-view-routing";
import { sponsorWartetAufDraft } from "@/lib/resolve/sponsor-nach-draft";
import { getTeamSponsorContract, getTeamSponsorOffers } from "@/lib/sponsor/sponsor-offer-read";

export type FoundationNavAttentionMap = Partial<Record<FoundationViewId, boolean>>;

export function buildFoundationNavAttention(input: {
  gameState: GameState;
  activeManagerTeamId: string | null;
  canManageActiveTeam: boolean;
  criticalDecisionCount?: number;
}): FoundationNavAttentionMap {
  const attention: FoundationNavAttentionMap = {};

  if (!input.activeManagerTeamId || !input.canManageActiveTeam) {
    return attention;
  }

  if ((input.criticalDecisionCount ?? 0) > 0) {
    attention.inboxV2 = true;
  }

  const sponsorContract = getTeamSponsorContract(input.gameState, input.activeManagerTeamId);
  // SPONSOR_NACH_DRAFT (24.12.): vor dem Draft gibt es dort nichts zu tun, also auch kein Ausrufezeichen.
  if (!sponsorContract && !sponsorWartetAufDraft(input.gameState)) {
    const sponsorOffers = getTeamSponsorOffers(input.gameState, input.activeManagerTeamId);
    const introStep = input.gameState.seasonState.newGameFlow?.steps?.find((step) => step.stepId === "choose_sponsor");
    const sponsorStepOpen = introStep?.status === "open" || introStep == null;
    if (sponsorOffers.length > 0 || sponsorStepOpen) {
      attention.prize = true;
    }
  }

  return attention;
}
