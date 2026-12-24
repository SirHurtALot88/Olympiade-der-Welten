/**
 * FARBE DES POTENZIALS (24.12.): EINE Rechenstelle für Mappe, Bericht, Draft-Brett, Steckbrief am Verhandlungstisch, Markt,
 * Vergleich und Aufträge. Reine Anzeige, keine Wertung.
 *
 * Die Grenzen kommen aus den WAHREN Potenzialwerten aller Spieler der Welt (Anteile 10/20/40/20/10 wie in `stufen-farbe.ts`):
 * eine Gesamtstatistik, sie verrät nichts über einen einzelnen Spieler. Gefärbt wird die Mitte der gezeigten Spanne.
 * Nicht aus den Mitten der gezeigten Spannen rechnen: ohne Wissen ist die Spanne 30 Punkte breit und endet bei 100, ihre Mitten
 * stauen sich bei 85, und Grün schrumpft auf 85 bis 85,5.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { potenzialAnzeigeFuer } from "@/lib/foundation/potenzial-anzeige";
import { stufe7GrenzenAusFeld, stufeFuer, stufenKlasse, type StufenSchwellenSpalte } from "@/lib/foundation/stufen-farbe";

const ABLAGE = new WeakMap<object, { potenzial: unknown; grenzen: number[] | null }>();

/** Sechs Untergrenzen der Stufen 1 bis 6 (`stufeFuer({ grenzen })`); `null` ohne Potenzialwerte. */
export function potenzialFarbGrenzen(gameState: GameState): number[] | null {
  const gemerkt = ABLAGE.get(gameState.players);
  if (gemerkt && gemerkt.potenzial === gameState.playerPotential) return gemerkt.grenzen;
  const grenzen = stufe7GrenzenAusFeld(gameState.players.map((p) => potenzialAnzeigeFuer(gameState, p.id)?.potenzial));
  ABLAGE.set(gameState.players, { potenzial: gameState.playerPotential, grenzen });
  return grenzen;
}

/** Dieselben Grenzen für die Fünf-Farben-Listen (Untergrenzen orange, gelb, grün, blau). */
export function potenzialFarbSchwellen(gameState: GameState): StufenSchwellenSpalte | null {
  const g = potenzialFarbGrenzen(gameState);
  return g ? [g[5]!, g[3]!, g[2]!, g[0]!] : null;
}

/** Textfarbe (`sf-*`) zur Mitte einer gezeigten Potenzial-Spanne; leer ohne Wert oder Spielstand. */
export function potenzialFarbKlasse(gameState: GameState | null | undefined, mitte: number | null | undefined): string {
  const grenzen = gameState ? potenzialFarbGrenzen(gameState) : null;
  return grenzen ? stufenKlasse(stufeFuer({ wert: mitte, skala: "absolut", grenzen })?.farbe ?? null) : "";
}
