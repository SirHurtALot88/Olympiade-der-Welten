import { stufeFuer } from "@/lib/foundation/stufen-farbe";

/**
 * MORAL-ANZEIGE (18.11., Chris: "Moral NICHT als Herz, sondern als Smiley mit Farbe von gruen bis rot
 * plus Zahl"). Reine Funktionen: Stufe, Wort und Farbe aus dem Wert 0..100, dieselben
 * fuenf Wort-Stufen wie `getVisibleMood` in `player-morale-service.ts` (80/60/40/20).
 *
 * Farbe (Farbkonzept, 25.12.): die sieben Stufen der Skala „Fest“ wie das Kaestchen daneben, keine eigene Farbreihe.
 */
export type MoralStufe = "sehr_zufrieden" | "zufrieden" | "neutral" | "unzufrieden" | "veraergert";

export const MORAL_STUFEN: ReadonlyArray<{ id: MoralStufe; ab: number; wort: string }> = [
  { id: "sehr_zufrieden", ab: 80, wort: "sehr zufrieden" },
  { id: "zufrieden", ab: 60, wort: "zufrieden" },
  { id: "neutral", ab: 40, wort: "neutral" },
  { id: "unzufrieden", ab: 20, wort: "unzufrieden" },
  { id: "veraergert", ab: 0, wort: "verärgert" },
];

export function klemmeMoral(wert: number | null | undefined): number {
  return typeof wert === "number" && Number.isFinite(wert) ? Math.max(0, Math.min(100, wert)) : 50;
}

export function moralStufe(wert: number | null | undefined): { id: MoralStufe; wort: string; index: number } {
  const w = klemmeMoral(wert);
  const gefunden = MORAL_STUFEN.findIndex((s) => w >= s.ab);
  const index = gefunden < 0 ? MORAL_STUFEN.length - 1 : gefunden;
  return { id: MORAL_STUFEN[index].id, wort: MORAL_STUFEN[index].wort, index };
}

/** Farbe der Stufe als CSS-Token, dieselbe wie im Kaestchen (`stufeFuer`, Skala „Fest“). */
export function moralFarbe(wert: number | null | undefined): string {
  return `var(--stufe-${stufeFuer({ wert: klemmeMoral(wert), skala: "fest" })!.farbe})`;
}

/** Mundkruemmung -1 (Mundwinkel unten) .. +1 (Mundwinkel oben), stetig. */
export function moralMund(wert: number | null | undefined): number {
  return Math.max(-1, Math.min(1, (klemmeMoral(wert) - 50) / 50));
}
