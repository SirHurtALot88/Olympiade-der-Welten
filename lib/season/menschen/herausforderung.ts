/**
 * SPUR MENSCHEN, Schritt „herausforderung“ nach dem Spieltag: wertet die Duelle des Spieltags (Fan-Stimmung, Moral der zwei
 * Spieler, nie Punkte) und lässt die für den nächsten entstehen. Regeln: lib/herausforderung/herausforderung.ts.
 */
import { bucheHerausforderungen, erzeugeHerausforderungen, herausforderungAktiv } from "@/lib/herausforderung/herausforderung";
import type { MenschenSchritt } from "@/lib/season/menschen/kontext";

export const menschenHerausforderung: MenschenSchritt = (gameState, { matchdayId }) => {
  if (!herausforderungAktiv(gameState, matchdayId)) return gameState;
  const stand = bucheHerausforderungen(gameState, matchdayId);
  const reihe = stand.season.matchdayIds;
  const naechster = reihe[reihe.indexOf(matchdayId) + 1];
  return naechster ? erzeugeHerausforderungen(stand, naechster) : stand;
};
