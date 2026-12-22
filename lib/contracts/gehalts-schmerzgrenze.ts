/**
 * SCHMERZGRENZE BEIM VERLAENGERN (Stempel `verlaengerungPlan`, 22.12., PM): beim eigenen Klub verlaengert ein Spieler nicht fuer
 * beliebig viel weniger. Unter 70 % seines heutigen Gehalts lehnt er ab, ab 31 oder bei starker Ueberbezahlung erst unter 50 %.
 * Das ist seine Haltung: der Klub darf ihn dann gehen lassen. Als Vereinsloser gilt die Grenze nicht.
 */
import type { GameState, Player, RosterEntry } from "@/lib/data/olyDataTypes";
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import { gehaltskurveFaktorFuer } from "@/lib/contracts/gehaltskurve";
import { resolvePlayerEconomyContract } from "@/lib/foundation/player-economy-contract";
import { verlaengerungPlanAktivFuer } from "@/lib/resolve/verlaengerung-plan";

export const SCHMERZGRENZE = {
  ANTEIL: 0.7,
  ANTEIL_NACHGIEBIG: 0.5,
  NACHGIEBIG_AB_ALTER: 31,
  /** „Stark ueberbezahlt“: heutiges Gehalt ueber dem Doppelten dessen, was der Markt heute fuer ihn zahlt. */
  UEBERBEZAHLT_FAKTOR: 2,
} as const;

export type Schmerzgrenze = { gehalt: number; anteil: number };

export function schmerzgrenzeFuer(gameState: GameState, player: Player | null, rosterEntry: RosterEntry | null): Schmerzgrenze | null {
  if (!player || !rosterEntry || !verlaengerungPlanAktivFuer(gameState)) return null;
  const heute = rosterEntry.salary ?? 0;
  if (!(heute > 0)) return null;
  const markt = (resolvePlayerEconomyContract({ player }).expectedSalary ?? 0) * gehaltskurveFaktorFuer(gameState, player);
  const alter = alterVonSpieler(gameState, player.id);
  const nachgiebig =
    (alter != null && alter >= SCHMERZGRENZE.NACHGIEBIG_AB_ALTER) || (markt > 0 && heute > markt * SCHMERZGRENZE.UEBERBEZAHLT_FAKTOR);
  const anteil = nachgiebig ? SCHMERZGRENZE.ANTEIL_NACHGIEBIG : SCHMERZGRENZE.ANTEIL;
  return { gehalt: Math.round(heute * anteil * 100) / 100, anteil };
}
