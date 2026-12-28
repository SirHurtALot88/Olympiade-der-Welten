/**
 * OBERGRENZE DER FORDERUNG (Chris 28.12.): was ein KI-Verkäufer (Ligaklub, Auslandsklub oder delegiertes Team) für einen Spieler
 * verlangt, geht mit allen Zuschlägen zusammen nie über das Doppelte des Marktwerts; bei teuren Spielern gleitet die Grenze herunter
 * (bis 25 C zweifach, ab 50 C 1,6-fach). Das ist ausdrücklich eine harte Grenze, anders als der Grundsatz „keine Deckel“.
 * Menschen, die selbst einen Preis nennen (Wunschpreis, Gegenforderung), sind frei. Wortlaut: `docs/regeln/verhandlung.md`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { forderungsGrenzeFuer } from "@/lib/resolve/forderungs-grenze";

export const FORDERUNGS_OBERGRENZE = { vielfaches: 2, vielfachesTeuer: 1.6, abMarktwert: 25, teuerAbMarktwert: 50 } as const;

/** Höchste Forderung in C für diesen Marktwert. Steigt mit dem Marktwert immer (auch im Gleitstück). */
export function forderungsObergrenze(marktwert: number): number {
  const z = FORDERUNGS_OBERGRENZE;
  const anteil = Math.min(1, Math.max(0, (marktwert - z.abMarktwert) / (z.teuerAbMarktwert - z.abMarktwert)));
  return Math.round(marktwert * (z.vielfaches - (z.vielfaches - z.vielfachesTeuer) * anteil) * 100) / 100;
}

export function forderungsGrenzeAktivFuer(gameState: GameState): boolean {
  return forderungsGrenzeFuer(gameState) === "neu";
}

/** Die Forderung einer KI, auf die Obergrenze begrenzt. Ohne Regel oder ohne Marktwert unverändert. */
export function begrenzeForderung(gameState: GameState, forderung: number, marktwert: number): number {
  if (!(marktwert > 0) || !forderungsGrenzeAktivFuer(gameState)) return forderung;
  return Math.min(forderung, forderungsObergrenze(marktwert));
}
