import { klubPlanVon } from "@/lib/ai/klub-plan-lesen";
import { kreditGeldModus, kreditGeldNachRueckzahlung, neuesKreditGeld } from "@/lib/finance/kredit-geld";
import { kiAbrechnungAmSaisonende, kreditDeckelAktiv, kreditSperrGrund, laufzeitDeckel } from "@/lib/ai/schulden-lage";
import { klubGeldplanAktivFuer } from "@/lib/resolve/klub-geldplan";
import { GELDVERLEIHER, istGeldverleiher, verleihRahmenFuer, verliehenOffen } from "@/lib/finance/geldverleiher";
import { kassenPrognose } from "@/lib/finance/saison-kredit";
import { ZINSEN } from "@/lib/finance/zinsen";
import { zinsSaetzeFuer } from "@/lib/finance/zinsen-stand";
import { bekommtPflichtkredit, entscheidetUeberGeldSelbst } from "@/lib/finance/geld-selbst";
import { geldverleiherAktivFuer } from "@/lib/resolve/geldverleiher";
import { randomUUID } from "@/lib/utils/random-id";

import type { GameState, LoanApplyLogRecord, LoanOriginationLogRecord, LoanRecord } from "@/lib/data/olyDataTypes";
import {
  annuityInstallment,
  computeBorrowingCapacity,
  computeLoanTerms,
  INSOLVENCY_BACKSTOP_TERM_SEASONS,
  CAPACITY_CASH_SHARE,
  CAPACITY_MARKET_VALUE_SHARE,
  MIN_TERM_SEASONS,
  MAX_TERM_SEASONS,
  roundCash,
  roundRate,
  clamp,
  ganzeMillionen,
  zinsUeberRahmen,
  type LoanTerms,
} from "@/lib/finance/kredit-konditionen-rein";
import { saisonKreditAktivFuer } from "@/lib/resolve/saison-kredit";
import { uebergangsFensterZielSaison, uebergangsKreditVon } from "@/lib/finance/saison-kredit-fenster";
import { buildTeamSeasonOverviewRows } from "@/lib/foundation/team-management-overview";
import { getTeamSponsorContract } from "@/lib/sponsor/sponsor-offer-read";
import {
  alsJahresrateKredit,
  istRatenKredit,
  kreditLaeuft,
  kreditSaisonZerlegung,
  kreditZinsBeendeterKredite,
  rateFuerRestraten,
  ratenJeSaisonFuer,
  ratenKonditionen,
  ratenSicht,
} from "@/lib/finance/kredit-raten";
import { parseSeasonNumber } from "@/lib/season/transfer-standings-balance";
import { klubWert } from "@/lib/klub/klub-beziehung";
import { auslandKreditGeber, auslandKreditRahmen, auslandKreditZins } from "@/lib/finance/ausland-kredit";
import { auslandKlubName, istAuslandKlubId, mitAuslandKasse } from "@/lib/market/ausland-direktkauf";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { getTeamStrategyProfile } from "@/lib/foundation/team-strategy-profiles";
import { resolveTeamLiquidityBufferTarget } from "@/lib/ai/planner-cash-buffer-policy";
import { deriveRosterTargets } from "@/lib/foundation/roster-limits";

/** Bank-Kredit-Kern (Phase 1), KI-Anbindung (Phase 2) und Team-zu-Team-Kredite (Phase 3), siehe
 * docs/design/kredit-system.md. */

const DEFAULT_PENALTY_RATE = 0.05;
/** Vorfälligkeits-Entschädigung bei Vorab-Rückzahlung, siehe docs/design/kredit-system.md. */
const PREPAYMENT_FEE_RATE = 0.2;
/**
 * Die Sperre fuer Saison 1 ist gefallen (Finanzkonzept `finanzen-posten-22-11.md` f.6: "Kredite ab Saison 1"). Die Konstante bleibt, weil die
 * KI-Entscheidung sie fuer sich weiter nutzt (`resolveAiLoanDecision`: die KI leiht in Saison 1 nie fuer den Draft).
 */
export { entscheidetUeberGeldSelbst };
export { annuityInstallment, computeBorrowingCapacity, computeLoanTerms, INSOLVENCY_BACKSTOP_TERM_SEASONS };
export type { LoanTerms };

export const SEASON_ONE_NO_LOANS_REASON = "season_one_no_loans";
/** Distress-Gate-Reason: Team schleppt einen geplatzten (defaulted) Kredit → keine Neuaufnahme (siehe `isDefaultedDebtBorrowBlocked`). */
export const DISTRESS_DEFAULTED_DEBT_REASON = "distress_defaulted_debt";
/**
 * "In Verzug" im alten Saisonende-Weg: der Zaehler `missedPayments` gilt je Saison und je Regel (Saisonwechsel setzt ihn zurueck). Mit EINER Rate
 * je Saison ist die verpasste Jahresrate schon mehr als ein Viertel der Saison, also gilt der Kredit nach einer verpassten Rate als in Verzug.
 * Je Spieltag zaehlt `KREDIT_AUSFALL_ANTEIL` der Saison (`kredit-raten.ts`).
 */
const DEFAULT_MISSED_PAYMENTS_THRESHOLD = 1;

/** Phase 3 — Team-zu-Team-Kredite, siehe docs/design/kredit-system.md ("Phase 3"). */
export const TEAM_INTERACTION_DISCOUNT = 0.01;
export const TEAM_RELATIONSHIP_DISCOUNT_MAX = 0.03;
export const TEAM_LOAN_FLOOR = 0.05;
export const LENDER_OFFER_SHARE_BASE = 0.5;
export const LENDER_OFFER_SHARE_MAX = 0.66;
/** Rivalen mit Relationship <= RIVAL_CUTOFF bieten keine Team-Kredite an. */
export const RIVAL_CUTOFF = -4;

/**
 * Kreditrahmen eines Teams in EINER Rechnung: Gesamtrahmen (15 % der Kasse + 30 % des Kaderwerts), davon schon genutzt (aktive und geplatzte
 * Restschuld) und der freie Rest. Seite und Kern lesen dieselbe Funktion (`computeBorrowingCapacity`), damit gezeigt = gebucht.
 */
export function berechneKreditRahmen(gameState: GameState, teamId: string) {
  const team = gameState.teams.find((entry) => entry.teamId === teamId) ?? null;
  const kaderwert = getTeamMarketValueTotal(gameState, teamId);
  const schuld = getTeamOwedOutstandingDebt(gameState, teamId);
  const frei = computeBorrowingCapacity({
    cash: team?.cash ?? 0,
    marketValueTotal: kaderwert,
    annualRevenue: estimateTeamAnnualRevenue(gameState, teamId),
    currentOutstandingDebt: schuld,
  });
  const gesamt = roundCash(CAPACITY_CASH_SHARE * Math.max(0, team?.cash ?? 0) + CAPACITY_MARKET_VALUE_SHARE * Math.max(0, kaderwert));
  return { kaderwert: roundCash(kaderwert), gesamt, schuld, frei };
}

export function getTeamOutstandingDebt(gameState: GameState, teamId: string): number {
  const loans = gameState.seasonState.loans ?? [];
  return roundCash(
    loans
      .filter((loan) => loan.borrowerTeamId === teamId && loan.status === "active")
      .reduce((sum, loan) => sum + loan.principalOutstanding, 0),
  );
}

/**
 * Restschuld-Summe für die KAPAZITÄTS-Berechnung: aktive UND geplatzte (defaulted) Kredite. Ein
 * geplatzter Kredit ist keine getilgte Schuld — die Restschuld bleibt bestehen (und wächst über den
 * kapitalisierten Strafzins), also muss sie die Kreditkapazität mindern. Sonst liest sich ein chronisch
 * überschuldetes Team (nur defaulted, 0 aktive) als schuldenfrei und hebelt munter weiter auf. Bewusst
 * getrennt von `getTeamOutstandingDebt` (nur AKTIV — das ist die UI-Restschuld-Anzeige auf den Finanz-
 * Flächen), damit die Anzeige unverändert nur laufende Kredite zeigt. Spiegelt `sumOwedOutstanding` aus
 * dem KI-Kreditentscheid (ai-loan-decision-service.ts), damit KI- und Kapazitätslogik dieselbe
 * Schuldenlast sehen.
 */
export function getTeamOwedOutstandingDebt(gameState: GameState, teamId: string): number {
  const loans = gameState.seasonState.loans ?? [];
  return roundCash(
    loans
      .filter((loan) => loan.borrowerTeamId === teamId && (loan.status === "active" || loan.status === "defaulted"))
      .reduce((sum, loan) => sum + loan.principalOutstanding, 0),
  );
}

/**
 * Ob eine NEUE Kreditaufnahme durch das Distress-Gate blockiert ist: ein Team, das bereits einen Kredit
 * hat platzen lassen (status "defaulted"), bekommt keinen neuen Kredit oben drauf — es muss sich erst
 * stabilisieren (Verkäufe/Tilgung) statt weiter in die Schuldenspirale zu leihen. AUSNAHME
 * (Überlebenskredit): ein Team UNTER dem harten Roster-Minimum (rosterCount < playerMin) darf trotzdem
 * leihen, sonst hält der Saison-Preflight "teams_under_7" den ganzen Lauf an. Identisch zur KI-Regel in
 * `resolveAiLoanDecision` (distress_defaulted_debt), damit menschliche UND KI-Kreditnehmer denselben
 * Restriktionen unterliegen — vorher war das Gate KI-only. Siehe docs/design/kredit-system.md.
 */
export function isDefaultedDebtBorrowBlocked(gameState: GameState, teamId: string): boolean {
  const loans = gameState.seasonState.loans ?? [];
  const hasDefaultedLoan = loans.some(
    (loan) => loan.borrowerTeamId === teamId && loan.status === "defaulted",
  );
  if (!hasDefaultedLoan) return false;
  const team = gameState.teams.find((entry) => entry.teamId === teamId) ?? null;
  const identity = gameState.teamIdentities.find((entry) => entry.teamId === teamId) ?? null;
  const rosterCount = gameState.rosters.filter((entry) => entry.teamId === teamId).length;
  const { playerMin } = deriveRosterTargets(team, identity);
  const belowHardMin = rosterCount < playerMin;
  return !belowHardMin;
}

/**
 * Summe der jährlichen Kreditraten (`installmentPerSeason`) über alle aktiven Kredite eines
 * Teams — die Cash-Belastung, die `applyLoanSettlement` am Saisonende abbucht. Für UI-Zwecke
 * gedacht (Kreditrate neben Gehälter/Gebäudekosten als Ausgabenzeile), nicht Teil der
 * Settlement-Logik selbst.
 */
export function getTeamAnnualLoanInstallment(gameState: GameState, teamId: string): number {
  const loans = gameState.seasonState.loans ?? [];
  // RATEN JE SPIELTAG (22.11.): in einer Raten-Saison ist es die Saisonsumme der Spieltagsraten (gebucht plus offen), sonst die Jahresrate.
  return roundCash(
    loans
      .filter((loan) => loan.borrowerTeamId === teamId && kreditLaeuft(loan))
      .reduce((sum, loan) => sum + kreditSaisonZerlegung(gameState, loan).rate, 0),
  );
}

/**
 * Summe des jährlichen ZINSANTEILS (`principalOutstanding * interestRatePerSeason`) über alle aktiven
 * Kredite eines Teams — der Teil der Kreditrate, der eine echte GuV-Ausgabe ist. Der Tilgungsanteil
 * (principal) ist dagegen eine reine Bilanzbewegung (Cash runter, Restschuld runter, Eigenkapital
 * unverändert), KEINE Ausgabe — genau wie die Kreditauszahlung keine Einnahme ist. Deshalb geht in die
 * GuV nur der Zins ein, nicht die volle Rate (siehe use-finances-view-model.ts). Pro Kredit gerundet wie
 * der Zinsanteil im Season-End-Settlement (`buildSettlementRows`: `interestPortion =
 * roundCash(principalOutstanding * rate)`), damit die angezeigte Zinsausgabe und die GuV bit-genau
 * zusammenpassen.
 */
export function getTeamAnnualLoanInterest(gameState: GameState, teamId: string): number {
  const loans = gameState.seasonState.loans ?? [];
  // RATEN JE SPIELTAG (22.11.): gebuchter Zins plus der Zins der offenen Spieltage; dazu der schon gezahlte Zins von Krediten, die in
  // dieser Saison getilgt sind. Ohne Raten-Stempel exakt wie bisher (Restschuld x Zinssatz je Kredit).
  return roundCash(
    loans
      .filter((loan) => loan.borrowerTeamId === teamId && kreditLaeuft(loan))
      .reduce((sum, loan) => sum + kreditSaisonZerlegung(gameState, loan).zins, 0) + kreditZinsBeendeterKredite(gameState, teamId),
  );
}

/**
 * Proxy für jährliche Einnahmen: letzte abgerechnete Saison-Summe der Sponsoren-Payouts für das
 * Team; ohne historische Payout-Logs fällt der Proxy auf die Basis-Komponente des laufenden
 * Sponsorenvertrags zurück. Kein Preisgeld-Benchmark eingerechnet (TODO: sauberen
 * Jahres-Cashflow-Proxy inkl. Preisgeld ergänzen, sobald ein dedizierter Wert existiert — bis
 * dahin bleibt die marketValueTotal-Kappe die dominante Bremse für gut verdienende, aber junge Teams).
 */
export function estimateTeamAnnualRevenue(gameState: GameState, teamId: string): number {
  // Hier stand ein Ausschluss fuer `v4_advance`: der Sponsor-Vorschuss war vorgezogene eigene
  // Auszahlung und wurde am Saisonende wieder verrechnet, durfte den Kreditrahmen also nicht heben.
  // Den Vorschuss gibt es nicht mehr, und die alten `v4_advance`-Logs in laufenden Spielstaenden
  // werden auch nicht mehr zurueckgefordert — dieses Geld hat das Team schlicht verdient. Es hier
  // weiter auszublenden hiesse, an einer Rueckzahlung festzuhalten, die nicht mehr stattfindet.
  const logs = (gameState.seasonState.sponsorPayoutLogs ?? []).filter(
    (log) => log.teamId === teamId && log.cashDelta > 0,
  );
  if (logs.length > 0) {
    const totalsBySeasonId = new Map<string, number>();
    for (const log of logs) {
      totalsBySeasonId.set(log.seasonId, (totalsBySeasonId.get(log.seasonId) ?? 0) + log.cashDelta);
    }
    // SORTIERT WIRD NACH SAISON-NUMMER, NICHT ALPHABETISCH.
    //
    // Hier stand `.sort()` ohne Vergleichsfunktion, also die Standard-Textsortierung. Bis
    // „season-9" geht das gut; ab „season-10" gewinnt dauerhaft „season-9", weil „9" > „1" ist.
    // Der Umsatz-Schaetzwert waere ab Saison 10 auf den Einnahmen von Saison 9 eingefroren — fuer
    // immer, still, und ohne dass irgendetwas rot wird. Er bestimmt den Kreditrahmen
    // (`computeBorrowingCapacity`) und seit der Schulden-Fruehwarnung auch, ob ein Team
    // Verkaufsdruck bekommt; ein eingefrorener Wert verzerrt beides.
    const latestSeasonId = [...totalsBySeasonId.keys()]
      .sort((left, right) => parseSeasonNumber(left) - parseSeasonNumber(right))
      .at(-1);
    if (latestSeasonId) {
      return roundCash(totalsBySeasonId.get(latestSeasonId) ?? 0);
    }
  }

  const contract = getTeamSponsorContract(gameState, teamId);
  const baseComponent = contract?.components.find((component) => component.kind === "base");
  if (baseComponent) {
    return roundCash(baseComponent.rewardCash);
  }

  return 0;
}

function getTeamMarketValueTotal(gameState: GameState, teamId: string): number {
  const row = buildTeamSeasonOverviewRows({ gameState }).find((entry) => entry.teamId === teamId) ?? null;
  return row?.marketValueTotal ?? 0;
}

/** Numerischer Beziehungswert (0 wenn kein Eintrag vorliegt); mit KLUB_GEDAECHTNIS der bleibende Wert, sonst das Beziehungsblatt. */
function getTeamRelationshipValue(gameState: GameState, fromTeamId: string, toTeamId: string): number {
  return klubWert(gameState, fromTeamId, toTeamId);
}

/**
 * Zinssatz eines Team-Angebots, siehe docs/design/kredit-system.md ("Konditionen"). Teams
 * unterbieten die Bank IMMER um `TEAM_INTERACTION_DISCOUNT`, gute Beziehungen und
 * renditehungrige Verleiher (hohe finances) rabattieren zusätzlich, nie unter `TEAM_LOAN_FLOOR`.
 */
export function computeTeamLoanRate(input: {
  bankRate: number;
  relationshipValue: number;
  lenderFinances: number;
  lenderCashPriority?: number;
  /**
   * Hoechster Zins, den der VERLEIHER auf eigene laufende Kredite zahlt. Fehlt der Wert oder ist
   * er 0, verhaelt sich die Funktion wie vorher.
   */
  lenderHighestDebtRate?: number;
  /** Zusaetzlicher Nachlass (Stempel `geldverleiher`). */
  rabatt?: number;
  /** Stempel `zinsen`: Nachlaesse als Anteil vom Banksatz (zusammen hoechstens 25 %), Untergrenze ueber dem Guthabenzins statt fest 5 %. */
  guthabenzins?: number | null;
  /** Laufzeit in Saisons: je laenger das Geld gebunden ist, desto hoeher die Untergrenze (nur mit `guthabenzins`). */
  termSeasons?: number;
  /** Verbuendete: welcher Teil des Zusatz-Nachlasses gilt (0 bis 1, `geberLuft`). */
  luft?: number;
  /** KM8: Zugabe des Nehmers (Vorkaufsrecht, Gefallen) als Anteil vom Banksatz. Deckel und Untergrenze gelten trotzdem (nur mit `guthabenzins`). */
  zusatz?: number;
}): number {
  // Stempel `zinsen`: bei 20 % Leitzins sind feste Punkte zu wenig, darum Anteile vom Banksatz. Vor allem die gute Beziehung zaehlt (bis 15 %), dazu 5 % fuers
  // Klubgeschaeft, bis 5 % Finanzwert, 5 % Geldverleiher; zusammen nie mehr als 25 %. Verbuendete bekommen bis 25 % dazu, zusammen nie mehr als 50 %.
  const anteilig = input.guthabenzins != null;
  const interactionDiscount = anteilig ? input.bankRate * 0.05 : TEAM_INTERACTION_DISCOUNT;
  const buendnis = anteilig ? clamp(input.relationshipValue - 4, 0, 1) * clamp(input.luft ?? 1, 0, 1) : 0;
  const relationshipDiscount =
    (Math.max(0, input.relationshipValue) / 5) * (anteilig ? input.bankRate * 0.15 : TEAM_RELATIONSHIP_DISCOUNT_MAX) + input.bankRate * 0.25 * buendnis;
  const yieldAppetite = Math.max(0, (input.lenderFinances - 5) / 5) * (anteilig ? input.bankRate * 0.05 : 0.01);
  const rabatt = anteilig && input.rabatt ? input.bankRate * 0.05 : (input.rabatt ?? 0);
  const maxRate = input.bankRate - interactionDiscount;
  const nachlass = interactionDiscount + relationshipDiscount + yieldAppetite + rabatt + (anteilig ? input.bankRate * Math.max(0, input.zusatz ?? 0) : 0);
  const rate = input.bankRate - (anteilig ? Math.min(nachlass, input.bankRate * (ZINSEN.klubNachlassMax + (ZINSEN.klubNachlassBuendnisMax - ZINSEN.klubNachlassMax) * buendnis)) : nachlass);
  /**
   * NIEMAND VERLEIHT UNTER SEINEN EIGENEN KOSTEN — gefragt von Chris (`ua6cx9`):
   * „M-M einen KRedit genommen … für 76,2 Mio über 13% von der Bank und für R-C und S-C je
   *  22,4 Mio abgibtg bei 11,6% und 10,2% -> eigentlich ne schlechte Art der Finanzierung oder ist
   *  das bewusst so?"
   *
   * Bewusst war es nicht: der Verleih prueft Beziehung und Liquiditaet des Gebers, nie dessen
   * eigene Schuldzinsen. Am Live-Abbild gemessen sind 4 von 30 laufenden Team-Krediten
   * Verlustgeschaefte — T-G verleiht zu 10,1 % und zahlt selbst 14,2 %, M-M gleich zweimal zu
   * 11,6 % und 10,2 % bei eigenen 13,5 %.
   *
   * WARUM EIN BODEN UND KEIN VERBOT: Kredit zwischen Teams ist im Spiel auch ein
   * Beziehungswerkzeug — ein Team, das einem Verbuendeten hilft, soll das duerfen. Ein Verbot
   * naehme dem Nehmer die Quelle; der Boden laesst das Geschaeft zustandekommen, nur eben nicht
   * mehr mit Verlust.
   *
   * KEIN AUFSCHLAG OBENDRAUF: der eigene Zins ist die Nulllinie, nicht das Gewinnziel. Wer mehr
   * verlangen will, tut das ueber die bestehenden Groessen (`finances`, Beziehung).
   *
   * Der Boden darf `maxRate` UEBERSTEIGEN. Dann liegt das Team-Angebot ueber dem Bankzins, und der
   * Nehmer waehlt die Bank — das ist die richtige Antwort: ein hoch verschuldetes Team ist kein
   * guenstiger Geldgeber, und ein Angebot, das so tut, waere eine Luege.
   */
  const eigeneKosten =
    Number.isFinite(input.lenderHighestDebtRate) && (input.lenderHighestDebtRate ?? 0) > 0
      ? (input.lenderHighestDebtRate as number)
      : 0;
  const bindung = ZINSEN.klubKreditUeberGuthaben + ZINSEN.klubKreditJeWeitereSaison * Math.max(0, (input.termSeasons ?? 1) - 1);
  const untergrenze = anteilig ? input.guthabenzins! + bindung : TEAM_LOAN_FLOOR;
  const boden = Math.max(untergrenze, eigeneKosten);
  return roundRate(Math.max(boden, clamp(rate, untergrenze, maxRate)));
}

/**
 * Der hoechste Zins, den ein Team auf eigene LAUFENDE Kredite zahlt — die Untergrenze dafuer, was
 * es selbst verlangen muss (siehe `computeTeamLoanRate`). Getilgte Kredite zaehlen nicht: sie
 * kosten nichts mehr.
 */
export function getTeamHighestDebtRate(gameState: GameState, teamId: string): number {
  return (gameState.seasonState?.loans ?? []).reduce(
    (hoechster, loan) =>
      loan.borrowerTeamId === teamId && loan.status === "active" && loan.principalOutstanding > 0
        ? Math.max(hoechster, loan.interestRatePerSeason ?? 0)
        : hoechster,
    0,
  );
}

/** Die Untergrenze eines Klubkredits (nur mit Zinsen): Guthabenzins, Bindung je Laufzeit und nie unter dem eigenen Schuldzins des Gebers. */
export function klubZinsBoden(gameState: GameState, lenderTeamId: string, termSeasons: number): number {
  const saetze = zinsSaetzeFuer(gameState);
  if (!saetze) return TEAM_LOAN_FLOOR;
  const bindung = ZINSEN.klubKreditUeberGuthaben + ZINSEN.klubKreditJeWeitereSaison * Math.max(0, Math.round(termSeasons) - 1);
  return roundRate(Math.max(saetze.guthaben + bindung, getTeamHighestDebtRate(gameState, lenderTeamId)));
}

/**
 * Wie viel freies Cash ein Team L überhaupt entbehren kann (Puffer bleibt unangetastet), siehe
 * docs/design/kredit-system.md ("Verleiher-Eligibilität & Angebotsbetrag").
 */
export function getLendableCash(gameState: GameState, lenderTeamId: string): number {
  const lender = gameState.teams.find((team) => team.teamId === lenderTeamId) ?? null;
  if (!lender) return 0;
  const buffer = resolveTeamLiquidityBufferTarget(gameState, lenderTeamId);
  return roundCash(Math.max(0, lender.cash - buffer));
}

/**
 * Stempel `zinsen`: ein KI-Geber verleiht nichts, was er laut eigener Kassen-Vorschau bis Saisonende selbst braucht. Die Vorschau wird nur gerechnet, wenn der
 * Betrag sonst reichen wuerde. Am tiefsten Punkt der Vorschau bleibt ihm mindestens `GEBER_LUFT` C, sonst braucht er bei der kleinsten Abweichung selbst Geld.
 * `@stellschraube`
 */
const GEBER_LUFT = 3;
function nurUeberschuss(gameState: GameState, geberId: string, betrag: number, bedarf: number): number {
  // KLUB_GELDPLAN: erst die eigenen Plaene: mit eigenen Schulden verleiht kein Klub (ausser dem Geldverleiher), und seine Reserve bleibt ihm.
  if (klubGeldplanAktivFuer(gameState) && !istGeldverleiher(gameState, geberId) && getTeamOutstandingDebt(gameState, geberId) > 0.005) return 0;
  if (betrag < bedarf || !zinsSaetzeFuer(gameState)) return betrag;
  const luft = klubGeldplanAktivFuer(gameState) ? Math.max(GEBER_LUFT, resolveTeamLiquidityBufferTarget(gameState, geberId)) : GEBER_LUFT;
  return roundCash(Math.min(betrag, Math.max(0, kassenPrognose(gameState, geberId).tief - luft)));
}


/** Wie gut es die Lage eines verbuendeten Gebers hergibt: 1, wenn ihm nach dem Verleihen bis Saisonende seine volle Reserve bleibt, 0 ohne Reserve. */
function geberLuft(gameState: GameState, geberId: string, beziehung: number, betrag: number): number {
  if (!(beziehung > 4) || !zinsSaetzeFuer(gameState)) return 1;
  const reserve = resolveTeamLiquidityBufferTarget(gameState, geberId);
  const rest = kassenPrognose(gameState, geberId).tief - betrag;
  return reserve > 0 ? clamp(rest / reserve, 0, 1) : rest >= 0 ? 1 : 0;
}

/** KM8: was ein KI-Geber diesem Nehmer jetzt hoechstens leiht (Angebotsanteil, und nichts, was er selbst braucht). */
export function verleihbarAn(gameState: GameState, lenderTeamId: string, borrowerTeamId: string): number {
  const relationshipValue = getTeamRelationshipValue(gameState, lenderTeamId, borrowerTeamId);
  if (relationshipValue <= RIVAL_CUTOFF) return 0;
  const angebot = computeLenderOfferAmount(gameState, lenderTeamId, { relationshipValue, borrowerTeamId });
  return angebot > 0 ? nurUeberschuss(gameState, lenderTeamId, angebot, 0) : 0;
}

/**
 * Angebotsbetrag eines Verleihers: nur ein Teil (LENDER_OFFER_SHARE_BASE..MAX) des lendableCash,
 * damit der Verleiher eine Reserve behält. Finanzstarke/renditehungrige Teams (hohe
 * finances/cashPriority) oder gute Beziehungen bieten einen höheren Anteil.
 */
export function computeLenderOfferAmount(
  gameState: GameState,
  lenderTeamId: string,
  input: { relationshipValue: number; borrowerTeamId?: string },
): number {
  const lendable = getLendableCash(gameState, lenderTeamId);
  if (lendable <= 0) return 0;

  // GELDVERLEIHER: er bietet seinen ganzen Rahmen an (nicht nur einen Anteil), begrenzt gesamt und je Schuldner.
  if (istGeldverleiher(gameState, lenderTeamId)) {
    const rahmen = verleihRahmenFuer(gameState, lenderTeamId);
    const jeSchuldner = input.borrowerTeamId ? rahmen.jeSchuldner - verliehenOffen(gameState, lenderTeamId, input.borrowerTeamId) : rahmen.jeSchuldner;
    return roundCash(Math.max(0, Math.min(lendable, rahmen.gesamt - verliehenOffen(gameState, lenderTeamId), jeSchuldner)));
  }

  const identity = gameState.teamIdentities.find((entry) => entry.teamId === lenderTeamId) ?? null;
  const finances = clamp(identity?.finances ?? 5, 0, 10);
  const profile = getTeamStrategyProfile(gameState, lenderTeamId);
  const cashPriority = clamp(profile?.bias.cashPriority ?? 5, 0, 10);

  const financeBonus = (Math.max(0, finances - 5) / 5) * 0.1 + (Math.max(0, cashPriority - 5) / 5) * 0.06;
  const relationshipBonus = (Math.max(0, input.relationshipValue) / 5) * 0.1;

  const share = clamp(
    LENDER_OFFER_SHARE_BASE + financeBonus + relationshipBonus,
    LENDER_OFFER_SHARE_BASE,
    LENDER_OFFER_SHARE_MAX,
  );

  if (!klubGeldplanAktivFuer(gameState)) return roundCash(lendable * share);
  // KLUB_GELDPLAN: erst der eigene Wunschspieler aus der Kasse, dann verleihen; und nie zu viel an einen Schuldner (Rahmen wie beim Geldverleiher).
  const eigenerWunsch = Math.max(0, ...(klubPlanVon(gameState, lenderTeamId)?.wuensche ?? []).filter((w) => w.weg === "kasse").map((w) => w.hoechstpreis));
  const offen = input.borrowerTeamId ? verliehenOffen(gameState, lenderTeamId, input.borrowerTeamId) : 0;
  const jeSchuldner = verleihRahmenFuer(gameState, lenderTeamId).jeSchuldner - offen;
  return roundCash(Math.max(0, Math.min((lendable - eigenerWunsch) * share, jeSchuldner)));
}

export type LoanOffer = {
  lenderType: "bank" | "team";
  lenderTeamId: string | null;
  lenderName: string;
  maxAmount: number;
  interestRatePerSeason: number;
  installmentPerSeason: number;
  relationshipValue: number | null;
  /** Raten-Saison: die gleichbleibende Rate je Spieltag und die Zahl der Raten (Laufzeit x Spieltage). */
  rateJeSpieltag?: number;
  ratenGesamt?: number;
  /** Zinsen ueber die ganze Laufzeit. */
  gesamtZinsen: number;
};

/**
 * Rate und Gesamtzinsen eines Kredits zu einem Satz: in einer Raten-Saison je Spieltag, sonst als Jahresrate. EINE Rechnung fuer Angebot,
 * Vorschau und Buchung, damit gezeigt = gebucht.
 */
export function kreditKonditionen(gameState: GameState, principal: number, ratePerSeason: number, termSeasons: number) {
  const n = ratenJeSaisonFuer(gameState);
  const laufzeit = clamp(Math.round(termSeasons), MIN_TERM_SEASONS, MAX_TERM_SEASONS);
  if (n != null) {
    const k = ratenKonditionen(principal, ratePerSeason, laufzeit, n);
    return {
      installmentPerSeason: k.installmentPerSeason,
      rateJeSpieltag: k.rateJeSpieltag as number | undefined,
      ratenGesamt: k.ratenGesamt as number | undefined,
      ratenJeSaison: n as number | undefined,
      gesamtZinsen: roundCash(Math.max(0, k.rateJeSpieltag * k.ratenGesamt - Math.max(0, principal))),
    };
  }
  const installment = annuityInstallment(principal, ratePerSeason, laufzeit);
  return {
    installmentPerSeason: installment,
    rateJeSpieltag: undefined as number | undefined,
    ratenGesamt: undefined as number | undefined,
    ratenJeSaison: undefined as number | undefined,
    gesamtZinsen: roundCash(Math.max(0, installment * laufzeit - Math.max(0, principal))),
  };
}

/**
 * Baut die Angebotsliste für eine Kreditsumme/Laufzeit — Bank + jedes eligible Team, siehe
 * docs/design/kredit-system.md ("Phase 3 — Angebots-UI"). Power sowohl das menschliche
 * Angebots-UI als auch die KI-Kreditwahl (Phase 3 KI-Anbindung). Season 1 = keine Kredite (harte
 * Regel) -> leere Liste, dasselbe Verhalten wie `originateLoan`.
 */
/**
 * Summe, die dieses Team aktuell an andere verliehen hat (aktive und geplatzte Kredite).
 *
 * Gegenzaehler zum Kredit-Budget eines von Hand gefuehrten Teams: mehr als das Budget darf nie
 * gleichzeitig draussen sein. Geplatzte Kredite zaehlen mit — das Geld ist ja ebenfalls weg.
 */
export function getTeamLentOutTotal(gameState: GameState, lenderTeamId: string): number {
  return (gameState.seasonState.loans ?? [])
    .filter(
      (loan) =>
        loan.lenderTeamId === lenderTeamId && (loan.status === "active" || loan.status === "defaulted"),
    )
    .reduce((sum, loan) => sum + (loan.principalOutstanding ?? 0), 0);
}

export function buildLoanOffers(
  gameState: GameState,
  borrowerTeamId: string,
  principal: number,
  termSeasons: number,
  options?: { allowSeason1?: boolean; saison?: boolean },
): LoanOffer[] {
  // Saison 1 ist frei (Finanzkonzept f.6); `allowSeason1` bleibt als wirkungslose Option, damit alte Aufrufer nicht brechen.
  void options;

  const borrower = gameState.teams.find((team) => team.teamId === borrowerTeamId) ?? null;
  if (!borrower) return [];
  if (!Number.isFinite(principal) || principal <= 0) return [];
  // SAISON_KREDIT: ganze C wie in `originateLoan` (gezeigt = gebucht); `saison` = Kredit fuer die Zahlungsfaehigkeit.
  const saison = options?.saison === true && saisonKreditAktivFuer(gameState);
  if (saisonKreditAktivFuer(gameState)) principal = ganzeMillionen(principal);
  // SCHULDEN_VERKAUF: dieselbe Hoechstlaufzeit wie beim Buchen (gezeigt = gebucht).
  if (kreditDeckelAktiv(gameState)) termSeasons = Math.min(termSeasons, laufzeitDeckel(gameState, borrowerTeamId, Math.ceil(principal)));

  // Distress-Gate (jetzt für Mensch UND KI, vorher KI-only): geplatzte Schuld → keine Neuaufnahme,
  // also gar keine Angebote (der Marktplatz zeigt dann konsistent „kein Kreditrahmen"). Below-min bleibt
  // als Überlebenskredit ausgenommen. Siehe `isDefaultedDebtBorrowBlocked`.
  const gesperrtWegenAusfall = isDefaultedDebtBorrowBlocked(gameState, borrowerTeamId);
  if (gesperrtWegenAusfall && !saison) return [];

  const borrowerIdentity = gameState.teamIdentities.find((entry) => entry.teamId === borrowerTeamId) ?? null;
  const borrowerFinances = borrowerIdentity?.finances ?? 5;
  const marketValueTotal = getTeamMarketValueTotal(gameState, borrowerTeamId);
  const annualRevenue = estimateTeamAnnualRevenue(gameState, borrowerTeamId);
  // Kapazität berücksichtigt AKTIVE + GEPLATZTE Restschuld (reale offene Verpflichtungen), siehe
  // `getTeamOwedOutstandingDebt`.
  const currentOutstandingDebt = getTeamOwedOutstandingDebt(gameState, borrowerTeamId);
  const capacity = computeBorrowingCapacity({
    cash: borrower.cash,
    marketValueTotal,
    annualRevenue,
    currentOutstandingDebt,
  });

  const saetze = zinsSaetzeFuer(gameState);
  const bankTerms = computeLoanTerms({ principal, termSeasons, finances: borrowerFinances, leitzins: saetze?.leitzins, halbiert: klubGeldplanAktivFuer(gameState) });
  // Ueber dem Rahmen (nur `saison`): die Bank leiht trotzdem, mit Aufschlag.
  const bankZins = saison && (gesperrtWegenAusfall || principal > capacity) ? zinsUeberRahmen(bankTerms.interestRatePerSeason, saetze?.leitzins, klubGeldplanAktivFuer(gameState)) : bankTerms.interestRatePerSeason;
  const bankK = kreditKonditionen(gameState, principal, bankZins, termSeasons);
  const offers: LoanOffer[] = [
    {
      lenderType: "bank",
      lenderTeamId: null,
      lenderName: "Bank",
      maxAmount: saison ? Math.max(capacity, principal) : capacity,
      interestRatePerSeason: bankZins,
      installmentPerSeason: bankK.installmentPerSeason,
      relationshipValue: null,
      ...(bankK.rateJeSpieltag != null ? { rateJeSpieltag: bankK.rateJeSpieltag, ratenGesamt: bankK.ratenGesamt } : {}),
      gesamtZinsen: bankK.gesamtZinsen,
    },
  ];

  for (const lender of gameState.teams) {
    if (gesperrtWegenAusfall) break;
    if (lender.teamId === borrowerTeamId) continue;
    /**
     * GEMELDET, nachdem der Fuell-Lauf schon einmal fuer ein fremdes Team eingekauft hatte:
     * dieselbe Luecke auf der Geldseite. Im Messlauf lieh sich H-R 32.0 und R-R 16.4 Mio
     * ausgerechnet beim MANUELL gefuehrten Team — 48.4 Mio verliessen dessen Konto, ohne dass der
     * Spieler gefragt wurde. Sein Cash fiel von 91.3 auf 42.9.
     *
     * Ein Team-Kredit ist eine Entscheidung ueber fremdes Geld. Fuer KI-Teams trifft sie die KI,
     * fuer ein von Hand gefuehrtes Team gehoert sie dem Spieler — solange es dafuer keine
     * Zustimmungs-Ansicht gibt, taucht es als Geldgeber gar nicht erst auf. Die Bank steht immer im
     * Angebot (oben fest eingetragen), es bleibt also nie jemand ohne Kreditrahmen zurueck.
     */
    const lenderControl = getTeamControlSettings(gameState, lender.teamId);
    const lenderIstManuell = (lenderControl?.controlMode ?? "ai") === "manual";
    // Was ein von Hand gefuehrtes Team hoechstens verleiht: sein gesetztes Budget minus dem, was
    // davon schon draussen ist. Ohne Budget (Startwert) kommt 0 heraus — dann kein Angebot.
    const manuellerRahmen = lenderIstManuell
      ? Math.max(0, (lenderControl?.lendingBudget ?? 0) - getTeamLentOutTotal(gameState, lender.teamId))
      : Number.POSITIVE_INFINITY;
    if (lenderIstManuell && manuellerRahmen < principal) continue;
    const relationshipValue = getTeamRelationshipValue(gameState, lender.teamId, borrowerTeamId);
    if (relationshipValue <= RIVAL_CUTOFF) continue;

    let lenderOfferAmount = computeLenderOfferAmount(gameState, lender.teamId, { relationshipValue, borrowerTeamId });
    if (!lenderIstManuell) lenderOfferAmount = nurUeberschuss(gameState, lender.teamId, lenderOfferAmount, principal);
    if (lenderOfferAmount < principal) continue;

    const lenderIdentity = gameState.teamIdentities.find((entry) => entry.teamId === lender.teamId) ?? null;
    const profile = getTeamStrategyProfile(gameState, lender.teamId);
    const rate = computeTeamLoanRate({
      bankRate: bankTerms.interestRatePerSeason,
      relationshipValue,
      lenderFinances: lenderIdentity?.finances ?? 5,
      lenderCashPriority: profile?.bias.cashPriority ?? 5,
      // Der Verleiher darf nicht unter seinen eigenen Schuldzins gehen (`ua6cx9`).
      lenderHighestDebtRate: getTeamHighestDebtRate(gameState, lender.teamId),
      rabatt: istGeldverleiher(gameState, lender.teamId) ? GELDVERLEIHER.zinsRabatt : 0,
      guthabenzins: saetze?.guthaben,
      termSeasons,
      luft: geberLuft(gameState, lender.teamId, relationshipValue, principal),
    });

    const teamK = kreditKonditionen(gameState, principal, rate, termSeasons);
    offers.push({
      lenderType: "team",
      lenderTeamId: lender.teamId,
      lenderName: lender.name,
      maxAmount: Math.min(lenderOfferAmount, capacity, manuellerRahmen),
      interestRatePerSeason: rate,
      installmentPerSeason: teamK.installmentPerSeason,
      relationshipValue,
      ...(teamK.rateJeSpieltag != null ? { rateJeSpieltag: teamK.rateJeSpieltag, ratenGesamt: teamK.ratenGesamt } : {}),
      gesamtZinsen: teamK.gesamtZinsen,
    });
  }

  // KM8: zahme Angebote aus dem Ausland (nur Menschen; Bedingungen in `ausland-kredit.ts`).
  if (!gesperrtWegenAusfall && principal <= capacity) {
    const zins = auslandKreditZins(gameState, termSeasons);
    for (const klub of zins == null ? [] : auslandKreditGeber(gameState, borrowerTeamId, principal)) {
      const k = kreditKonditionen(gameState, principal, zins!, termSeasons);
      offers.push({
        lenderType: "team",
        lenderTeamId: klub.id,
        lenderName: auslandKlubName(klub.id) ?? klub.id,
        maxAmount: Math.min(auslandKreditRahmen(gameState, borrowerTeamId), capacity),
        interestRatePerSeason: zins!,
        installmentPerSeason: k.installmentPerSeason,
        relationshipValue: null,
        ...(k.rateJeSpieltag != null ? { rateJeSpieltag: k.rateJeSpieltag, ratenGesamt: k.ratenGesamt } : {}),
        gesamtZinsen: k.gesamtZinsen,
      });
    }
  }

  return offers.sort((left, right) => left.interestRatePerSeason - right.interestRatePerSeason);
}

export type OriginateLoanInput = {
  borrowerTeamId: string;
  principal: number;
  termSeasons: number;
  /** Phase 3: optionaler Team-Verleiher statt der Bank. Default: Bank (unverändertes Verhalten). */
  lenderType?: "bank" | "team";
  lenderTeamId?: string;
};

export type OriginateLoanResult = {
  ok: boolean;
  loan: LoanRecord | null;
  reason: string | null;
  capacity: number;
  terms: LoanTerms | null;
  gameState: GameState;
};

/**
 * Kreditaufnahme (nur Preseason — wird vom Aufrufer erzwungen, dieser Service ist phasenlos).
 * Ohne execute: reine Vorschau/Validierung (keine Mutation). Phase 3: bei `lenderType: "team"`
 * leiht das Team statt der Bank — Cash-Transfer erfolgt zwischen Verleiher und Kreditnehmer, der
 * Satz kommt aus `computeTeamLoanRate` statt dem Bank-Satz, siehe
 * docs/design/kredit-system.md ("Phase 3 — Abwicklung").
 */
export function originateLoan(
  gameState: GameState,
  input: OriginateLoanInput,
  options?: {
    execute?: boolean;
    allowSeason1?: boolean;
    emergency?: boolean;
    /**
     * KI-KREDITANFRAGE (18.12., `lib/ai/ki-kredit-anfrage.ts`): der Geber hat dieses Geschaeft selbst angenommen. Dann zaehlt statt des
     * Angebotsanteils und des freigegebenen `lendingBudget` nur, dass seine Kasse ueber dem Liquiditaetspuffer den Betrag hergibt
     * (`getLendableCash`); Satz und Konditionen bleiben die des normalen Team-Angebots (gezeigt = gebucht).
     */
    geberZugestimmt?: boolean;
    /**
     * NUR FUER DIE VORSCHAU IM BROWSER (01.01.): der Server hat dieses Angebot auf dem vollen Spielstand gerechnet (`kreditAngeboteWieBeimBuchen`).
     * Der Browser sieht fremde Kassen nur als Stufe (`nebelKasseFuerBrowser`), darum prueft er den Geber nicht ein zweites Mal und nimmt den Satz aus dem Angebot.
     * Kein Schreibweg darf das setzen.
     */
    serverZusage?: { zins: number };
    /**
     * SAISON_KREDIT (22.12., Stempel `saisonKredit`): Kredit fuer die Zahlungsfaehigkeit (Gehaelter, Verlaengerungen, Vertragslose). Rahmen und geplatzte
     * Schuld sperren ihn nicht; darueber hinaus kostet er bei der Bank den Aufschlag. Ohne die Regel ohne Wirkung.
     */
    saison?: boolean;
    /** KM8: Zugabe des Nehmers im Klubgespraech (Anteil vom Banksatz) und ein beim Anruf schon zugesagter Satz (nie unter `klubZinsBoden`). */
    zusatzNachlass?: number;
    zugesagterZins?: number;
  },
): OriginateLoanResult {
  const borrower = gameState.teams.find((team) => team.teamId === input.borrowerTeamId) ?? null;
  const identity = gameState.teamIdentities.find((entry) => entry.teamId === input.borrowerTeamId) ?? null;

  if (!borrower) {
    return { ok: false, loan: null, reason: "borrower_not_found", capacity: 0, terms: null, gameState };
  }

  // Notkredit (Zahlungsunfähigkeits-Backstop): ein Team, das seine Verpflichtungen nicht decken kann, MUSS
  // das Geld irgendwoher bekommen (kein Cash darf unter 0 stehen). Deshalb umgeht ein `emergency`-Kredit
  // die S1-Sperre, das Distress-Gate und die Kapazitätsgrenze — er ist unfreiwillig, nicht strategisch.
  const emergency = options?.emergency === true;

  // Saison 1 ist frei (Finanzkonzept f.6, 22.11.: "Kredite ab Saison 1"); die alte harte Regel aus docs/design/kredit-system.md ist gefallen.
  // Die KI leiht in Saison 1 trotzdem nie fuer den Draft: das entscheidet `resolveAiLoanDecision`, nicht dieser Kern.

  // SCHULDEN_VERKAUF (29.12.): hoechstens 5 Saisons, bei KI-Klubs nach Groesse noch kuerzer.
  const gewuenscht = Math.round(input.termSeasons);
  const termSeasons = kreditDeckelAktiv(gameState) ? Math.min(gewuenscht, laufzeitDeckel(gameState, input.borrowerTeamId, Math.ceil(input.principal))) : gewuenscht;
  if (!Number.isFinite(input.principal) || input.principal <= 0) {
    return { ok: false, loan: null, reason: "invalid_principal", capacity: 0, terms: null, gameState };
  }
  if (!Number.isFinite(termSeasons) || termSeasons < MIN_TERM_SEASONS || termSeasons > MAX_TERM_SEASONS) {
    return { ok: false, loan: null, reason: "invalid_term_seasons", capacity: 0, terms: null, gameState };
  }

  // SAISON_KREDIT: Kredite nur in ganzen C, aufgerundet; laesst der Rahmen die Aufrundung nicht zu, wird abgerundet.
  const ganzzahlig = saisonKreditAktivFuer(gameState);
  const saison = ganzzahlig && options?.saison === true;
  const roh = input.principal;
  if (ganzzahlig) input = { ...input, principal: ganzeMillionen(roh) };

  const lenderType = input.lenderType ?? "bank";
  let lender: (typeof gameState.teams)[number] | null = null;
  let relationshipValue = 0;
  // KM8: Kredit aus dem Ausland -- der Geber ist kein Team unserer Liga, Geld kommt aus seiner Kasse.
  const auslandGeber = lenderType === "team" && istAuslandKlubId(input.lenderTeamId) ? input.lenderTeamId! : null;
  if (auslandGeber && !options?.serverZusage && !auslandKreditGeber(gameState, input.borrowerTeamId, input.principal).some((klub) => klub.id === auslandGeber)) {
    return { ok: false, loan: null, reason: "lender_insufficient_cash", capacity: 0, terms: null, gameState };
  }

  if (lenderType === "team" && !auslandGeber) {
    if (!input.lenderTeamId || input.lenderTeamId === input.borrowerTeamId) {
      return { ok: false, loan: null, reason: "invalid_lender", capacity: 0, terms: null, gameState };
    }
    const lenderTeamId = input.lenderTeamId;
    lender = gameState.teams.find((team) => team.teamId === lenderTeamId) ?? null;
    if (!lender) {
      return { ok: false, loan: null, reason: "lender_not_found", capacity: 0, terms: null, gameState };
    }
    relationshipValue = getTeamRelationshipValue(gameState, lenderTeamId, input.borrowerTeamId);
    if (relationshipValue <= RIVAL_CUTOFF) {
      return { ok: false, loan: null, reason: "lender_hostile_relationship", capacity: 0, terms: null, gameState };
    }
    let lenderOfferAmount = options?.geberZugestimmt
      ? getLendableCash(gameState, lenderTeamId)
      : computeLenderOfferAmount(gameState, lenderTeamId, { relationshipValue, borrowerTeamId: input.borrowerTeamId });
    if (!options?.geberZugestimmt && (getTeamControlSettings(gameState, lenderTeamId)?.controlMode ?? "ai") !== "manual") {
      lenderOfferAmount = nurUeberschuss(gameState, lenderTeamId, lenderOfferAmount, ganzzahlig ? Math.min(roh, input.principal) : input.principal);
    }
    if (ganzzahlig && !options?.serverZusage && lenderOfferAmount < input.principal && lenderOfferAmount >= roh && input.principal > 1) input = { ...input, principal: input.principal - 1 };
    if (!options?.serverZusage && lenderOfferAmount < input.principal) {
      return { ok: false, loan: null, reason: "lender_insufficient_cash", capacity: 0, terms: null, gameState };
    }
    // MEHRSPIELER (M3): ein von Hand gefuehrter Geber verleiht nur sein freigegebenes `lendingBudget` (minus dem, was schon draussen ist) --
    // dieselbe Regel wie im Angebot (`buildLoanOffers`), damit ein direkter POST kein fremdes Geld ueber die Freigabe hinaus holt. Ohne
    // Freigabe gar nichts. Der Notkredit laeuft ueber die Bank und beruehrt das nicht.
    const lenderControl = getTeamControlSettings(gameState, lenderTeamId);
    if ((lenderControl?.controlMode ?? "ai") === "manual" && !options?.geberZugestimmt && !options?.serverZusage) {
      const rahmen = Math.max(0, (lenderControl?.lendingBudget ?? 0) - getTeamLentOutTotal(gameState, lenderTeamId));
      if (rahmen < input.principal) {
        return { ok: false, loan: null, reason: "lender_budget_not_released", capacity: 0, terms: null, gameState };
      }
    }
  }

  const finances = identity?.finances ?? 5;
  const marketValueTotal = getTeamMarketValueTotal(gameState, input.borrowerTeamId);
  const annualRevenue = estimateTeamAnnualRevenue(gameState, input.borrowerTeamId);
  // Kapazität berücksichtigt AKTIVE + GEPLATZTE Restschuld (reale offene Verpflichtungen), siehe
  // `getTeamOwedOutstandingDebt`.
  const currentOutstandingDebt = getTeamOwedOutstandingDebt(gameState, input.borrowerTeamId);
  const capacity = computeBorrowingCapacity({
    cash: borrower.cash,
    marketValueTotal,
    annualRevenue,
    currentOutstandingDebt,
  });

  // Passte der ungerundete Betrag in den Rahmen, die Aufrundung aber nicht: abrunden statt ablehnen.
  if (ganzzahlig && !emergency && !saison && input.principal > capacity && roh <= capacity && input.principal > 1) {
    input = { ...input, principal: input.principal - 1 };
  }

  // Distress-Gate (jetzt für Mensch UND KI, vorher KI-only): geplatzte Schuld → keine Neuaufnahme, es sei
  // denn das Team steht unter dem harten Roster-Minimum (Überlebenskredit). Kapazität wird trotzdem
  // zurückgegeben, damit der Aufrufer den Rahmen weiterhin anzeigen kann. Siehe `isDefaultedDebtBorrowBlocked`.
  const gesperrtWegenAusfall = isDefaultedDebtBorrowBlocked(gameState, input.borrowerTeamId);
  if (!emergency && !saison && gesperrtWegenAusfall) {
    return { ok: false, loan: null, reason: DISTRESS_DEFAULTED_DEBT_REASON, capacity, terms: null, gameState };
  }

  if (!emergency && !saison && input.principal > capacity) {
    return { ok: false, loan: null, reason: "over_capacity", capacity, terms: null, gameState };
  }

  // SCHULDEN_VERKAUF (29.12.): Schuldentopf hoechstens eine Jahreseinnahme; KI-Klubs nur zum Saisonende und hoechstens zwei Kredite.
  // Unter der Regel darf auch der Saison-Kredit den Rahmen nach Vermoegen (Kasse und Kaderwert) nicht mehr ueberschreiten; der strengere Deckel gilt.
  const sperre = emergency
    ? null
    : kreditSperrGrund(gameState, input.borrowerTeamId, input.principal) ??
      (saison && input.principal > capacity && kreditDeckelAktiv(gameState) ? "over_capacity" : null);
  if (sperre) {
    return { ok: false, loan: null, reason: sperre, capacity, terms: null, gameState };
  }

  const saetze = zinsSaetzeFuer(gameState);
  let bankTerms = computeLoanTerms({ principal: input.principal, termSeasons, finances, leitzins: saetze?.leitzins, halbiert: klubGeldplanAktivFuer(gameState) });
  if (saison && lenderType === "bank" && (gesperrtWegenAusfall || input.principal > capacity)) {
    const rate = zinsUeberRahmen(bankTerms.interestRatePerSeason, saetze?.leitzins, klubGeldplanAktivFuer(gameState));
    bankTerms = { interestRatePerSeason: rate, installmentPerSeason: annuityInstallment(input.principal, rate, termSeasons) };
  }
  let terms = bankTerms;
  if (auslandGeber) {
    const zins = auslandKreditZins(gameState, termSeasons)!;
    terms = { interestRatePerSeason: zins, installmentPerSeason: annuityInstallment(input.principal, zins, termSeasons) };
  } else if (lenderType === "team" && lender) {
    const lenderIdentity = gameState.teamIdentities.find((entry) => entry.teamId === lender!.teamId) ?? null;
    const lenderProfile = getTeamStrategyProfile(gameState, lender.teamId);
    let teamRate = computeTeamLoanRate({
      bankRate: bankTerms.interestRatePerSeason,
      relationshipValue,
      lenderFinances: lenderIdentity?.finances ?? 5,
      lenderCashPriority: lenderProfile?.bias.cashPriority ?? 5,
      // Wie im Angebot (`buildLoanOffers`): der Verleiher geht nicht unter seinen eigenen Schuldzins. Ohne diese Zeile wich der gebuchte
      // Satz vom gezeigten ab (gezeigt = gebucht).
      lenderHighestDebtRate: getTeamHighestDebtRate(gameState, lender.teamId),
      rabatt: istGeldverleiher(gameState, lender.teamId) ? GELDVERLEIHER.zinsRabatt : 0,
      guthabenzins: saetze?.guthaben,
      termSeasons,
      luft: geberLuft(gameState, lender.teamId, relationshipValue, input.principal),
      zusatz: options?.zusatzNachlass,
    });
    if (options?.zugesagterZins != null) teamRate = Math.min(teamRate, roundRate(Math.max(options.zugesagterZins, klubZinsBoden(gameState, lender.teamId, termSeasons))));
    terms = {
      interestRatePerSeason: teamRate,
      installmentPerSeason: annuityInstallment(input.principal, teamRate, termSeasons),
    };
  }
  if (options?.serverZusage) {
    const zins = options.serverZusage.zins;
    terms = { interestRatePerSeason: zins, installmentPerSeason: annuityInstallment(input.principal, zins, termSeasons) };
  }
  // RATEN JE SPIELTAG (22.11.): in einer Raten-Saison tilgt der Kredit je Spieltag; die Jahresrate ist dann Rate x Spieltage.
  const konditionen = kreditKonditionen(gameState, input.principal, terms.interestRatePerSeason, termSeasons);
  if (konditionen.rateJeSpieltag != null) {
    terms = { interestRatePerSeason: terms.interestRatePerSeason, installmentPerSeason: konditionen.installmentPerSeason };
  }

  // Uebergangsfenster: jeder Kredit eines KI-Klubs ausser dem Saison-Kredit ist der eine Fenster-Kredit.
  const uebergang =
    ganzzahlig && !saison && getTeamControlSettings(gameState, input.borrowerTeamId)?.controlMode === "ai" ? uebergangsFensterZielSaison(gameState) : null;

  const loan: LoanRecord = {
    loanId: `loan:${gameState.season.id}:${input.borrowerTeamId}:${randomUUID()}`,
    borrowerTeamId: input.borrowerTeamId,
    lenderType,
    ...(lenderType === "team" && input.lenderTeamId ? { lenderTeamId: input.lenderTeamId } : {}),
    principalOriginal: roundCash(input.principal),
    principalOutstanding: roundCash(input.principal),
    interestRatePerSeason: terms.interestRatePerSeason,
    termSeasons,
    seasonsRemaining: termSeasons,
    installmentPerSeason: terms.installmentPerSeason,
    originatedSeasonId: gameState.season.id,
    status: "active",
    missedPayments: 0,
    ...(saison ? { zweck: "saison" as const } : {}),
    // KREDITGELD (01.01.): Saison-, Not- und Auffuell-Kredite decken Gehaelter bzw. Pflichtkader und sind kein freies Transfergeld.
    ...(!saison && !emergency && kreditGeldModus() === "neu" ? { kreditGeld: neuesKreditGeld(gameState, input.borrowerTeamId, roundCash(input.principal)) } : {}),
    ...(uebergang != null ? { uebergangsFensterSaison: uebergang } : {}),
    ...(konditionen.rateJeSpieltag != null
      ? { ratenJeSaison: konditionen.ratenJeSaison, ratenOffen: konditionen.ratenGesamt, rateJeSpieltag: konditionen.rateJeSpieltag }
      : {}),
  };

  if (!options?.execute) {
    return { ok: true, loan, reason: null, capacity, terms, gameState };
  }

  const originationLog: LoanOriginationLogRecord = {
    loanId: loan.loanId,
    seasonId: gameState.season.id,
    borrowerTeamId: input.borrowerTeamId,
    borrowerCashDelta: roundCash(input.principal),
    lenderType,
    ...(lenderType === "team" && input.lenderTeamId
      ? { lenderTeamId: input.lenderTeamId, lenderCashDelta: roundCash(-input.principal) }
      : {}),
    principal: roundCash(input.principal),
    createdAt: new Date().toISOString(),
  };

  const ausgezahlt: GameState = auslandGeber ? mitAuslandKasse(gameState, new Map([[auslandGeber, -roundCash(input.principal)]])) : gameState;
  const nextGameState: GameState = {
    ...ausgezahlt,
    teams: gameState.teams.map((team) => {
      if (team.teamId === input.borrowerTeamId) {
        return { ...team, cash: roundCash(team.cash + input.principal) };
      }
      if (lenderType === "team" && team.teamId === input.lenderTeamId) {
        return { ...team, cash: roundCash(team.cash - input.principal) };
      }
      return team;
    }),
    seasonState: {
      ...gameState.seasonState,
      loans: [...(gameState.seasonState.loans ?? []), loan],
      loanOriginationLogs: [...(gameState.seasonState.loanOriginationLogs ?? []), originationLog],
    },
  };

  return { ok: true, loan, reason: null, capacity, terms, gameState: nextGameState };
}

/**
 * SAISON_KREDIT (22.12.): je Team und Saison gibt es höchstens EINEN Saison-Kredit. Reicht er nicht, wird derselbe erhöht statt ein zweiter aufgenommen:
 * Restschuld und Rate wachsen, Zins und Restlaufzeit bleiben. Nur ganze C, Bank oder derselbe Klub (Stempel `geldverleiher`). Die Auszahlung steht wie jede Vergabe im Kontoauszug.
 */
export function stockeSaisonKreditAuf(gameState: GameState, loanId: string, betrag: number): { ok: boolean; loan: LoanRecord | null; gameState: GameState } {
  const loan = (gameState.seasonState.loans ?? []).find((entry) => entry.loanId === loanId) ?? null;
  const plus = ganzeMillionen(betrag);
  // Ein Klub-Kredit (Stempel `geldverleiher`) wird nur aufgestockt, wenn der Geber von der KI gefuehrt ist und den Betrag noch hergibt.
  const geber = loan?.lenderType === "team" && geldverleiherAktivFuer(gameState) ? (loan.lenderTeamId ?? null) : null;
  const geberKann =
    geber != null &&
    (getTeamControlSettings(gameState, geber)?.controlMode ?? "ai") === "ai" &&
    nurUeberschuss(gameState, geber, computeLenderOfferAmount(gameState, geber, { relationshipValue: getTeamRelationshipValue(gameState, geber, loan!.borrowerTeamId), borrowerTeamId: loan!.borrowerTeamId }), plus) >= plus;
  if (!loan || (loan.zweck !== "saison" && loan.uebergangsFensterSaison == null) || loan.status === "paid" || (loan.lenderType !== "bank" && !geberKann) || !(plus > 0) || !saisonKreditAktivFuer(gameState) || kiAbrechnungAmSaisonende(gameState, loan.borrowerTeamId) || kreditSperrGrund(gameState, loan.borrowerTeamId, plus)) {
    return { ok: false, loan: null, gameState };
  }
  const rest = roundCash(loan.principalOutstanding + plus);
  const neu: LoanRecord = {
    ...loan,
    principalOriginal: roundCash(loan.principalOriginal + plus),
    principalOutstanding: rest,
    ...(istRatenKredit(loan)
      ? (() => {
          const rate = rateFuerRestraten(rest, loan.interestRatePerSeason, loan.ratenJeSaison!, loan.ratenOffen!);
          return { rateJeSpieltag: rate, installmentPerSeason: Math.round(rate * loan.ratenJeSaison! * 10) / 10 };
        })()
      : { installmentPerSeason: annuityInstallment(rest, loan.interestRatePerSeason, Math.max(1, loan.seasonsRemaining)) }),
  };
  const log: LoanOriginationLogRecord = {
    loanId,
    seasonId: gameState.season.id,
    borrowerTeamId: loan.borrowerTeamId,
    borrowerCashDelta: plus,
    lenderType: loan.lenderType,
    ...(geber ? { lenderTeamId: geber, lenderCashDelta: -plus } : {}),
    principal: plus,
    createdAt: new Date().toISOString(),
  };
  return {
    ok: true,
    loan: neu,
    gameState: {
      ...gameState,
      teams: gameState.teams.map((team) =>
        team.teamId === loan.borrowerTeamId ? { ...team, cash: roundCash(team.cash + plus) } : team.teamId === geber ? { ...team, cash: roundCash(team.cash - plus) } : team,
      ),
      seasonState: {
        ...gameState.seasonState,
        loans: (gameState.seasonState.loans ?? []).map((entry) => (entry.loanId === loanId ? neu : entry)),
        loanOriginationLogs: [...(gameState.seasonState.loanOriginationLogs ?? []), log],
      },
    },
  };
}

export type LoanSettlementRow = {
  loanId: string;
  borrowerTeamId: string;
  status: "paid_full" | "paid_partial" | "defaulted_capitalized" | "already_paid" | "already_defaulted";
  installmentCharged: number;
  interestPortion: number;
  principalPortion: number;
  cashDelta: number;
  capitalizedShortfall: number;
  penaltyApplied: number;
  boardConfidenceDelta: number;
  loanBecomesDefaulted: boolean;
  loanBecomesPaid: boolean;
};

export type LoanSettlementPreview = {
  seasonId: string;
  rows: LoanSettlementRow[];
  totalCashDelta: number;
  duplicateDetected: boolean;
  canApply: boolean;
};

function buildSettlementRows(gameState: GameState, seasonId: string): LoanSettlementRow[] {
  const loans = gameState.seasonState.loans ?? [];
  const cashByTeamId = new Map(gameState.teams.map((team) => [team.teamId, team.cash] as const));
  const rows: LoanSettlementRow[] = [];

  for (const loan0 of loans) {
    // RATEN JE SPIELTAG (22.11.): in einer Raten-Saison buchen die Spieltage diesen Kredit; hier nichts, sonst doppelt.
    if (ratenSicht(gameState, loan0)) continue;
    // Ein Raten-Kredit in einer Saison OHNE Raten (Rueckweg) wird zur Jahresrate zurueckgerechnet.
    const loan = alsJahresrateKredit(loan0);
    if (loan.status === "paid") {
      rows.push({
        loanId: loan.loanId,
        borrowerTeamId: loan.borrowerTeamId,
        status: "already_paid",
        installmentCharged: 0,
        interestPortion: 0,
        principalPortion: 0,
        cashDelta: 0,
        capitalizedShortfall: 0,
        penaltyApplied: 0,
        boardConfidenceDelta: 0,
        loanBecomesDefaulted: false,
        loanBecomesPaid: false,
      });
      continue;
    }
    // Ein Kredit in Verzug (`defaulted`) wird WEITER eingezogen (PM-Entscheidung 22.11.): wie ein aktiver, dazu -1 Vorstandsvertrauen je Saison in Verzug.
    const inVerzug = loan.status === "defaulted";

    const interestPortion = roundCash(loan.principalOutstanding * loan.interestRatePerSeason);
    const rawInstallment = loan.seasonsRemaining <= 1 ? loan.principalOutstanding + interestPortion : loan.installmentPerSeason;
    const installment = roundCash(Math.min(rawInstallment, loan.principalOutstanding + interestPortion));
    const principalPortion = roundCash(Math.max(0, installment - interestPortion));

    const availableCash = cashByTeamId.get(loan.borrowerTeamId) ?? 0;

    if (availableCash >= installment) {
      cashByTeamId.set(loan.borrowerTeamId, roundCash(availableCash - installment));
      const nextOutstanding = roundCash(loan.principalOutstanding - principalPortion);
      const nextSeasonsRemaining = Math.max(0, loan.seasonsRemaining - 1);
      rows.push({
        loanId: loan.loanId,
        borrowerTeamId: loan.borrowerTeamId,
        status: "paid_full",
        installmentCharged: installment,
        interestPortion,
        principalPortion,
        cashDelta: -installment,
        capitalizedShortfall: 0,
        penaltyApplied: 0,
        boardConfidenceDelta: inVerzug ? -1 : 0,
        loanBecomesDefaulted: false,
        loanBecomesPaid: nextOutstanding <= 0 || nextSeasonsRemaining === 0,
      });
      continue;
    }

    // Zahlungsausfall: verfügbares Cash wird vollständig eingezogen, der Rest kapitalisiert.
    const paidPortion = roundCash(Math.max(0, availableCash));
    const shortfall = roundCash(Math.max(0, installment - paidPortion));
    const penalty = roundCash(shortfall * DEFAULT_PENALTY_RATE);
    // Auf die Restschuld kommt nur der UNGEZAHLTE ZINS plus der Strafzins: die ungezahlte Tilgung steckt schon in `principalOutstanding`
    // (naechste Restschuld = Restschuld - gezahlte Tilgung + capitalizedShortfall) und darf nicht ein zweites Mal aufgeschlagen werden.
    const unpaidInterest = roundCash(Math.max(0, interestPortion - Math.min(interestPortion, paidPortion)));
    const capitalizedShortfall = roundCash(unpaidInterest + penalty);
    cashByTeamId.set(loan.borrowerTeamId, 0);
    const nextMissedPayments = loan.missedPayments + 1;

    rows.push({
      loanId: loan.loanId,
      borrowerTeamId: loan.borrowerTeamId,
      status: "defaulted_capitalized",
      installmentCharged: paidPortion,
      interestPortion: Math.min(interestPortion, paidPortion),
      principalPortion: Math.max(0, paidPortion - Math.min(interestPortion, paidPortion)),
      cashDelta: -paidPortion,
      capitalizedShortfall,
      penaltyApplied: penalty,
      boardConfidenceDelta: -1,
      loanBecomesDefaulted: !inVerzug && nextMissedPayments >= DEFAULT_MISSED_PAYMENTS_THRESHOLD,
      loanBecomesPaid: false,
    });
  }

  return rows;
}

export function previewLoanSettlement(gameState: GameState, seasonId?: string): LoanSettlementPreview {
  const resolvedSeasonId = seasonId ?? gameState.season.id;
  const existingLog = (gameState.seasonState.loanApplyLogs ?? []).some(
    (log) => log.seasonId === resolvedSeasonId && log.kind !== "early_payoff",
  );
  const rows = buildSettlementRows(gameState, resolvedSeasonId);
  const totalCashDelta = roundCash(rows.reduce((sum, row) => sum + row.cashDelta, 0));

  return {
    seasonId: resolvedSeasonId,
    rows,
    totalCashDelta,
    duplicateDetected: existingLog,
    canApply: !existingLog && rows.some((row) => row.status === "paid_full" || row.status === "defaulted_capitalized"),
  };
}

export type LoanSettlementApplyResult = {
  ok: boolean;
  applied: boolean;
  duplicateDetected: boolean;
  preview: LoanSettlementPreview;
  gameState: GameState;
};

/**
 * Saison-Abschluss-Schritt `loan_settlement`. Belastet Cash pro aktivem Kredit, reduziert
 * Restschuld/Restlaufzeit, kapitalisiert Zahlungsausfälle inkl. Strafzins und Board-Confidence-Hit.
 * Idempotent über `loanApplyLogs` (seasonId), analog `objectiveRewardApplyLogs`.
 */
export function applyLoanSettlement(
  gameState: GameState,
  options?: { execute?: boolean; seasonId?: string },
): LoanSettlementApplyResult {
  const seasonId = options?.seasonId ?? gameState.season.id;
  const preview = previewLoanSettlement(gameState, seasonId);

  if (preview.duplicateDetected) {
    return { ok: true, applied: false, duplicateDetected: true, preview, gameState };
  }
  if (!options?.execute) {
    return { ok: true, applied: false, duplicateDetected: false, preview, gameState };
  }
  if (!preview.canApply) {
    return { ok: true, applied: false, duplicateDetected: false, preview, gameState };
  }

  const rowsByLoanId = new Map(preview.rows.map((row) => [row.loanId, row] as const));
  const loansByLoanId = new Map((gameState.seasonState.loans ?? []).map((loan) => [loan.loanId, loan] as const));
  const cashDeltaByTeamId = new Map<string, number>();
  for (const row of preview.rows) {
    if (row.cashDelta === 0) continue;
    cashDeltaByTeamId.set(row.borrowerTeamId, roundCash((cashDeltaByTeamId.get(row.borrowerTeamId) ?? 0) + row.cashDelta));

    // Phase 3: Team-Kredite lassen die Rate nicht "verschwinden" — der Verleiher kassiert genau
    // den tatsächlich eingezogenen Betrag (installmentCharged), auch bei Teilzahlung/Default. Der
    // Verleiher trägt so das Ausfallrisiko, keine Phantom-Gutschrift.
    const loan = loansByLoanId.get(row.loanId);
    if (loan?.lenderType === "team" && loan.lenderTeamId && row.installmentCharged > 0) {
      cashDeltaByTeamId.set(
        loan.lenderTeamId,
        roundCash((cashDeltaByTeamId.get(loan.lenderTeamId) ?? 0) + row.installmentCharged),
      );
    }
  }

  const nextLoans = (gameState.seasonState.loans ?? []).map((loan0) => {
    // Siehe `buildSettlementRows`: Spieltags-Kredite bleiben unberuehrt, Raten-Kredite ohne Raten-Saison werden zur Jahresrate.
    if (ratenSicht(gameState, loan0)) return loan0;
    const loan = alsJahresrateKredit(loan0);
    const row = rowsByLoanId.get(loan.loanId);
    if (!row || row.status === "already_paid" || row.status === "already_defaulted") {
      return loan;
    }
    if (row.status === "paid_full") {
      const nextOutstanding = roundCash(Math.max(0, loan.principalOutstanding - row.principalPortion));
      const nextSeasonsRemaining = Math.max(0, loan.seasonsRemaining - 1);
      const becomesPaid = nextOutstanding <= 0 || nextSeasonsRemaining === 0;
      return {
        ...loan,
        principalOutstanding: becomesPaid ? 0 : nextOutstanding,
        seasonsRemaining: nextSeasonsRemaining,
        status: becomesPaid ? ("paid" as const) : loan.status,
        ...(becomesPaid ? { bezahltSaisonId: gameState.season.id } : {}),
      };
    }
    // defaulted_capitalized
    const nextOutstanding = Math.max(0, roundCash(loan.principalOutstanding - row.principalPortion + row.capitalizedShortfall));
    const nextMissedPayments = loan.missedPayments + 1;
    // Keine Ballonzahlung am Laufzeitende: die verpasste Saison bleibt Restlaufzeit, und ist es die letzte, kommt eine Saison dazu; die Rate
    // wird ueber die Restlaufzeit neu verrentet.
    const nextSeasonsRemaining = Math.max(2, loan.seasonsRemaining);
    return {
      ...loan,
      principalOutstanding: nextOutstanding,
      seasonsRemaining: nextSeasonsRemaining,
      installmentPerSeason: annuityInstallment(nextOutstanding, loan.interestRatePerSeason, nextSeasonsRemaining),
      missedPayments: nextMissedPayments,
      status: row.loanBecomesDefaulted ? ("defaulted" as const) : loan.status,
    };
  });

  const nextBoardConfidence = { ...(gameState.seasonState.boardConfidence ?? {}) };
  for (const row of preview.rows) {
    if (row.boardConfidenceDelta === 0) continue;
    const current = nextBoardConfidence[row.borrowerTeamId];
    const nextValue = clamp(roundCash((current?.value ?? 5) + row.boardConfidenceDelta), 1, 10);
    nextBoardConfidence[row.borrowerTeamId] = {
      teamId: row.borrowerTeamId,
      value: nextValue,
      pressure: clamp(roundCash(11 - nextValue), 1, 10),
      warnings: current?.warnings ?? [],
    };
  }

  const now = new Date().toISOString();
  const newLogs = preview.rows
    .filter((row) => row.status === "paid_full" || row.status === "defaulted_capitalized")
    .map((row) => ({
      seasonId,
      loanId: row.loanId,
      installmentCharged: row.installmentCharged,
      interestPortion: row.interestPortion,
      principalPortion: row.principalPortion,
      createdAt: now,
    }));

  const nextGameState: GameState = {
    ...mitAuslandKasse(gameState, cashDeltaByTeamId),
    teams: gameState.teams.map((team) => {
      const delta = cashDeltaByTeamId.get(team.teamId) ?? 0;
      if (delta === 0) return team;
      const rawNext = roundCash(team.cash + delta);
      // KEIN Clamp auf 0: das wuerde Geld aus dem Nichts erzeugen. Ein negativer Stand bleibt negativ
      // — auch ueber das Saisonende hinaus. Das Team muss ihn selbst aufloesen (verkaufen, leihen),
      // siehe `collectNegativeCashTeams`.
      return { ...team, cash: rawNext };
    }),
    seasonState: {
      ...gameState.seasonState,
      loans: nextLoans,
      boardConfidence: nextBoardConfidence,
      loanApplyLogs: [...(gameState.seasonState.loanApplyLogs ?? []), ...newLogs],
    },
  };

  return { ok: true, applied: true, duplicateDetected: false, preview, gameState: nextGameState };
}


export type InsolvencyBackstopResult = {
  gameState: GameState;
  emergencyLoans: Array<{ teamId: string; principal: number }>;
  warnings: string[];
};

/**
 * ZAHLUNGSUNFÄHIGKEITS-AUSGLEICH — NUR AM ENDE DES KAUFFENSTERS, NICHT AM SAISONENDE.
 *
 * CHRIS' REGEL, zweimal geschärft:
 *   (1) „d-p darf negativ in die neue Saison gehen das ist ok! Nur nach dem kaufen und kredite
 *       aufnehmen darf es nicht mehr negativ sein."
 *   (2) „den kredit sollen sie ja erst aufnehmen wenn sie schon verkauft haben und dann entweder
 *       einen brauchen zum kaufen von neuen spielern oder dann das minus ausgleichen müssen aber
 *       nicht am ende einer season!"
 *
 * DER ZEITPUNKT IST DIE GANZE REGEL. Am Saisonende hat ein Team noch nichts tun können — dort ein
 * Minus wegzukreditieren nimmt ihm die Entscheidung ab und lässt eine halbe Liga auf exakt 0,0
 * stehen (gemessen: 9 von 32 nach Saison 2, 164,2 Mio ungefragte Kreditsumme). Am Ende des
 * Kauffensters ist es umgekehrt: da HAT das Team verkauft, gekauft und den regulären Kredit-Pass
 * hinter sich. Was dann noch fehlt, ist ein echter Fehlbetrag, mit dem es nicht in die Saison gehen
 * kann.
 *
 * Kein `Math.max(0, …)`-Clamp: der Fehlbetrag wird zu einer verzinsten Restschuld im normalen
 * Kreditsystem (`emergency: true` umgeht Kapazitäts-, Distress- und S1-Gate, weil er unfreiwillig
 * ist). Es entsteht kein Geld aus dem Nichts.
 *
 * Für das Saisonende gibt es `collectNegativeCashTeams` — feststellen statt ausgleichen.
 */
export function applyInsolvencyBackstop(input: { gameState: GameState; saveId: string }): InsolvencyBackstopResult {
  let gameState = input.gameState;
  const emergencyLoans: Array<{ teamId: string; principal: number }> = [];
  const warnings: string[] = [];
  // Stempel `abgangsRegeln`: wer selbst entscheidet, bekommt keinen Kredit aufgedraengt, sondern eine Meldung im Postfach (`kasse_minus`).
  for (const team of input.gameState.teams) {
    if (!bekommtPflichtkredit(input.gameState, team.teamId)) continue;
    // SCHULDEN_VERKAUF (29.12.): das Minus bleibt stehen (Dispo), abgerechnet wird gebuendelt zum Saisonende nach den Verkaeufen.
    if (kiAbrechnungAmSaisonende(input.gameState, team.teamId)) continue;
    const current = gameState.teams.find((entry) => entry.teamId === team.teamId);
    if (!current || current.cash >= -0.01) continue;
    const shortfall = roundCash(-current.cash);
    if (shortfall <= 0) continue;

    // SAISON_KREDIT: im Uebergangsfenster stockt ein KI-Klub seinen Fenster-Kredit auf, statt einen zweiten zu nehmen.
    const zielSaison = getTeamControlSettings(gameState, team.teamId)?.controlMode === "ai" ? uebergangsFensterZielSaison(gameState) : null;
    const fensterKredit = zielSaison == null ? null : uebergangsKreditVon(gameState, team.teamId, zielSaison);
    if (fensterKredit) {
      const mehr = stockeSaisonKreditAuf(gameState, fensterKredit.loanId, shortfall);
      if (mehr.ok) {
        gameState = mehr.gameState;
        emergencyLoans.push({ teamId: team.teamId, principal: ganzeMillionen(shortfall) });
        continue;
      }
    }

    const result = originateLoan(
      gameState,
      { borrowerTeamId: team.teamId, principal: shortfall, termSeasons: INSOLVENCY_BACKSTOP_TERM_SEASONS, lenderType: "bank" },
      { execute: true, emergency: true },
    );
    if (result.ok) {
      gameState = result.gameState;
      emergencyLoans.push({ teamId: team.teamId, principal: shortfall });
    } else {
      warnings.push(`insolvency_backstop_failed:${team.teamId}:${result.reason ?? "unknown"}`);
    }
  }

  return { gameState, emergencyLoans, warnings };
}

export type NegativeCashTeam = { teamId: string; shortfall: number };

export type NegativeCashReport = {
  teams: NegativeCashTeam[];
  warnings: string[];
};

/**
 * WER DIE SAISON IM MINUS BEENDET — nur festgestellt, nicht ausgeglichen.
 *
 * ENTSCHEIDUNG VON CHRIS (2026-08): „teams können auch ins negative gehen und müssen das dann mit
 * verkäufen und krediten wieder auffüllen! es darf nicht einfach geld erschummelt und auf 0 gesetzt
 * werden."
 *
 * AM SAISONENDE LIEF BISHER DERSELBE AUSGLEICH wie am Ende des Kauffensters
 * (`applyInsolvencyBackstop`): jedes Team mit negativem Cash bekam ungefragt einen Bank-Kredit über
 * exakt den Fehlbetrag, Cash danach 0. Gedacht war er als das kleinere Übel gegenüber einem
 * `Math.max(0, …)`-Clamp — der Fehlbetrag blieb ja als verzinste Restschuld stehen.
 *
 * AM SAISONENDE IST DER ZEITPUNKT ABER FALSCH. Dort hat das Team noch nichts tun können — es hat
 * weder verkauft noch gekauft. Nach der Abrechnung von Saison 2 standen deshalb 9 von 32 Teams auf
 * exakt 0,0 und kein einziges im Minus, zusammen 164,2 Mio Kreditsumme, die niemand beantragt hatte.
 * Eine halbe Liga auf demselben glatten Wert ist kein Spielstand, den man liest, sondern einer, dem
 * man misstraut.
 *
 * Am Ende des KAUFFENSTERS bleibt der Ausgleich dagegen bestehen (`applyInsolvencyBackstop` oben):
 * da hat das Team verkauft, gekauft und den regulären Kredit-Pass hinter sich.
 *
 * DIE MECHANIK, DIE JETZT GREIFT, GIBT ES BEREITS: negatives Cash blockiert Käufe
 * (`evaluateAiBuyDecision`), erzwingt Notverkäufe (`ergaenzeNotverkaeufe`) und treibt den
 * Verkaufsdruck (`resolveCashPressureScore` gibt bei negativem Cash den Höchstwert). Der Weg zurück
 * ist also gebaut — er wurde nur nie betreten, weil der Backstop vorher zumachte.
 *
 * Diese Funktion ändert NICHTS am Zustand. Sie liefert die Liste, damit der Saisonabschluss sie als
 * Warnung ausweisen kann.
 */
export function collectNegativeCashTeams(gameState: GameState): NegativeCashReport {
  const teams: NegativeCashTeam[] = [];
  for (const team of gameState.teams) {
    if (team.cash >= -0.01) continue;
    teams.push({ teamId: team.teamId, shortfall: roundCash(-team.cash) });
  }
  return {
    teams,
    warnings: teams.map(
      (entry) => `negatives_cash_am_saisonende:${entry.teamId}:${entry.shortfall}`,
    ),
  };
}

export type EarlyPayoffQuote = {
  payoff: number;
  principalPortion: number;
  foregoneInterest: number;
  feePortion: number;
};

/**
 * Vorab-Rückzahlung (vorzeitige Ablösung), siehe docs/design/kredit-system.md
 * ("Vorab-Rückzahlung"):
 *   remainingScheduled = installmentPerSeason * seasonsRemaining
 *   foregoneInterest   = max(0, remainingScheduled - principalOutstanding)
 *   payoff             = principalOutstanding + PREPAYMENT_FEE_RATE * foregoneInterest
 * Nur sinnvoll für `status === "active"` — für andere Status liefert es trotzdem eine
 * (rechnerisch bedeutungslose) Zahl zurück; Aufrufer prüfen den Status separat.
 */
export function computeEarlyPayoff(loan0: LoanRecord, gameState?: GameState): EarlyPayoffQuote {
  // GEZEIGT = GEBUCHT (M1): in einer Saison ohne Raten bucht das Saisonende die Jahresrate; ein Raten-Kredit wird dort zurueckgerechnet.
  const loan = gameState && istRatenKredit(loan0) && !ratenSicht(gameState, loan0) ? alsJahresrateKredit(loan0) : loan0;
  // RATEN JE SPIELTAG (22.11.): die geplante Restsumme sind die offenen Spieltagsraten.
  const remainingScheduled = istRatenKredit(loan)
    ? roundCash((loan.rateJeSpieltag ?? 0) * (loan.ratenOffen ?? 0))
    : roundCash(loan.installmentPerSeason * loan.seasonsRemaining);
  const foregoneInterest = roundCash(Math.max(0, remainingScheduled - loan.principalOutstanding));
  const feePortion = roundCash(PREPAYMENT_FEE_RATE * foregoneInterest);
  const principalPortion = roundCash(Math.max(0, loan.principalOutstanding));
  const payoff = roundCash(principalPortion + feePortion);
  return { payoff, principalPortion, foregoneInterest, feePortion };
}

export type ApplyEarlyPayoffResult = {
  ok: boolean;
  reason: string | null;
  payoff: number;
  gameState: GameState;
};

/**
 * Vorab-Rückzahlung ausführen (Verkaufsphase). Ohne execute: reine Vorschau/Validierung (keine
 * Mutation). Belastet Cash des Kreditnehmers, setzt den Kredit auf `status: "paid"`.
 * Team-zu-Team-Kredite (Phase 3): die Ablösesumme fließt an den Verleiher, siehe
 * docs/design/kredit-system.md ("Vorab-Rückzahlung").
 */
export function applyEarlyPayoff(
  gameState: GameState,
  loanId: string,
  /** SCHULDEN_VERKAUF: `auchVerzug` tilgt auch einen Kredit im Verzug, `teilBetrag` unter der Abloesesumme tilgt anteilig. */
  options?: { execute?: boolean; auchVerzug?: boolean; teilBetrag?: number },
): ApplyEarlyPayoffResult {
  const loan = (gameState.seasonState.loans ?? []).find((entry) => entry.loanId === loanId) ?? null;
  if (!loan) {
    return { ok: false, reason: "loan_not_found", payoff: 0, gameState };
  }
  if (loan.status !== "active" && !(options?.auchVerzug && loan.status === "defaulted")) {
    return { ok: false, reason: "loan_not_active", payoff: 0, gameState };
  }

  const borrower = gameState.teams.find((team) => team.teamId === loan.borrowerTeamId) ?? null;
  if (!borrower) {
    return { ok: false, reason: "borrower_not_found", payoff: 0, gameState };
  }

  const voll = computeEarlyPayoff(loan);
  const teil = options?.teilBetrag != null && options.teilBetrag < voll.payoff ? Math.max(0, options.teilBetrag) / voll.payoff : 1;
  const payoff = teil < 1 ? roundCash(voll.payoff * teil) : voll.payoff;
  const principalPortion = teil < 1 ? roundCash(voll.principalPortion * teil) : voll.principalPortion;
  const feePortion = roundCash(payoff - principalPortion);
  if (teil <= 0 || borrower.cash < payoff) {
    return { ok: false, reason: "insufficient_cash", payoff, gameState };
  }

  if (!options?.execute) {
    return { ok: true, reason: null, payoff, gameState };
  }

  // Ledger-Eintrag für die Reconciliation (transfer-finance-audit.ts:getSeasonLoanCashByTeam):
  // ohne ihn belastet die Ablösung `team.cash` (Kreditnehmer −payoff, Team-Verleiher +payoff), ohne
  // dass der Cash-Sprung aus den Logs rekonstruierbar wäre → falsches `cash_reconciliation_delta_hard`.
  // Schema wie eine Saison-End-Rate: `installmentCharged === principalPortion + interestPortion`,
  // wobei die Prepayment-Fee als Zinsanteil attribuiert wird. `kind: "early_payoff"` hält die
  // Settlement-Idempotenz (previewLoanSettlement/season-completion-service) davon ab, diesen Eintrag
  // als "Saison bereits abgerechnet" zu werten.
  const earlyPayoffLog: LoanApplyLogRecord = {
    seasonId: gameState.season.id,
    loanId: loan.loanId,
    installmentCharged: roundCash(payoff),
    interestPortion: roundCash(feePortion),
    principalPortion: roundCash(principalPortion),
    createdAt: new Date().toISOString(),
    kind: "early_payoff",
  };

  const zurueck = loan.lenderType === "team" && istAuslandKlubId(loan.lenderTeamId) ? mitAuslandKasse(gameState, new Map([[loan.lenderTeamId!, payoff]])) : gameState;
  const nextGameState: GameState = {
    ...zurueck,
    teams: gameState.teams.map((team) => {
      if (team.teamId === loan.borrowerTeamId) {
        return { ...team, cash: roundCash(team.cash - payoff) };
      }
      if (loan.lenderType === "team" && loan.lenderTeamId && team.teamId === loan.lenderTeamId) {
        return { ...team, cash: roundCash(team.cash + payoff) };
      }
      return team;
    }),
    seasonState: {
      ...gameState.seasonState,
      loans: (gameState.seasonState.loans ?? []).map((entry) =>
        entry.loanId === loanId
          ? teil < 1
            ? {
                // Anteilig: Rest, Jahresrate und Spieltagsrate sinken gleich, Laufzeit und Status bleiben.
                ...entry,
                ...(entry.kreditGeld ? { kreditGeld: kreditGeldNachRueckzahlung(gameState, entry, principalPortion) } : {}),
                principalOutstanding: roundCash(entry.principalOutstanding - principalPortion),
                installmentPerSeason: roundCash(entry.installmentPerSeason * (1 - teil)),
                ...(entry.rateJeSpieltag != null ? { rateJeSpieltag: entry.rateJeSpieltag * (1 - teil) } : {}),
              }
            : {
              ...entry,
              ...(entry.kreditGeld ? { kreditGeld: kreditGeldNachRueckzahlung(gameState, entry, principalPortion) } : {}),
              status: "paid" as const,
              bezahltSaisonId: gameState.season.id,
              abgeloestNachRaten: istRatenKredit(entry)
                ? Math.max(0, entry.termSeasons * (entry.ratenJeSaison ?? 0) - (entry.ratenOffen ?? 0))
                : Math.max(0, entry.termSeasons - entry.seasonsRemaining),
              principalOutstanding: 0,
              seasonsRemaining: 0,
              ...(istRatenKredit(entry) ? { ratenOffen: 0 } : {}),
            }
          : entry,
      ),
      loanApplyLogs: [...(gameState.seasonState.loanApplyLogs ?? []), earlyPayoffLog],
    },
  };

  return { ok: true, reason: null, payoff, gameState: nextGameState };
}
