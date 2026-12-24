/**
 * SPONSOR_NACH_DRAFT (24.12., `docs/regeln/start-ziele.md`): der Schritt am Ende des Startdrafts. Die Angebote entstehen aus den fertigen Kadern,
 * KI-Teams und Menschen mit delegierter Sponsorwahl unterschreiben gleich; wer selbst waehlt, findet seine drei Angebote auf der Sponsorenseite.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { sponsorNachDraftFuer } from "@/lib/resolve/sponsor-nach-draft";
import { chooseSponsorOfferForAiTeams } from "@/lib/sponsor/sponsor-offer-service";
import { stempleGeldRestVorabMitZusage } from "@/lib/sponsors/sponsor-topf-stichtag";

export function waehleSponsorenNachDraft(gameState: GameState): GameState {
  if (sponsorNachDraftFuer(gameState) !== "neu" || gameState.season.id !== "season-1") return gameState;
  // GELD_REST: Das TV-Geld zahlt, was die unterschriebenen Sponsoren uebrig lassen. Gleich neu schaetzen, sonst zeigt die Sponsorenseite bis zum naechsten Laden einen alten Betrag.
  return stempleGeldRestVorabMitZusage(chooseSponsorOfferForAiTeams(gameState, undefined, { delegierteMenschen: true }));
}
