/**
 * VORSTAND: GEHALT NACH EINNAHMEN (21.12., Stempel `vorstandGehaltBasis`, Doku `docs/regeln/vorstand-gehalt-basis.md`).
 *
 * Chris 21.12.: "Nur weil ich Geld habe, gebe ich doch nicht als Budget an, dass ich immer das Doppelte ausgeben kann von dem, was ich einnehme." und "Wenn ich 80 in Einnahme kalkuliere
 * und dann 110 % habe, dann dürfte ich 88 ausgeben und nicht 130."
 *
 * Die Basis des Gehaltstopfs war max(erwarteter Sponsor, Zielgehalt); das Zielgehalt folgt der schon gezahlten Gehaltssumme (ein Kreis), TV-Geld, Tickets und Marketing fehlten. Neu:
 *  - NACHHALTIGE EINNAHMEN = die Planung der KI-Kaufrechnung: Ligageld (Sockel plus erwartetes Preisgeld), Sponsor-Garantie, Treuebonus, Tickets, Marketing, Medaillen, Farb-Anteil. Keine
 *    Leistungsprämien, kein Verkaufserlös, keine Kasse: es sind die Zahlen, die vor dem ersten Spieltag feststehen und von Saison zu Saison nur langsam wandern (geglättet).
 *  - BASIS = ZIELQUOTE (76 %) dieser Einnahmen. Das Zielgehalt (Gehalt bei Soll-Kader) darf sie nur um eine kleine Toleranz (10 %) heben, damit ein Team über den Saisonwechsel nicht sofort
 *    zum Verkauf gezwungen wird; danach gilt die Basis.
 *  - Der Rahmen "Stars"/"Großzügig" rechnet seinen Aufschlag auf die Einnahmen (Stars +10 %, Großzügig +5 %), und die Summe aller Zusätze (Rahmen, Sonderbudget, Umschichtung) bleibt unter
 *    der harten Sperre von 110 % der Einnahmen.
 * Die Gehälter selbst, der Lohn-Regler und die Kaderpflicht-Freigabe bleiben unberührt.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { erwarteterSponsorFuerKaufplanung } from "@/lib/finance/sponsor-erwartung";
import { vorstandGehaltBasisAktivFuer } from "@/lib/resolve/vorstand-gehalt-basis";

/** Anteil der nachhaltigen Einnahmen, den der Vorstand bei voller Quote als Gehalt trägt. */
export const GEHALT_ZIELQUOTE = 0.76;
/** Wie weit das Zielgehalt die Basis überschreiten darf (Übergang, kein Dauerzustand). */
export const GEHALT_ZIELGEHALT_TOLERANZ = 0.1;
/** Harte Sperre: alle Gehaltszusätze zusammen bleiben unter diesem Vielfachen der Einnahmen (80 Einnahmen: höchstens 88). */
export const GEHALT_HARTE_SPERRE = 1.1;

export type GehaltBasisNeu = { einnahmen: number; basis: number; sperre: number };

/** Die nachhaltigen Einnahmen eines Teams (C je Saison). Rein, schreibt nichts. */
export function nachhaltigeEinnahmenFuer(gameState: GameState, teamId: string): number {
  return Math.max(0, erwarteterSponsorFuerKaufplanung(gameState, teamId));
}

/** Basis des Gehaltstopfs nach der neuen Regel; `null`, wenn die Regel nicht gilt oder es keine Einnahmen-Planung gibt (dann rechnet der Aufrufer wie bisher). */
export function gehaltBasisNeuFuer(gameState: GameState, teamId: string, zielgehalt: number): GehaltBasisNeu | null {
  if (!vorstandGehaltBasisAktivFuer(gameState)) return null;
  const einnahmen = nachhaltigeEinnahmenFuer(gameState, teamId);
  if (!(einnahmen > 0)) return null;
  const grund = GEHALT_ZIELQUOTE * einnahmen;
  const basis = Math.min(Math.max(grund, zielgehalt), grund * (1 + GEHALT_ZIELGEHALT_TOLERANZ));
  return { einnahmen, basis, sperre: GEHALT_HARTE_SPERRE * einnahmen };
}
