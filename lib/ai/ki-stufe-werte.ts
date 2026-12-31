/**
 * WAS EINE STUFE KONKRET ANDERS MACHT (31.12., `docs/regeln/ki-stufen.md`). Blutzoll liefert überall `null`: dann gilt die Rechnung von heute.
 *
 * Charakter und Können sind auf den anderen Stufen getrennt: der Charakter (Risikofreude) sagt, was der Manager will, die Stufe, wie gut er es hinbekommt.
 * Gute und schlechte Manager bleiben: `koennen` ist fest je Sportchef, jede Stufe hebt oder senkt alle. Startwerte, nicht gemessen.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { getTeamGeneralManager } from "@/lib/foundation/team-general-managers";
import { seededFormJitter } from "@/lib/lineups/legacy-lineup-modifiers";
import { kiStufeFuer } from "@/lib/resolve/ki-stufen";

/** @stellschraube */
export const KI_STUFE_WERTE = {
  leichenschmaus: {
    /** Anteil offener Duelle, die er übersieht: `basis - spanne * koennen`. */
    uebersieht: { basis: 0.35, spanne: 0.1 },
    /** Rang-Unschärfe beim Einschätzen des Gegners (schwacher / guter Manager). */
    unschaerfe: [3, 2],
    trainingFolgt: { basis: 0.25, spanne: 0.25 },
    weitblick: { basis: 0.2, spanne: 0.25 },
    sorgfalt: { basis: 0.45, spanne: 0.2 },
    zurufFehler: 0.55,
    /** Zufall bei der Auswahl im Startdraft (1 = wie heute). */
    draftZufall: 1,
    draftMitPlan: false,
    fruehVerlaengern: false,
    /** So viele Restjahre zählen für die KI als „jetzt fragen“. */
    frageAbRest: 2,
  },
  fegefeuer: {
    uebersieht: { basis: 0.1, spanne: 0.07 },
    unschaerfe: [1, 0],
    trainingFolgt: { basis: 0.75, spanne: 0.15 },
    weitblick: { basis: 0.6, spanne: 0.3 },
    sorgfalt: { basis: 0.85, spanne: 0.12 },
    zurufFehler: 0.25,
    draftZufall: 0.35,
    draftMitPlan: true,
    fruehVerlaengern: true,
    frageAbRest: 3,
  },
} as const;

/** 0 (schwach) bis 1 (gut), fest je Sportchef: ein Trainerwechsel zählt, Neuladen nicht. */
export function kiKoennen(gameState: GameState, teamId: string): number {
  const gm = getTeamGeneralManager(gameState, teamId)?.profile.gmId ?? teamId;
  return Math.max(0, Math.min(1, seededFormJitter(`kistufe|${gm}`, 0.5) + 0.5));
}

export type KiStufenProfil = {
  uebersieht: number;
  unschaerfe: number;
  trainingFolgt: number;
  weitblick: number;
  sorgfalt: number;
  zurufFehler: number;
  draftZufall: number;
  draftMitPlan: boolean;
  fruehVerlaengern: boolean;
  frageAbRest: number;
};

export function kiStufenProfilFuer(gameState: GameState, teamId: string): KiStufenProfil | null {
  const stufe = kiStufeFuer(gameState, teamId);
  if (stufe === "blutzoll") return null;
  const w = KI_STUFE_WERTE[stufe];
  const k = kiKoennen(gameState, teamId);
  return {
    uebersieht: w.uebersieht.basis - w.uebersieht.spanne * k,
    unschaerfe: w.unschaerfe[k < 0.5 ? 0 : 1],
    trainingFolgt: w.trainingFolgt.basis + w.trainingFolgt.spanne * k,
    weitblick: w.weitblick.basis + w.weitblick.spanne * k,
    sorgfalt: w.sorgfalt.basis + w.sorgfalt.spanne * k,
    zurufFehler: w.zurufFehler,
    draftZufall: w.draftZufall,
    draftMitPlan: w.draftMitPlan,
    fruehVerlaengern: w.fruehVerlaengern,
    frageAbRest: w.frageAbRest,
  };
}
