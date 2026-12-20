/**
 * VERKAUFSDRUCK-SCHWELLE (Schritt 4 des Gehaltskonzepts, 20.12., Stempel `lohnKlassen`, Konzept 15.9 „feste 12 C“).
 *
 * Bisher feste Betraege: ab 12 C Kasse unter Druck (`PRESEASON_CASH_PRESSURE_THRESHOLD`), Ziel 10 C nach dem Verkauf (`PRESEASON_CASH_BUFFER_TARGET`). Mit den Lohnklassen und dem neuen
 * Ligageld sind die Gehaltssummen je Liga verschieden (Modell Liga 1 etwa 104, Liga 2 etwa 47, heute 86 und 73): derselbe feste Betrag waere in Liga 2 doppelt so streng wie in Liga 1.
 * Darum bindet die Schwelle an die Liga: dasselbe Verhaeltnis wie heute (12 zu 86, Liga-1-Mittel der Gehaltssumme je Klub) mal der mittleren Gehaltssumme der eigenen Liga.
 * Ohne Stempel (alt) bleibt es bei 12 und 10, jeder Spielstand, jedes Team. Gleich fuer Mensch und KI, keine Kappen.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { lohnKlassenAktivFuer } from "@/lib/resolve/lohn-klassen";
import { getLeagueOf } from "@/lib/season/league-split";

/** Die festen Betraege von heute und die Gehaltssumme je Klub, an der sie gemessen wurden (Modell, Liga 1 heute: 86). */
export const VERKAUFSDRUCK_FEST = 12;
export const VERKAUFSDRUCK_ZIEL_FEST = 10;
export const VERKAUFSDRUCK_BEZUG_GEHALT = 86;

const mittelCache = new WeakMap<object, Map<string, number>>();

/** Mittlere Gehaltssumme je Klub der Liga, in der dieses Team spielt (alle Klubs der Liga im Spielstand). `null`, wenn die Liga nicht bekannt ist. */
function ligaMittelGehalt(gameState: GameState, teamId: string): number | null {
  const liga = getLeagueOf(gameState, teamId);
  if (!liga || !Array.isArray(gameState.rosters)) return null;
  const gemerkt = mittelCache.get(gameState.rosters)?.get(liga);
  if (gemerkt != null) return gemerkt;
  const klubs = (gameState.teams ?? []).filter((t) => getLeagueOf(gameState, t.teamId) === liga).map((t) => t.teamId);
  if (klubs.length === 0) return null;
  const gehaltVon = new Map<string, number>();
  for (const r of gameState.rosters) gehaltVon.set(r.teamId, (gehaltVon.get(r.teamId) ?? 0) + (r.negotiatedAnnualSalary ?? r.salary ?? 0));
  const mittel = klubs.reduce((a, id) => a + (gehaltVon.get(id) ?? 0), 0) / klubs.length;
  const je = mittelCache.get(gameState.rosters) ?? new Map<string, number>();
  je.set(liga, mittel);
  mittelCache.set(gameState.rosters, je);
  return mittel;
}

/** Faktor auf die festen Betraege: 1 ohne Lohnklassen, sonst mittlere Gehaltssumme der Liga zu 86. */
export function verkaufsdruckFaktorFuer(gameState: GameState, teamId: string): number {
  if (!lohnKlassenAktivFuer(gameState)) return 1;
  const mittel = ligaMittelGehalt(gameState, teamId);
  return mittel != null && mittel > 0 ? mittel / VERKAUFSDRUCK_BEZUG_GEHALT : 1;
}

/** Ab dieser Kasse steht ein Team unter Verkaufsdruck (heute 12). */
export function verkaufsdruckSchwelleFuer(gameState: GameState, teamId: string): number {
  return VERKAUFSDRUCK_FEST * verkaufsdruckFaktorFuer(gameState, teamId);
}

/** Kassenziel nach dem Verkauf (heute 10). */
export function verkaufsdruckZielFuer(gameState: GameState, teamId: string): number {
  return VERKAUFSDRUCK_ZIEL_FEST * verkaufsdruckFaktorFuer(gameState, teamId);
}
