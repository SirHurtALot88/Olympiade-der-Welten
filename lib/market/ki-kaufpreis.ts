/**
 * KI_KAUFPREIS (29.12., Stempel `kiKaufpreis`, Doku `docs/regeln/ki-kaufpreis.md`): wie viel ein KI-Klub beim Spielervermittler fuer einen Spieler
 * hoechstens zahlt, den ein anderer KI-Klub abgibt. Ohne den Deckel trieb das Ueberbieten den Preis im Median auf das 1,3-fache des Marktwerts.
 * Auftraege von Menschen bleiben unveraendert.
 */
import { klubPlanVon } from "@/lib/ai/klub-plan-lesen";
import type { GameState } from "@/lib/data/olyDataTypes";
import { inGeldnot } from "@/lib/market/abloese-modell";
import { kiKaufpreisAktivFuer } from "@/lib/resolve/ki-kaufpreis";

/** Vielfache des Marktwerts. `@stellschraube` */
export const KI_KAUFPREIS = { normal: 1.15, wunsch: 1.3, knapp: 1 } as const;

/** Schulden (offener Kredit) oder knappe Kasse: kein Kauf ueber Marktwert. */
function klubIstKnapp(gameState: GameState, teamId: string): boolean {
  const schulden = (gameState.seasonState.loans ?? []).some(
    (l) => l.borrowerTeamId === teamId && (l.status === "active" || l.status === "defaulted") && l.principalOutstanding > 0,
  );
  return schulden || inGeldnot(gameState, teamId);
}

/** Hoechstpreis dieses Klubs fuer diesen Spieler; `Infinity` ohne die Regel. */
export function kiKaufDeckel(gameState: GameState, teamId: string, playerId: string, marktwert: number): number {
  if (!kiKaufpreisAktivFuer(gameState)) return Infinity;
  const vielfaches = klubIstKnapp(gameState, teamId)
    ? KI_KAUFPREIS.knapp
    : klubPlanVon(gameState, teamId)?.wuensche.some((w) => w.playerId === playerId && (w.weg === "kasse" || w.weg === "raten" || w.weg === "erst_verkaufen"))
      ? KI_KAUFPREIS.wunsch
      : KI_KAUFPREIS.normal;
  return Math.round(marktwert * vielfaches * 100) / 100;
}

/** Mindestpreis eines KI-Auftrags: nie ueber dem Marktwert, sonst bliebe der Spieler bei Klubs ohne Aufschlag liegen (Notverkauf). */
export function kiMindestPreis(gameState: GameState, mindestPreis: number, marktwert: number): number {
  return kiKaufpreisAktivFuer(gameState) ? Math.min(mindestPreis, marktwert) : mindestPreis;
}
