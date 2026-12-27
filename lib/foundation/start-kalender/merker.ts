/** Der Karten-Merker im Spielstand (`seasonState.kartenMerker`, je Team). Rein, für Route und Oberfläche. */
import type { GameState, KartenMerker } from "@/lib/data/olyDataTypes";

const BEREICHE = ["markt", "mannschaft", "verein"] as const;
/** Mehr als eine Saison an Karten passt nicht zusammen; der Rest ist Unsinn von außen. */
const MAX_GEZEIGT = 400;
const istText = (wert: unknown): wert is string => typeof wert === "string" && wert.length > 0 && wert.length < 600;

/** Macht aus beliebiger Eingabe einen gültigen Merker oder `null`. */
export function liesKartenMerker(eingabe: unknown): KartenMerker | null {
  if (!eingabe || typeof eingabe !== "object") return null;
  const roh = eingabe as Partial<Record<keyof KartenMerker, unknown>>;
  if (!istText(roh.seasonId) || typeof roh.woche !== "number" || !Number.isInteger(roh.woche) || roh.woche < 1) return null;
  const vergeben: KartenMerker["vergeben"] = {};
  const rohVergeben = (roh.vergeben && typeof roh.vergeben === "object" ? roh.vergeben : {}) as Record<string, unknown>;
  for (const bereich of BEREICHE) {
    const wert = rohVergeben[bereich];
    if (istText(wert)) vergeben[bereich] = wert;
  }
  const gezeigt = Object.fromEntries(
    Object.entries((roh.gezeigt && typeof roh.gezeigt === "object" ? roh.gezeigt : {}) as Record<string, unknown>)
      .filter((eintrag): eintrag is [string, string] => istText(eintrag[0]) && typeof eintrag[1] === "string" && eintrag[1].length < 4000)
      .slice(0, MAX_GEZEIGT),
  );
  return { seasonId: roh.seasonId, woche: roh.woche, vergeben, ...(Object.keys(gezeigt).length > 0 ? { gezeigt } : {}) };
}

export function kartenMerkerVon(gameState: GameState, teamId: string): KartenMerker | null {
  return gameState.seasonState.kartenMerker?.[teamId] ?? null;
}

/** Legt den Merker ab; ist er schon so, kommt derselbe Spielstand zurück. */
export function setzeKartenMerker(gameState: GameState, teamId: string, merker: KartenMerker): GameState {
  if (JSON.stringify(kartenMerkerVon(gameState, teamId)) === JSON.stringify(merker)) return gameState;
  return {
    ...gameState,
    seasonState: { ...gameState.seasonState, kartenMerker: { ...(gameState.seasonState.kartenMerker ?? {}), [teamId]: merker } },
  };
}
