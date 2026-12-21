/**
 * VORSTAND: GEHALT NACH EINNAHMEN (21.12., Stempel `vorstandGehaltBasis`, Doku `docs/regeln/vorstand-gehalt-basis.md`).
 *
 * Chris 21.12.: "Nur weil ich Geld habe, gebe ich doch nicht als Budget an, dass ich immer das Doppelte ausgeben kann von dem, was ich einnehme." und "Wenn ich 80 in Einnahme kalkuliere
 * und dann 110 % habe, dann dürfte ich 88 ausgeben und nicht 130."
 *
 * Die Basis des Gehaltstopfs war max(erwarteter Sponsor, Zielgehalt); das Zielgehalt folgt der schon gezahlten Gehaltssumme (ein Kreis). Neu (Stand 21.12. mittags, Chris: "TV-Gelder und Sponsoren
 * sind einkalkuliert, davon gibst du bei normalem Vertrauen 100 % frei; Fans und Marketing sind der automatische Puffer"):
 *  - FESTE EINNAHMEN = was vor dem ersten Spieltag feststeht und vom Vorstand fest eingeplant wird: Ligageld (Sockel plus erwartetes Preisgeld nach dem erwarteten Platz), Sponsor-Garantie bzw.
 *    feste Sponsoren, Treuebonus. Fans/Tickets, Marketing, Medaillen und Farb-Anteil zaehlen NICHT, sie sind der Puffer (Gebaeude, Zinsen, Unterhalt, schlechte Saison).
 *  - BASIS = ZIELQUOTE (100 %) der festen Einnahmen. Das Zielgehalt (Gehalt bei Soll-Kader) darf sie nur um eine kleine Toleranz (10 %) heben, damit ein Team ueber den Saisonwechsel nicht sofort
 *    zum Verkauf gezwungen wird; danach gilt die Basis. Die Vertrauensquote (75 bis 100 %) rechnet wie bisher auf dieser Basis.
 *  - Der Rahmen "Stars"/"Grosszuegig" rechnet seinen Aufschlag auf die festen Einnahmen (Stars +10 %, Grosszuegig +5 %), und die Summe aller Zusaetze (Rahmen, Sonderbudget, Umschichtung) bleibt unter
 *    der harten Sperre von 110 % der festen Einnahmen (die 10 % ueber 100 % holt der Puffer).
 * Ein Minus entsteht damit im Normalfall nur, wenn ein Team seine Ziele verfehlt (weniger Ligageld und Sponsor). Die Gehaelter selbst, der Lohn-Regler und die Kaderpflicht-Freigabe bleiben unberuehrt.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { erwarteterSponsorFuerKaufplanung, erwarteterSponsorFuerPlanung } from "@/lib/finance/sponsor-erwartung";
import { vorstandGehaltBasisAktivFuer } from "@/lib/resolve/vorstand-gehalt-basis";

/** Anteil der festen Einnahmen, den der Vorstand bei normalem Vertrauen (volle Quote) als Gehalt traegt. */
export const GEHALT_ZIELQUOTE = 1.0;
/** Wie weit das Zielgehalt die Basis überschreiten darf (Übergang, kein Dauerzustand). */
export const GEHALT_ZIELGEHALT_TOLERANZ = 0.1;
/** Harte Sperre: alle Gehaltszusätze zusammen bleiben unter diesem Vielfachen der Einnahmen (80 feste Einnahmen: hoechstens 88). */
export const GEHALT_HARTE_SPERRE = 1.1;

/** `einnahmen` = FESTE Einnahmen (Ligageld, Sponsor-Garantie, Treuebonus); die Basis des Gehaltstopfs und die Sperre rechnen darauf. */
export type GehaltBasisNeu = { einnahmen: number; basis: number; sperre: number };

/** Die festen, kalkulierbaren Einnahmen eines Teams (C je Saison): Ligageld nach erwartetem Platz, Sponsor-Garantie, Treuebonus. Rein, schreibt nichts. */
export function festeEinnahmenFuer(gameState: GameState, teamId: string): number {
  return Math.max(0, erwarteterSponsorFuerPlanung(gameState, teamId));
}

/** Alle planbaren Einnahmen: fest plus Puffer (Tickets, Marketing, Medaillen, Farb-Anteil). Nur fuer Anzeige und Messung, die Gehaltsrechnung nutzt sie nicht. */
export function planbareEinnahmenFuer(gameState: GameState, teamId: string): number {
  return Math.max(0, erwarteterSponsorFuerKaufplanung(gameState, teamId));
}

/** Basis des Gehaltstopfs nach der neuen Regel; `null`, wenn die Regel nicht gilt oder es keine Einnahmen-Planung gibt (dann rechnet der Aufrufer wie bisher). */
export function gehaltBasisNeuFuer(gameState: GameState, teamId: string, zielgehalt: number): GehaltBasisNeu | null {
  if (!vorstandGehaltBasisAktivFuer(gameState)) return null;
  const einnahmen = festeEinnahmenFuer(gameState, teamId);
  if (!(einnahmen > 0)) return null;
  const grund = GEHALT_ZIELQUOTE * einnahmen;
  const basis = Math.min(Math.max(grund, zielgehalt), grund * (1 + GEHALT_ZIELGEHALT_TOLERANZ));
  return { einnahmen, basis, sperre: GEHALT_HARTE_SPERRE * einnahmen };
}
