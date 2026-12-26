/** SPUR MENSCHEN: was jeder Schritt nach dem Spieltag bekommt (lib/season/menschen-nach-spieltag.ts). */
import type { GameState } from "@/lib/data/olyDataTypes";

export type MenschenKontext = {
  saveId: string;
  /** Der gerade abgeschlossene Spieltag. */
  matchdayId: string;
  /** Seine Nummer in der Saison, ab 1. */
  gewertet: number;
  /** Nummer des naechsten Spieltags; null am Saisonende. */
  naechster: number | null;
};

export type MenschenSchritt = (gameState: GameState, kontext: MenschenKontext) => GameState;
