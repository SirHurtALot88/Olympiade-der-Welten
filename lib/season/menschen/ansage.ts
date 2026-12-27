/**
 * SPUR MENSCHEN, Schritt „ansage“ nach dem Spieltag (27.12., P8): wertet die Ansagen des Spieltags aus (Fan-Stimmung, Moral
 * des Kaders, nie Punkte) und lässt die KI-Klubs für den nächsten ansagen. Regeln: lib/ansage/ansage.ts.
 */
import { ansageTeilAktiv, bucheAnsagen, kiAnsagen } from "@/lib/ansage/ansage";
import type { MenschenSchritt } from "@/lib/season/menschen/kontext";

export const menschenAnsage: MenschenSchritt = (gameState, { saveId, matchdayId }) => {
  if (!ansageTeilAktiv(gameState, matchdayId)) return gameState;
  const stand = bucheAnsagen(gameState, matchdayId);
  const reihe = stand.season.matchdayIds;
  const naechster = reihe[reihe.indexOf(matchdayId) + 1];
  return naechster ? kiAnsagen(stand, naechster, saveId) : stand;
};
