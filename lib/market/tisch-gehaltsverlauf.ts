/**
 * VERHANDLUNGSTISCH: GEHALTSSUMME JE SAISON UND AUSSTIEGSKOSTEN (Chris, 24.12.: „bei verlängerungen wäre es wichtig meine gehaltssumme über die
 * jahre zu sehen damit ich FL BL besser aussteuern kann“ und „ausstieg in S1 müsste ja quasi nur die hälfte sein“).
 *
 * Nur Anzeige, rein, läuft im Browser. Bestehende Verträge kommen aus dem Jahresplan im Spielstand (dieselbe Zeile, die die Buchung liest), das
 * Angebot aus dem Plan der Server-Vorschau. Die Ausstiegskosten rechnen wie `aufloesungsJahreFuer` (`abgabe-aufloesung.ts`), nur für einen
 * Zeitpunkt in der Zukunft; `tests/tisch-gehaltsverlauf.test.ts` hält beide gleich.
 */
import { hasSeasonEndContractTickApplied } from "@/lib/contracts/saisonende-alterung-marke";
import type { GameState } from "@/lib/data/olyDataTypes";
import { offeneSpieltageFuer } from "@/lib/finance/abfindungs-raten";
import { istJeSpieltagSaison, spieltageDerSaison } from "@/lib/finance/finanzen-je-spieltag";
import { festeVerkaeufeFuer } from "@/lib/market/feste-verkaeufe";
import { zusageFensterLage } from "@/lib/market/kauf-zusage";
import { mittelSpieltagNummer, transferMitteAktiv } from "@/lib/market/transfer-mitte-fenster";
import { resolveRemainingSalaryScheduleForBuyout } from "@/lib/market/transfermarkt-sell-proceeds";
import { abgabeAufloesungAktivFuer } from "@/lib/resolve/abgabe-aufloesung";
import { abgangsRegelnAktivFuer } from "@/lib/resolve/abgangs-regeln";
import { geldKreislaufFuer } from "@/lib/resolve/geld-kreislauf";
import { abfindungAnteilFuer, vertragAufloesenAktivFuer } from "@/lib/resolve/vertrag-aufloesen";
import { parseSeasonNumber } from "@/lib/season/season-economy-factors";
import { isSeasonEndPhase } from "@/lib/season/season-transition-chain";

export const VERLAUF_SAISONS = 5;

const r2 = (v: number) => Math.round(v * 100) / 100;
const zahl = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, v) : 0);

export type VerlaufSaison = {
  saison: number;
  /** Gehälter aus laufenden Verträgen (ohne den Spieler am Tisch). */
  bestand: number;
  /** Schon zugesagte Neuzugänge, die erst noch kommen. */
  zugesagt: number;
  /** Das Angebot am Tisch. */
  neu: number;
  summe: number;
  /** So viele Spieler haben in dieser Saison Vertrag (mit dem Angebot). */
  spieler: number;
};

/**
 * Gehaltssumme des Teams je Saison, die erste ist die laufende (im Saisonende-Fenster die kommende).
 * `plan`: Jahresgehälter des Angebots; `neuVersatz`: 1, wenn der neue Vertrag erst in der zweiten gezeigten Saison beginnt.
 */
export function gehaltsVerlauf(input: {
  gameState: GameState;
  teamId: string;
  playerId: string;
  plan: readonly number[];
  neuVersatz?: number;
  saisons?: number;
}): VerlaufSaison[] {
  const { gameState, teamId, playerId, plan } = input;
  const laufend = parseSeasonNumber(gameState.season.id);
  const ende = isSeasonEndPhase(gameState.gamePhase);
  const erste = laufend + (ende ? 1 : 0);
  // Vor der Vertragsalterung steht in der ersten Planzeile noch die abgelaufene Saison.
  const bestandVersatz = ende && !hasSeasonEndContractTickApplied(gameState) ? 1 : 0;
  const neuVersatz = input.neuVersatz ?? 0;
  const verkauft = new Set(festeVerkaeufeFuer(gameState, teamId).map((v) => v.playerId));
  const vertraege = gameState.rosters
    .filter((e) => e.teamId === teamId && e.playerId !== playerId && !verkauft.has(e.playerId))
    .map((e) => ({ heute: zahl(e.salary), jahre: resolveRemainingSalaryScheduleForBuyout({ rosterEntry: e, gameState }).map((j) => zahl(j.salary)) }));
  const imKader = new Set(gameState.rosters.filter((e) => e.teamId === teamId).map((e) => e.playerId));
  const zugangVersatz = zusageFensterLage(gameState)?.fenster === "wechsel" && !ende ? 1 : 0;
  const zusagen = (gameState.seasonState.kaufVormerkungen ?? [])
    .filter((v) => v.teamId === teamId && v.seasonId === gameState.season.id && v.zusage != null && v.playerId !== playerId && !imKader.has(v.playerId))
    .map((v) => v.zusage!.jahresGehaelter.map(zahl));

  return Array.from({ length: input.saisons ?? VERLAUF_SAISONS }, (_, k) => {
    let bestand = 0;
    let zugesagt = 0;
    let spieler = 0;
    for (const v of vertraege) {
      // Die laufende Saison zählt wie „Gehalt des Teams“ (Kadergehalt heute), die folgenden aus dem Jahresplan.
      const heute = k === 0 && !ende;
      if (!heute && v.jahre.length <= k + bestandVersatz) continue;
      bestand += heute ? v.heute : v.jahre[k + bestandVersatz]!;
      spieler += 1;
    }
    for (const jahre of zusagen) {
      const i = k - zugangVersatz;
      if (i < 0 || i >= jahre.length) continue;
      zugesagt += jahre[i]!;
      spieler += 1;
    }
    const i = k - neuVersatz;
    const hatNeu = i >= 0 && i < plan.length;
    const neu = hatNeu ? zahl(plan[i]) : 0;
    if (hatNeu) spieler += 1;
    return { saison: erste + k, bestand: r2(bestand), zugesagt: r2(zugesagt), neu: r2(neu), summe: r2(bestand + zugesagt + neu), spieler };
  });
}

export type AusstiegSpalte = {
  betrag: number;
  /** Frühester Zeitpunkt, wenn vom ersten Vertragsjahr schon ein Teil bezahlt ist. */
  marke: "ab Saisonmitte" | "ab jetzt" | null;
  /** Derselbe Ausstieg ohne Abzug (ganzes erstes Jahr). */
  ohneAbzug: number;
};

export type Ausstieg =
  /** Auflösen kostet `anteil` vom Rest; `verkaufFrei`: an einen Klub verkaufen kostet kein Restgehalt. */
  | { art: "aufloesen"; anteil: number; verkaufFrei: boolean; spalten: AusstiegSpalte[] }
  /** Alte Spielstände: beim Verkauf zahlt der Verkäufer das Restgehalt. */
  | { art: "restgehalt"; spalten: AusstiegSpalte[] }
  /** Kein Restgehalt, keine Auflösung. */
  | { art: "frei" };

/**
 * Was der Ausstieg vor jedem Vertragsjahr kostet. Im ersten Jahr zählt nur, was dann noch nicht bezahlt ist: ein Neuzugang vor der Saisonmitte
 * geht frühestens im Fenster zur Mitte (`neuzugang`), sonst zählt der Stand von heute.
 */
export function ausstiegsKosten(input: {
  gameState: GameState;
  teamId: string;
  plan: readonly number[];
  neuzugang: boolean;
  neuVersatz?: number;
}): Ausstieg {
  const { gameState, teamId } = input;
  const plan = input.plan.map(zahl);
  const verkaufFrei = geldKreislaufFuer(gameState) === "neu" || istJeSpieltagSaison(gameState);
  const aufloesen = vertragAufloesenAktivFuer(gameState) || abgabeAufloesungAktivFuer(gameState);
  if (!aufloesen && verkaufFrei) return { art: "frei" };

  // Ohne `vertragAufloesen` und `abgangsRegeln` rechnet die Abfindung das laufende Jahr immer voll (`abfindungFuer`).
  const zaehltBezahltes = vertragAufloesenAktivFuer(gameState) || abgangsRegelnAktivFuer(gameState);
  let rest = 1;
  let marke: AusstiegSpalte["marke"] = null;
  if (aufloesen && zaehltBezahltes && !(input.neuVersatz ?? 0) && !isSeasonEndPhase(gameState.gamePhase) && istJeSpieltagSaison(gameState)) {
    const n = spieltageDerSaison(gameState);
    const mitte = mittelSpieltagNummer(gameState);
    if (n > 0) {
      if (input.neuzugang && mitte != null && transferMitteAktiv(gameState) && (gameState.season.currentMatchday ?? 1) <= mitte) {
        rest = (n - mitte) / n;
        marke = "ab Saisonmitte";
      } else {
        rest = offeneSpieltageFuer(gameState, teamId) / n;
        if (rest < 0.999) marke = "ab jetzt";
      }
    }
  }

  const anteil = aufloesen ? abfindungAnteilFuer(gameState) : 1;
  const mindest = aufloesen && !vertragAufloesenAktivFuer(gameState) && !abgangsRegelnAktivFuer(gameState);
  const betrag = (i: number, erstesJahr: number) => {
    const summe = plan.slice(i + 1).reduce((s, x) => s + x, plan[i]! * (i === 0 ? erstesJahr : 1));
    return r2(anteil * (mindest ? Math.max(summe, 0.5 * plan[i]!) : summe));
  };
  const spalten = plan.map((_, i) => ({ betrag: betrag(i, rest), marke: i === 0 ? marke : null, ohneAbzug: betrag(i, 1) }));
  return aufloesen ? { art: "aufloesen", anteil, verkaufFrei, spalten } : { art: "restgehalt", spalten };
}
