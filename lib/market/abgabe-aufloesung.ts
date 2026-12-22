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
import { hasSeasonEndContractTickApplied } from "@/lib/contracts/saisonende-alterung-marke";
import { offeneSpieltageFuer } from "@/lib/finance/abfindungs-raten";
import { istJeSpieltagSaison, spieltageDerSaison } from "@/lib/finance/finanzen-je-spieltag";
import { resolveElapsedContractSeasonsForBuyout } from "@/lib/market/contract-buyout-season-window";
import { resolveOpenSalaryYearsForRoster } from "@/lib/market/transfermarkt-sell-proceeds";
import { abgabeAufloesungAktivFuer } from "@/lib/resolve/abgabe-aufloesung";
import { abfindungAnteilFuer, vertragAufloesenAktivFuer } from "@/lib/resolve/vertrag-aufloesen";
import { parseSeasonNumber } from "@/lib/season/season-economy-factors";
import { ABFINDUNG_FAKTOR } from "@/lib/schatten/schatten-parameter";

function runde(wert: number): number {
  return Number(wert.toFixed(2));
}

type Vertrag = Pick<RosterEntry, "teamId" | "contractLength" | "yearlySalarySchedule" | "salary" | "contractShape">;

/**
 * Stempel `vertragAufloesen` (Chris 22.12.): was beim Aufloesen HEUTE faellig wird, je Spielzeit und schon mit dem Anteil (80 %): zuerst der Rest der laufenden Saison (Gehalt x offene
 * Spieltage, nur wenn noch welche offen sind), danach jedes weitere Vertragsjahr mit seiner echten Jahresrate aus dem Zahlungsplan.
 */
export function aufloesungsJahreFuer(gameState: GameState, rosterEntry: Vertrag): number[] {
  const anteil = abfindungAnteilFuer(gameState);
  const offeneJahre = resolveOpenSalaryYearsForRoster({ rosterEntry, gameState });
  // Nach der Vertragsalterung am Saisonende oder nach dem Gehaltsabzug der Saison steht die laufende Saison nicht mehr aus: alle Zeilen sind Folgejahre.
  const laufendeBezahlt = hasSeasonEndContractTickApplied(gameState) || resolveElapsedContractSeasonsForBuyout({ gameState, teamId: rosterEntry.teamId }) === 1;
  if (laufendeBezahlt || offeneJahre.length === 0) return offeneJahre.map((jahr) => runde(anteil * jahr)).filter((x) => x > 0);
  const [laufend, ...folge] = offeneJahre;
  const n = spieltageDerSaison(gameState);
  const offen = istJeSpieltagSaison(gameState) ? offeneSpieltageFuer(gameState, rosterEntry.teamId) : n;
  const gehalt = Number.isFinite(rosterEntry.salary) && Number(rosterEntry.salary) > 0 ? Number(rosterEntry.salary) : laufend!;
  const rest = n > 0 ? (gehalt * offen) / n : gehalt;
  return [...(offen > 0 || n <= 0 ? [runde(anteil * rest)] : []), ...folge.map((jahr) => runde(anteil * jahr))];
}

/** "Vertrag bis einschliesslich Saison N": die letzte Saison, die der Vertrag laeuft (`null` ohne Restlaufzeit). */
export function vertragBisSaison(gameState: GameState, rosterEntry: Pick<RosterEntry, "contractLength">): number | null {
  const laenge = Math.max(0, Math.round(Number(rosterEntry.contractLength ?? 0)));
  if (laenge <= 0) return null;
  const jetzt = parseSeasonNumber(gameState.season.id);
  return jetzt + laenge - (hasSeasonEndContractTickApplied(gameState) ? 0 : 1);
}

export type AufloesungsKosten = { abfindung: number; jahre?: number[]; anteil?: number };

/** Kosten einer Aufloesung unter dem Stempel `vertragAufloesen` (`null`: Stempel nicht an). Auch der Knopf "Vertrag aufloesen" liest das. */
export function aufloesungsKostenFuer(gameState: GameState | null | undefined, rosterEntry: Vertrag | null | undefined): Required<AufloesungsKosten> | null {
  if (!gameState || !rosterEntry || !vertragAufloesenAktivFuer(gameState)) return null;
  const jahre = aufloesungsJahreFuer(gameState, rosterEntry);
  return { abfindung: runde(jahre.reduce((a, x) => a + x, 0)), jahre, anteil: abfindungAnteilFuer(gameState) };
}

/** Die Abfindung: `ABFINDUNG_FAKTOR` (0,5) x Restgehalt aller offenen Vertragsjahre, das Restgehalt zaehlt mindestens ein halbes Jahresgehalt. */
export function abfindungFuer(gameState: GameState | null | undefined, rosterEntry: Pick<RosterEntry, "teamId" | "contractLength" | "yearlySalarySchedule" | "salary" | "contractShape">): number {
  const neu = aufloesungsKostenFuer(gameState, rosterEntry);
  if (neu) return neu.abfindung;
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
): AufloesungsKosten | null {
  if (!gameState || !rosterEntry || !abgabeAufloesungAktivFuer(gameState)) return null;
  return aufloesungsKostenFuer(gameState, rosterEntry) ?? { abfindung: abfindungFuer(gameState, rosterEntry) };
}

/** Gilt dieser Verkauf als Abgabe an den freien Markt? Ein Verkauf mit zugesagtem Preis (`vermittlerPreis`) hat einen Kaeufer. */
export function istMarktAbgabe(params: { vermittlerPreis?: number | null | undefined }): boolean {
  return !(params.vermittlerPreis != null && Number.isFinite(params.vermittlerPreis) && params.vermittlerPreis >= 0);
}
