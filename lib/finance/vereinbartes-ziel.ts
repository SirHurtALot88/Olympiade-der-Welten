/**
 * DAS VEREINBARTE SAISONZIEL (24.12., Regel `lib/resolve/vorstand-ein-ziel.ts`). Ohne Abhaengigkeiten zum Budget-Gespraech, damit `lib/board`
 * es lesen kann. Nur Vereinbarungen, die unter der Regel unterschrieben wurden (`ersetzt`), verschieben das Ziel.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { lesVorstandGespraech } from "@/lib/finance/vorstand-gespraech-zustand";

/** Um so viele Plaetze verschiebt das Vereinbarte das Rang-Ziel des Vorstands: positiv = leichter (groessere Rangzahl), negativ = hoeher. */
export function vereinbarteZielVerschiebung(gameState: GameState, teamId: string): number {
  const z = gameState.seasonState?.vorstandBudget?.[teamId];
  const tief = z && z.seasonId === gameState.season?.id && !z.alleAufEineKarte && z.zielTief?.ersetzt ? (z.zielTief.plaetze ?? 2) : 0;
  const hoch = lesVorstandGespraech(gameState, teamId)
    .zusagen.filter((x) => x.art === "zielhoch" && x.ersetzt)
    .reduce((summe, x) => summe + (x.plaetze ?? 1), 0);
  return tief - hoch;
}
