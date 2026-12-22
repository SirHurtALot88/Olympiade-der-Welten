/**
 * SPIELER-ZUSTIMMUNG BEIM WECHSEL (22.12., Doku `docs/regeln/ausland-markt.md`).
 *
 * Chris 22.12.: „er würde nur wechseln wenn er deutlich mehr verdient, und bei dem niveau müsste er das ja auch locker bekommen“.
 *
 * Ein Spieler sagt zu einem Wechsel nur ja, wenn das neue Gehalt mindestens `WECHSEL_AUFSCHLAG_MIN` über dem heutigen liegt. Ausnahmen (selten):
 * er kommt kaum zum Einsatz, er ist unzufrieden, oder sein Vertrag ist weit überhöht.
 *
 * Rein und ohne Stempel-Abfrage: der Aufrufer fragt seine Regel. Gemeint für alle drei Richtungen (bei uns, ins Ausland, vom Ausland zu uns).
 */
import type { GameState } from "@/lib/data/olyDataTypes";

/** Mindest-Aufschlag auf das heutige Gehalt. Nach oben offen: was der Klub darüber zahlt, begrenzt nur sein Geld. */
export const WECHSEL_AUFSCHLAG_MIN = 0.15;
/** Moral darunter = unzufrieden (in den Testständen vom 22.12. etwa jeder fünfzigste Spieler). */
export const UNZUFRIEDEN_UNTER_MORAL = 40;
/** Weniger Einsätze als dieser Anteil der gebuchten Spieltage = kaum Einsätze. */
export const KAUM_EINSAETZE_ANTEIL = 0.2;
/** Erst ab so vielen gebuchten Spieltagen sagen die Einsätze etwas. */
export const KAUM_EINSAETZE_AB_SPIELTAGEN = 5;
/** Gehalt über diesem Vielfachen des Marktwerts = weit überhöht (in den Testständen etwa die teuersten fünf von hundert). */
export const UEBERHOEHT_GEHALT_JE_MW = 0.4;

export type WechselAusnahme = "kaum_einsaetze" | "unzufrieden" | "ueberteuert";

export function wechselAusnahme(input: {
  gehaltJetzt: number;
  mw: number;
  moral?: number | null;
  einsaetze?: number | null;
  gebuchteSpieltage?: number;
}): WechselAusnahme | null {
  if (input.mw > 0 && input.gehaltJetzt > UEBERHOEHT_GEHALT_JE_MW * input.mw) return "ueberteuert";
  if (typeof input.moral === "number" && input.moral < UNZUFRIEDEN_UNTER_MORAL) return "unzufrieden";
  const gebucht = input.gebuchteSpieltage ?? 0;
  if (typeof input.einsaetze === "number" && gebucht >= KAUM_EINSAETZE_AB_SPIELTAGEN && input.einsaetze < KAUM_EINSAETZE_ANTEIL * gebucht) return "kaum_einsaetze";
  return null;
}

/** Ausnahme für einen Spieler UNSERER Liga, aus Moral und Einsätzen im Spielstand. */
export function wechselAusnahmeAusSpielstand(
  gameState: GameState,
  input: { playerId: string; teamId: string; gehaltJetzt: number; mw: number; gebuchteSpieltage: number },
): WechselAusnahme | null {
  const moral = (gameState.playerMoraleState ?? []).find((z) => z.playerId === input.playerId && z.teamId === input.teamId)?.morale;
  const form = (gameState.playerFormState ?? []).find((z) => z.playerId === input.playerId);
  // Einsätze zählen nur, wenn sie aus der laufenden Saison stammen.
  const einsaetze = form && form.lastSeasonId === gameState.season.id ? form.appearances : null;
  return wechselAusnahme({ gehaltJetzt: input.gehaltJetzt, mw: input.mw, moral, einsaetze, gebuchteSpieltage: input.gebuchteSpieltage });
}

/** Das Gehalt, unter dem der Spieler nicht wechselt; 0 bei einer Ausnahme (dann zählt das normale Angebot). */
export function mindestGehaltBeimWechsel(gehaltJetzt: number, ausnahme: WechselAusnahme | null = null): number {
  if (ausnahme || !(gehaltJetzt > 0)) return 0;
  return Math.ceil(gehaltJetzt * (1 + WECHSEL_AUFSCHLAG_MIN) * 100) / 100;
}

export function spielerStimmtWechselZu(input: { gehaltNeu: number; gehaltJetzt: number; ausnahme?: WechselAusnahme | null }): boolean {
  return input.gehaltNeu >= mindestGehaltBeimWechsel(input.gehaltJetzt, input.ausnahme ?? null) - 1e-9;
}

/** Was ein bietender Klub vorlegen muss: sein übliches Gehalt, mindestens aber das, bei dem der Spieler ja sagt. */
export function angebotsGehaltBeimWechsel(input: { ueblich: number; gehaltJetzt: number; ausnahme?: WechselAusnahme | null }): number {
  return Math.max(input.ueblich, mindestGehaltBeimWechsel(input.gehaltJetzt, input.ausnahme ?? null));
}
