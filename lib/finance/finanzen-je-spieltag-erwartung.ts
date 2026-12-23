/**
 * FINANZEN JE SPIELTAG — die ERWARTETE Buchung eines Spieltags (22.11.), nur fuer Anzeige und Prognose der Finanzseite.
 * Client-sicher: rechnet aus dem heutigen Stand (Kadergehalt, Sponsor-Basis, Gebaeude) Jahresbetrag / N, ohne Rundungsrest.
 * Gebucht wird in `finanzen-je-spieltag-buchung.ts`; dort gelten dieselben Jahresbetraege, nur gerundet und mit Rest.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { computeFacilitySeasonCash } from "@/lib/finance/season-end-guv";
import { kaderJahresgehaltAmSpieltag, nieFaelligeGehaltRaten, spieltageDerSaison, summeSpieltagBuchungen } from "@/lib/finance/finanzen-je-spieltag";
import { ticketsErwartungJeSpieltag } from "@/lib/arena/arena-guv";
import { erwarteteKreditRate } from "@/lib/finance/kredit-raten";
import { erwarteteAbfindungsRate } from "@/lib/finance/abfindungs-raten";
import { marketingJahresbetrag } from "@/lib/marketing/marketing-team";
import { sponsorBasisJahr, sponsorRangAbschlag, sponsorRangFuerAbschlag } from "@/lib/sponsor/sponsor-settlement-service";

export type ErwarteteSpieltagBuchung = {
  gehalt: number;
  sponsorBasis: number;
  gebaeudeEinnahme: number;
  gebaeudeUnterhalt: number;
  /** Rang-Abschlag beim aktuellen Tabellenplatz (22.11.). */
  rangAbschlag: number;
  /** Marketing: Teammarke + Team-Anteile (22.11.), 0 ohne gueltige Regel. */
  marketing: number;
  /** Ticket-Einnahmen je Spieltag im Mittel (Heimspiele / N), 0 ohne Arena-Regel (22.11.). */
  tickets: number;
  /** Kreditrate des naechsten Spieltags (<= 0) und Rueckfluss aus verliehenen Krediten (>= 0), nur in einer Raten-Saison (22.11.). */
  kreditRate: number;
  kreditEingang: number;
  /** Rate einer Vertragsaufloesung (<= 0). */
  abfindungRate: number;
  netto: number;
};

/** Vorzeichen wie im Ledger (Gehalt und Unterhalt negativ). */
export function erwarteteSpieltagBuchung(gameState: GameState, teamId: string): ErwarteteSpieltagBuchung {
  const n = spieltageDerSaison(gameState);
  const teil = (x: number) => (n > 0 ? x / n : 0);
  const gebaeude = computeFacilitySeasonCash(gameState, teamId, null);
  const gebucht = summeSpieltagBuchungen(gameState, teamId).anzahl;
  const gehalt = -teil(kaderJahresgehaltAmSpieltag(gameState, teamId, null) - nieFaelligeGehaltRaten(gameState, teamId, gebucht, gebucht + 1));
  const sponsorBasis = teil(sponsorBasisJahr(gameState, teamId));
  const gebaeudeEinnahme = teil(gebaeude.income);
  const gebaeudeUnterhalt = -teil(gebaeude.paidUpkeep);
  // Offene Spieltage laufen mit dem aktuellen Platz weiter (gleiche Rechnung wie die Buchung).
  const rangAbschlag = sponsorRangAbschlag(gameState, teamId, sponsorRangFuerAbschlag(gameState, teamId), n).abschlag;
  const marketing = teil(marketingJahresbetrag(gameState, teamId));
  const tickets = ticketsErwartungJeSpieltag(gameState, teamId);
  const kredit = erwarteteKreditRate(gameState, teamId);
  const abfindungRate = -erwarteteAbfindungsRate(gameState, teamId) || 0;
  return {
    gehalt, sponsorBasis, gebaeudeEinnahme, gebaeudeUnterhalt, rangAbschlag, marketing, tickets,
    kreditRate: kredit.rate, kreditEingang: kredit.eingang, abfindungRate,
    netto: gehalt + sponsorBasis + gebaeudeEinnahme + gebaeudeUnterhalt + rangAbschlag + marketing + tickets + kredit.rate + kredit.eingang + abfindungRate,
  };
}
