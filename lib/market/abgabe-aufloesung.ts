/**
 * ABGABE_AUFLOESUNG (21.12., Stempel `abgabeAufloesung`, Doku `docs/regeln/abgabe-aufloesung.md`): eine Abgabe an den freien Markt ohne Kaeufer ist eine Vertragsaufloesung.
 *
 * Chris 21.12.: Wer einen Spieler ohne Kaeufer loswerden will, bekommt kein Geld vom Markt (Befund im Messlauf: KI-Teams gaben im Mittelfenster 133 Spieler zu 0,99 x Marktwert ab).
 * Er loest den Vertrag auf und zahlt die Haelfte des Restgehalts als Abfindung (Senke, das Geld geht an niemanden); sonst bleibt der Spieler im Kader. Der Verkauf an einen anderen Klub
 * (Angebot, Spielervermittler, Auslandsangebot: alle buchen mit einem Preis aus dem Gebot, `vermittlerPreis`) bleibt unveraendert.
 *
 * EINE Rechenstelle: Vorschau, Buchung (`transfermarkt-local-service`) und die Planer der KI (organic squad, Marktplan) lesen `marktAbgabeFuer`. Reine Funktionen, keine IO.
 */
import { hasSeasonEndContractTickApplied } from "@/lib/contracts/saisonende-alterung-marke";
import type { GameState, RosterEntry } from "@/lib/data/olyDataTypes";
import { istJeSpieltagSaison, spieltageDerSaison, summeSpieltagBuchungen } from "@/lib/finance/finanzen-je-spieltag";
import { resolveElapsedContractSeasonsForBuyout } from "@/lib/market/contract-buyout-season-window";
import { resolveOpenSalaryYearsForRoster } from "@/lib/market/transfermarkt-sell-proceeds";
import { abgabeAufloesungAktivFuer } from "@/lib/resolve/abgabe-aufloesung";
import { abgangsRegelnAktivFuer } from "@/lib/resolve/abgangs-regeln";
import { ABFINDUNG_FAKTOR } from "@/lib/schatten/schatten-parameter";

function runde(wert: number): number {
  return Number(wert.toFixed(2));
}

/**
 * Die Abfindung: `ABFINDUNG_FAKTOR` (0,5) x Restgehalt aller offenen Vertragsjahre, das Restgehalt zaehlt mindestens ein halbes Jahresgehalt.
 * Stempel `abgangsRegeln` (nur neue Spiele): ein ausgelaufener Vertrag kostet nichts, vom laufenden Jahr zaehlt nur das noch nicht gezahlte Gehalt,
 * und die Untergrenze entfaellt.
 */
export function abfindungFuer(gameState: GameState | null | undefined, rosterEntry: Pick<RosterEntry, "teamId" | "contractLength" | "yearlySalarySchedule" | "salary" | "contractShape">): number {
  const neueRegel = abgangsRegelnAktivFuer(gameState);
  if (neueRegel && (rosterEntry.contractLength ?? 0) <= 0) return 0;
  const gehalt = Math.max(0, Number.isFinite(rosterEntry.salary) ? Number(rosterEntry.salary) : 0);
  const jahre = resolveOpenSalaryYearsForRoster({ rosterEntry, gameState: gameState ?? null });
  if (neueRegel && gameState && jahre.length > 0) jahre[0] = jahre[0]! * nochNichtGezahlterAnteil(gameState, rosterEntry.teamId);
  const offen = jahre.reduce((summe, jahr) => summe + jahr, 0);
  return runde(ABFINDUNG_FAKTOR * (neueRegel ? offen : Math.max(offen, 0.5 * gehalt)));
}

/**
 * Anteil des ersten offenen Vertragsjahres, der noch nicht gezahlt ist. Nur in einer Saison mit Gehalt je Spieltag und solange dieses erste Jahr
 * die laufende Saison ist: nach der Vertragsalterung bzw. nach dem Gehaltsabzug steht dort schon das naechste Jahr, das ganz offen ist.
 */
function nochNichtGezahlterAnteil(gameState: GameState, teamId: string): number {
  if (!istJeSpieltagSaison(gameState) || hasSeasonEndContractTickApplied(gameState)) return 1;
  if (resolveElapsedContractSeasonsForBuyout({ gameState, teamId }) !== 0) return 1;
  const n = spieltageDerSaison(gameState);
  return n > 0 ? Math.max(0, n - summeSpieltagBuchungen(gameState, teamId).anzahl) / n : 1;
}

/**
 * Die Regel fuer EINE Abgabe an den freien Markt: `null` = alte Regel (Erloes wie bisher), sonst die Aufloesung (Erloes 0, Abfindung). Ein Verkauf an einen Klub ruft diese Funktion nicht.
 */
export function marktAbgabeFuer(
  gameState: GameState | null | undefined,
  rosterEntry: Pick<RosterEntry, "teamId" | "contractLength" | "yearlySalarySchedule" | "salary" | "contractShape"> | null | undefined,
): { abfindung: number } | null {
  if (!gameState || !rosterEntry || !abgabeAufloesungAktivFuer(gameState)) return null;
  return { abfindung: abfindungFuer(gameState, rosterEntry) };
}

/** Gilt dieser Verkauf als Abgabe an den freien Markt? Ein Verkauf mit zugesagtem Preis (`vermittlerPreis`) hat einen Kaeufer. */
export function istMarktAbgabe(params: { vermittlerPreis?: number | null | undefined }): boolean {
  return !(params.vermittlerPreis != null && Number.isFinite(params.vermittlerPreis) && params.vermittlerPreis >= 0);
}
