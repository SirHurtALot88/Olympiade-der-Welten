/**
 * ABGABE_AUFLOESUNG (21.12., Stempel `abgabeAufloesung`, Doku `docs/regeln/abgabe-aufloesung.md`): eine Abgabe an den freien Markt ohne Kaeufer ist eine Vertragsaufloesung.
 *
 * Chris 21.12.: Wer einen Spieler ohne Kaeufer loswerden will, bekommt kein Geld vom Markt (Befund im Messlauf: KI-Teams gaben im Mittelfenster 133 Spieler zu 0,99 x Marktwert ab).
 * Er loest den Vertrag auf und zahlt die Haelfte des Restgehalts als Abfindung (Senke, das Geld geht an niemanden); sonst bleibt der Spieler im Kader. Der Verkauf an einen anderen Klub
 * (Angebot, Spielervermittler, Auslandsangebot: alle buchen mit einem Preis aus dem Gebot, `vermittlerPreis`) bleibt unveraendert.
 *
 * EINE Rechenstelle: Vorschau, Buchung (`transfermarkt-local-service`) und die Planer der KI (organic squad, Marktplan) lesen `marktAbgabeFuer`. Reine Funktionen, keine IO.
 */
import type { GameState, RosterEntry } from "@/lib/data/olyDataTypes";
import { resolveOpenSalaryYearsForRoster } from "@/lib/market/transfermarkt-sell-proceeds";
import { abgabeAufloesungAktivFuer } from "@/lib/resolve/abgabe-aufloesung";
import { ABFINDUNG_FAKTOR } from "@/lib/schatten/schatten-parameter";

function runde(wert: number): number {
  return Number(wert.toFixed(2));
}

/** Die Abfindung: `ABFINDUNG_FAKTOR` (0,5) x Restgehalt aller offenen Vertragsjahre, das Restgehalt zaehlt mindestens ein halbes Jahresgehalt. */
export function abfindungFuer(gameState: GameState | null | undefined, rosterEntry: Pick<RosterEntry, "teamId" | "contractLength" | "yearlySalarySchedule" | "salary" | "contractShape">): number {
  const gehalt = Math.max(0, Number.isFinite(rosterEntry.salary) ? Number(rosterEntry.salary) : 0);
  const offen = resolveOpenSalaryYearsForRoster({ rosterEntry, gameState: gameState ?? null }).reduce((summe, jahr) => summe + jahr, 0);
  return runde(ABFINDUNG_FAKTOR * Math.max(offen, 0.5 * gehalt));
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
