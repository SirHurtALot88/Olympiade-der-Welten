/**
 * GELD_REST: der eingefrorene Stand aus dem Spielstand LESEN (24.12.). Bewusst ohne Rechen-Importe, damit TV-Geld, Sponsor-Topf und Vorstand ihn ohne Kreis lesen koennen.
 * Geschrieben wird er nur in `geld-rest-spielstand.ts` (Vorab-Schaetzung und Stichtag). Ohne Stand der laufenden Saison gilt die Regel nicht (bit-identisch zu vorher).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { geldRestFuer } from "@/lib/resolve/geld-rest";
import type { GeldRestErgebnis, JeLiga } from "@/lib/sponsors/geld-rest-modell";

export type GeldRestStand = GeldRestErgebnis & {
  seasonId: string;
  /** Zeitpunkt des Stichtags; `null` = Vorab-Schaetzung (wird beim Stichtag neu gerechnet). */
  stichtag: string | null;
  /** Leichtes Wachstum (Stempel `lohnWachstum`): Saison und Kosten am ersten Stichtag mit der Regel; davon zaehlt ein Viertel, je Saison fortgeschrieben. */
  grundlinie?: { saison: number; kosten: number } | null;
  /** Stempel `marketingWachstum`: Marketing je Klub (ohne Faktoren), das das TV-Geld ein fuer alle Mal vorwegnimmt; fehlt ohne die Regel und vor dem ersten Stichtag. */
  marketingAnker?: JeLiga;
  /** Anerkannte Kosten der Vorsaison (nur fuer die Gehaltsbremse). */
  kostenVorher: number | null;
  /** Je Klub: eigene Plan-Einnahmen (Tickets, Marketing, Gebaeude, Medaillen, Termine, Farb-Anteil, erwartete Boni und Vorstandspraemien). */
  eigenJeTeam: Record<string, number>;
  /** Je Klub: fester Sponsor inklusive Treuebonus (vor dem Stichtag die Grundlage der Planung). */
  festJeTeam: Record<string, number>;
  /** Schnittstelle zum Sponsoren-Umbau: Sponsor-Anteil des Rests je Liga (ohne Treue) und der ganze erwartete Sponsortopf (Anteil + Treue + erwartete Boni + Farb-Partner). */
  sponsorAnteilRest: JeLiga;
  sponsorTopfGesamt: JeLiga;
  /**
   * Stempel `sponsorVertragsform`: die geplanten Boni je Liga (0,6 x „bis zu“ des erwarteten Angebots). Sie stecken in den eigenen Plan-Einnahmen der Rechnung
   * und gehoeren zum Sponsortopf: `grundJeTeam` ist dann der Sponsorwert bei 3 Sternen. Fehlt ohne Vertragsformen.
   */
  bonusPlanJeLiga?: JeLiga;
  /** Je Klub: Grundbetrag vor Sternfaktor, mit dem die Angebote gezeigt werden (Vorab-Zusage). */
  grundJeTeam: Record<string, number>;
  /** Unterschriebene Betraege bleiben: um so viel liegt der feste Sponsor der Liga ueber dem Sponsor-Anteil des Rests; das TV-Geld faengt es auf. */
  verschiebung: JeLiga;
  /** Kadergroessen der Vorsaison (bis dahin werden fehlende Plaetze mit dem Schnittgehalt gerechnet) und die vom Stichtag dieser Saison. */
  kaderVorher: Record<string, number>;
  /** Stempel `geldPlanKosten`: Nebenkosten der Vorsaison (im Soll enthalten); fehlt ohne die Regel oder ohne solche Kosten. */
  nebenkosten?: number;
  kaderJeTeam: Record<string, number>;
  /** Kurzform des Standes, aus dem die Vorab-Schaetzung gerechnet ist; weicht sie ab, wird neu geschaetzt. */
  signatur: string;
};

export function geldRestStandVon(gameState: GameState): GeldRestStand | null {
  const stand = gameState.seasonState?.geldRestStand;
  if (!stand) return null;
  const saison = gameState.seasonState.seasonId ?? gameState.season?.id;
  return stand.seasonId === saison && geldRestFuer(gameState) === "neu" ? stand : null;
}

/** Die eigenen Plan-Einnahmen (C je Saison) eines Klubs nach dem Stand: 0 ohne Geldregel. Wird zum Sponsor addiert, damit Vorstand, Kredit und KI auf ALLE erwarteten Einnahmen rechnen. */
export function eigeneEinnahmenLautStand(gameState: GameState, teamId: string): number {
  return geldRestStandVon(gameState)?.eigenJeTeam[teamId] ?? 0;
}
