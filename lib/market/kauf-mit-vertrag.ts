/**
 * KAUF MIT VERTRAG (29.12., Stempel `kaufMitVertrag`, Doku `docs/regeln/kauf-mit-vertrag.md`): ein KI-Klub zahlt fuer einen Spieler nur,
 * wenn er ihn ueber das laufende Vertragsjahr hinaus bindet. Vorher kaufte er oft mit einem Vertrag bis Saisonende und verlor ihn dann umsonst.
 *
 * EINE Stelle am Kaufweg (`transfermarkt-local-service`), also fuer Angebot, Vermittler, Fenster und Winter gleich. Menschen bleiben unberuehrt.
 */
import { annehmbareLaufzeiten, type LaufzeitFenster } from "@/lib/contracts/laufzeit-forderung";
import type { KiLaufzeitPlan } from "@/lib/contracts/laufzeit-plan-spielstand";
import type { GameState } from "@/lib/data/olyDataTypes";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { istAuslandKlubId } from "@/lib/market/ausland-direktkauf";
import { kaufMitVertragAktivFuer } from "@/lib/resolve/kauf-mit-vertrag";
import { spieltagNummer } from "@/lib/season/spieltag-kennung";
import { isSeasonOne, isSeasonOneDraftBuySource } from "@/lib/season/transfer-season-policy";

/** `@stellschraube` */
export const KAUF_MIT_VERTRAG_WERTE = {
  /** So lange mindestens (1 = nur bis zum naechsten Saisonende). */
  mindestLaufzeit: 2,
  /** Ohne neuen Vertrag zahlt der Klub hoechstens diesen Anteil vom Marktwert (Rest der Laufzeit). */
  kurzAnteil: 0.25,
} as const;

export const KAUF_MIT_VERTRAG_GRUND = "kauf_ohne_neuen_vertrag";

export type KaufMitVertragFrage = {
  teamId: string;
  transferSource?: string | null;
  draftFestkonditionen?: boolean;
  preis: number | null;
  marktwert: number | null;
  kaderVorher: number;
  kaderMinimum: number | null;
  laufzeit: number;
  fenster: LaufzeitFenster | null;
  plan: KiLaufzeitPlan | null;
};

function betrifft(gameState: GameState, f: KaufMitVertragFrage): boolean {
  if (!kaufMitVertragAktivFuer(gameState) || f.draftFestkonditionen === true) return false;
  if (istAuslandKlubId(f.teamId) || (getTeamControlSettings(gameState, f.teamId)?.controlMode ?? "ai") !== "ai") return false;
  // Startdraft: ein Jahr ist dort die Regel.
  if (isSeasonOne(gameState.season.id) && (spieltagNummer(gameState.matchdayState?.matchdayId) ?? 1) === 1 && isSeasonOneDraftBuySource(f.transferSource)) return false;
  // Pflichtkader: auffuellen geht vor.
  if (f.kaderVorher < (f.kaderMinimum ?? 0)) return false;
  return (f.preis ?? 0) > KAUF_MIT_VERTRAG_WERTE.kurzAnteil * (f.marktwert ?? 0) + 0.01;
}

/**
 * Welche Laufzeit der KI-Kauf bekommt. `gesperrt`: Spieler oder Klub-Plan (sehr alt) lassen keinen laengeren Vertrag zu, dann kauft der Klub
 * nicht zu diesem Preis.
 */
export function kaufMitVertragLaufzeit(gameState: GameState, f: KaufMitVertragFrage): { laufzeit: number; gesperrt: boolean } {
  const unveraendert = { laufzeit: f.laufzeit, gesperrt: false };
  const mindest = KAUF_MIT_VERTRAG_WERTE.mindestLaufzeit;
  if (f.laufzeit >= mindest || !betrifft(gameState, f)) return unveraendert;
  const moeglich = f.plan && f.plan.band.max < mindest ? [] : annehmbareLaufzeiten(f.fenster, [mindest, mindest + 1]);
  return moeglich.length > 0 ? { laufzeit: moeglich[0]!, gesperrt: false } : { laufzeit: f.laufzeit, gesperrt: true };
}
