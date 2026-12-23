/**
 * KAUF NACH ROLLE (22.12., Stempel `auslandMarkt`, Doku `docs/regeln/ausland-markt.md`): wofür holt ein Klub den Spieler?
 * Gemessen am Platz, den der Neue einnimmt, nicht am Schnitt der besten sechs. Eigene Funktion, damit später Plätze und Budget je Rolle dazukommen können.
 *
 *  - "stamm":  mindestens so gut wie der Schwächste der besten sechs.
 *  - "breite": besser als der Schwächste im Kader, oder der Kader ist noch dünn.
 *  - null:     keine Verwendung.
 */
export type KaufRolle = "stamm" | "breite";

/** Unter so vielen Spielern ist jede Verstärkung in der Breite willkommen. */
export const BREITE_KADER_UNTER = 12;

/** `rest` = Marktwerte des Kaders ohne den, der für den Neuen geht (beliebige Reihenfolge). */
/** `breiteUnter`: bis zu welcher Kadergroesse der Klub jede Verstaerkung in der Breite nimmt (GM, Stempel `auslandsGm`). */
export function kaufRolle(rest: readonly number[], mwNeu: number, breiteUnter: number = BREITE_KADER_UNTER): KaufRolle | null {
  const absteigend = [...rest].sort((a, b) => b - a);
  if (absteigend.length < 6 || mwNeu >= absteigend[5]!) return "stamm";
  if (absteigend.length < breiteUnter || mwNeu > absteigend[absteigend.length - 1]!) return "breite";
  return null;
}
