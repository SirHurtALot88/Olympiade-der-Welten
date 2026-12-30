/**
 * Die Angebotsliste der Kreditseite, gerechnet auf dem VOLLEN Spielstand (Probelauf 30.12.).
 *
 * Der Browser bekommt einen gekuerzten Stand (fremde Attributboegen fehlen); die Kassen-Vorschau eines Gebers kann dort anders ausfallen als beim Buchen.
 * Dann stand „leiht bis 13,2 C“ da und der Server lehnte ab. Darum rechnet der Server die Liste, und zwar mit derselben Pruefung wie beim Buchen.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { buildLoanOffers, originateLoan, type LoanOffer } from "@/lib/finance/loan-service";
import { ganzeMillionen } from "@/lib/finance/kredit-konditionen-rein";
import { saisonKreditVorschlag } from "@/lib/finance/saison-kredit";

/** Absagen, die am Geber haengen. Absagen, die am Nehmer haengen (Rahmen, Dauerlast), zeigt die Seite weiter als Sperre. */
const GEBER_ABSAGEN = new Set(["lender_insufficient_cash", "lender_hostile_relationship", "lender_budget_not_released", "lender_not_found", "invalid_lender"]);

export function kreditAngeboteWieBeimBuchen(gameState: GameState, teamId: string, betrag: number, laufzeit: number): LoanOffer[] {
  const vorschlag = saisonKreditVorschlag(gameState, teamId);
  const saison = vorschlag != null && ganzeMillionen(betrag) <= vorschlag.betrag;
  return buildLoanOffers(gameState, teamId, betrag, laufzeit, { saison }).filter((angebot) => {
    if (angebot.lenderType !== "team" || !angebot.lenderTeamId) return true;
    const probe = originateLoan(gameState, { borrowerTeamId: teamId, principal: betrag, termSeasons: laufzeit, lenderType: "team", lenderTeamId: angebot.lenderTeamId });
    return probe.ok || !GEBER_ABSAGEN.has(probe.reason ?? "");
  });
}
