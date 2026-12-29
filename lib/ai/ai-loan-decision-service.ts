import { abstiegsLage } from "@/lib/contracts/abstiegs-wagnis";
import type { GameState, LoanRecord } from "@/lib/data/olyDataTypes";

import { leitzinsFuer, zinsNeigung } from "@/lib/finance/zinsen-stand";
import { saisonKreditAktivFuer } from "@/lib/resolve/saison-kredit";
import { uebergangsFensterZielSaison, uebergangsKreditVon } from "@/lib/finance/saison-kredit-fenster";
import { estimateUpgradeBuyFloorMw, isCashHoardingTeam, isStrategicHoardTeam } from "@/lib/ai/ai-budget-deploy-service";
import {
  resolveTeamLiquidityBufferTarget,
  resolveTeamSpendableCashForPlanning,
} from "@/lib/ai/planner-cash-buffer-policy";
import { deriveRosterTargets } from "@/lib/foundation/roster-limits";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { getTeamStrategyProfile } from "@/lib/foundation/team-strategy-profiles";
import { computeEarlyPayoff, computeLoanTerms, estimateTeamAnnualRevenue, getTeamAnnualLoanInstallment, kreditKonditionen, originateLoan } from "@/lib/finance/loan-service";
import { pruefeKreditAufnahme } from "@/lib/finance/kredit-pruefung";
import { klubGeldplanAktivFuer } from "@/lib/resolve/klub-geldplan";
import { isSeasonOne } from "@/lib/season/transfer-season-policy";
import { getTeamSalarySum } from "@/lib/ai/ai-cash-salary-target-service";
import { wirtschaftsRegel } from "@/lib/resolve/wirtschafts-regeln";
import { calculateFacilityUpkeep, getTeamFacilityState } from "@/lib/facilities/facility-effects";

/**
 * Phase 2 KI-Anbindung, siehe docs/design/kredit-system.md ("KI-Anbindung"). Bedarfsgetrieben und
 * persönlichkeitsgegated, nicht zins-arbitrage-getrieben: eine KI nimmt nur einen Kredit auf, wenn
 * sie echten Kaderbedarf hat und ihn sich sonst nicht leisten kann.
 */

/** Default-Laufzeit (Kapazitäts-Vorschau + neutraler Startwert); der reale Term ergibt sich tragbarkeits-basiert. */
const DEFAULT_TERM_SEASONS = 4;
/**
 * Kandidaten-Laufzeiten, AUFSTEIGEND — die kürzeste tragbare gewinnt (kleiner Bedarf → kurze Laufzeit,
 * nicht ewig gestreckt). Lange Laufzeiten sind ERLAUBT (bis 10), aber nur wenn der Betrag es nötig macht
 * ("wenn begründet"), nicht als Standard. Kein harter Term-Block.
 */
const TERM_CANDIDATES = [2, 3, 4, 5, 6, 8, 10];
const MIN_WILLINGNESS = 0.3;
const MAX_WILLINGNESS = 1.0;
/** Bereitschaft sinkt um diesen Faktor je cashPriority-Punkt über dem neutralen Wert (5). */
const WILLINGNESS_CASH_PRIORITY_STEP = 0.1;
/** Zusätzlicher Dämpfungsfaktor für explizit als Cash-Hoarder markierte Teams. */
const HOARDER_WILLINGNESS_MULTIPLIER = 0.6;
/** Bereitschaft sinkt zusätzlich mit vorhandener Verschuldung (Teams werden bewusst vorsichtiger). */
const LEVERAGE_WILLINGNESS_STEP = 0.7;
/** Nur bei spürbarer Finanzierungslücke leihen — kleine Routine-Top-ups lösen keinen Kredit aus. */
const MIN_MEANINGFUL_SHORTFALL = 8;
/**
 * Kredit-Bedarf zielt NICHT auf das volle Opt, sondern nur auf eine wettbewerbsfähige Zwischenstufe
 * (Min + dieser Anteil des Wegs zu Opt). Den Rest bis Opt füllt ein Team aus eigenem Cash. So wird
 * nicht die ganze Liga jede Preseason auf Opt fremdfinanziert.
 */
const COMPETITIVE_FLOOR_OPT_FRACTION = 0.5;
/**
 * Der Kredit-Bedarf wird zu einem MODERATEN Fill-Preis pro Slot bewertet, nicht zum vollen Upgrade-
 * Qualitätspreis (estimateUpgradeBuyFloorMw liegt bei ~22–52/Slot). Ein Kredit ist ein Liquiditäts-
 * Backstop, um bei knapper Kasse überhaupt einen spielfähigen Kader zu stellen — NICHT um einen ganzen
 * Kader aus teuren Upgrades fremdzufinanzieren. Ohne diese Dämpfung „braucht" selbst ein Team mit 120+
 * Cash einen Kredit, weil Lücke × Upgrade-Preis jeden Cash-Bestand übersteigt (Combined-Run-Befund:
 * H-R/R-L/T-C leihen mit 110–138 Cash). ENV-tunebar zum schnellen Kalibrieren.
 */
const LOAN_NEED_FILL_FRACTION = Number(process.env.OLY_LOAN_NEED_FILL_FRACTION ?? 0.3) || 0.3;
/**
 * Fraction zum SIZING des Kredits (getrennt von der Qualifikation). Höher als LOAN_NEED_FILL_FRACTION,
 * damit ein qualifiziertes Team genug für einen „guten" Spieler bekommt statt nur Trash — die
 * resultierenden Kredite sind so nicht alle uniform winzig+2-jährig, sondern je nach Lücke/Kapazität
 * größer und mit variablen Laufzeiten (User: „nicht alle klein/2 Jahre, gerne auch größere, breiter").
 */
const LOAN_AMOUNT_FILL_FRACTION = Number(process.env.OLY_LOAN_AMOUNT_FILL_FRACTION ?? 0.7) || 0.7;
/**
 * Tragfähigkeits-Budget = was vom Sponsor-FC nach den Fixkosten für Kreditdienst übrig bleibt.
 * Gehalt UND Gebäude-Unterhalt zählen voll.
 *
 * HIER STAND 0,6, mit der Begründung „Teams haben auch Transfer-/sonstige Einnahmen". Chris hat das
 * verworfen: „100% der gehälter sind fixkosten logischerweise! da ist das problem". Er hat recht —
 * das Gehalt wird jede Saison in voller Höhe abgebucht, ob nebenbei ein Transfer gelingt oder
 * nicht. Ein Anteil von 0,6 rechnete 40 % der sichersten Ausgabe des Spiels einfach nicht mit und
 * gab dadurch Kreditrahmen frei, den es nie gab.
 *
 * ÜBER DIE LIVE-ABBILDER GEMESSEN (129 Teamzeilen mit Sponsoreinkommen): der Rahmen sinkt deutlich
 * — `hwz8fk` A-A von 26,7 auf 8,3, C-S von 38,0 auf 12,1. Bei 107 der 129 Zeilen liegt die ehrliche
 * Rechnung damit unter dem Boden (`MIN_DEBT_SERVICE_FLOOR`), vorher bei 40. Der Boden trägt also ab
 * jetzt die Mehrheit der Fälle — die Antwort darauf ist die Rampe unten.
 */
const SALARY_SERVICE_WEIGHT = 1;
/**
 * DER BODEN IST EINE RAMPE — Chris' Entscheidung vom 21.08.2026 („1b").
 *
 * WARUM ER SICH BEWEGEN MUSSTE: seit das Gehalt voll gegengerechnet wird (#597), lag die ehrliche
 * Rechnung bei 107 von 129 gemessenen Teamzeilen unter dem Boden — er war von der Ausnahme zur
 * Regel geworden, und bei 79 Zeilen gab er Rahmen frei, obwohl die Rechnung NEGATIV war. Ein Boden,
 * der fuer fast jeden gilt, ist kein Boden, sondern ein Freibetrag.
 *
 * WARUM RAMPE UND NICHT SCHWELLE: die naheliegende Fassung waere „Boden nur noch unter dem
 * Spielerminimum". Sie hat einen Einbahnstrassen-Fall — ein Team mit genau dem Minimum und
 * negativer Rechnung darf dann nie wieder kaufen UND bekommt kein Geld, es kaeme aus der Lage nicht
 * mehr heraus. Die Rampe vermeidet die Kante: wer Spieler braucht, bekommt Rahmen; wer keine
 * braucht, nicht.
 *
 * DIE DREI STUFEN, an den Live-Abbildern nachgezaehlt (129 Zeilen):
 *
 *   Kader UNTER dem Minimum      1 Zeile     voller Boden 15 %   (Notlage, Team ist nicht spielfaehig)
 *   zwischen Minimum und OPT   108 Zeilen    halber Boden 7,5 %  (darf aufstocken, aber knapper)
 *   auf oder ueber OPT          20 Zeilen    KEIN Boden          (Kader voll, kein Kaufbedarf)
 *
 * WIRKUNG: der Boden greift bei 87 statt 107 Zeilen. 13 Teams bekommen gar keinen Rahmen mehr —
 * die stehen auf oder ueber ihrer Zielgroesse und haben eine negative Rechnung, brauchen also
 * nicht zu kaufen.
 *
 * EHRLICH DAZU: seit das Blatt die Zielgroesse angehoben hat (#601), sitzt die grosse Mehrheit in
 * der MITTLEREN Stufe. In der Praxis heisst diese Rampe deshalb vor allem „halber Boden fuer fast
 * alle" — die volle Stufe ist mit einer Zeile fast leer. Das ist die gewollte Richtung (enger),
 * aber es sollte niemand glauben, die drei Stufen seien gleich stark besetzt.
 */
const DEBT_SERVICE_FLOOR_UNTER_MINIMUM = 0.15;
const DEBT_SERVICE_FLOOR_BIS_OPT = 0.075;
const DEBT_SERVICE_FLOOR_AB_OPT = 0;

/**
 * Welcher Anteil des Sponsor-FC dem Team als Boden zusteht — abhaengig davon, ob es ueberhaupt
 * Spieler braucht. Siehe die Begruendung an den drei Konstanten.
 */
function resolveDebtServiceFloorShare(gameState: GameState, teamId: string): number {
  const team = gameState.teams.find((entry) => entry.teamId === teamId) ?? null;
  const identity = gameState.teamIdentities.find((entry) => entry.teamId === teamId) ?? null;
  const ziele = deriveRosterTargets(team ?? undefined, identity ?? undefined);
  const kadergroesse = (gameState.rosters ?? []).filter((entry) => entry.teamId === teamId).length;
  if (kadergroesse < ziele.playerMin) {
    return DEBT_SERVICE_FLOOR_UNTER_MINIMUM;
  }
  if (kadergroesse < ziele.playerOpt) {
    return DEBT_SERVICE_FLOOR_BIS_OPT;
  }
  return DEBT_SERVICE_FLOOR_AB_OPT;
}

/** Ist nach den bestehenden Raten weniger als das übrig, gibt es keinen Spielraum für einen weiteren Kredit. */
const MIN_DEBT_SERVICE_ROOM = 1;
/**
 * Vorsichts-Anteil: die Rate soll nur diesen Bruchteil des freien Kreditdienst-Budgets belegen. Das
 * verhindert, dass ein GROSSER Kredit in eine kurze Laufzeit gequetscht wird (21 in 2 Jahren = ~11/Season
 * Rate), obwohl man noch nicht weiß, ob das Cash reinkommt — so wandert ein großer Betrag automatisch auf
 * eine längere Laufzeit mit kleinerer Rate, ein kleiner Betrag bleibt kurz.
 */
const TERM_PRUDENCE_FRACTION = Number(process.env.OLY_LOAN_TERM_PRUDENCE ?? 0.5) || 0.5;

/**
 * Summe der offenen Restschuld (principalOutstanding) über alle NOCH GESCHULDETEN Kredite eines Teams —
 * aktive UND geplatzte (defaulted). Ein geplatzter Kredit ist keine getilgte Schuld: die Restschuld
 * bleibt (und wächst über Strafzins), also muss sie in die Leverage-Vorsicht einfließen, sonst liest ein
 * chronisch überschuldetes Team (nur defaulted-Kredite, 0 aktive) sich als schuldenfrei und leiht munter
 * weiter — genau der Auslöser der beobachteten Abwärtsspirale (chronische Kreditnehmer).
 */
function sumOwedOutstanding(gameState: GameState, teamId: string): number {
  return (gameState.seasonState.loans ?? [])
    .filter(
      (loan) =>
        loan.borrowerTeamId === teamId && (loan.status === "active" || loan.status === "defaulted"),
    )
    .reduce((sum, loan) => sum + (loan.principalOutstanding ?? 0), 0);
}

/** Ob das Team aktuell mindestens einen geplatzten (defaulted) Kredit mit sich schleppt. */
function hasDefaultedLoan(gameState: GameState, teamId: string): boolean {
  return (gameState.seasonState.loans ?? []).some(
    (loan) => loan.borrowerTeamId === teamId && loan.status === "defaulted",
  );
}

/** Wettbewerbsfähige Roster-Zwischenstufe zwischen Min und Opt (Kredit-Zielgröße, nicht das volle Opt). */
function resolveCompetitiveFloor(playerMin: number, playerOpt: number): number {
  return playerMin + Math.ceil(Math.max(0, playerOpt - playerMin) * COMPETITIVE_FLOOR_OPT_FRACTION);
}

/**
 * Jährliches Budget für Kreditraten: Sponsor-FC minus Fixkosten (anteiliges Gehalt + voller Gebäude-
 * Unterhalt), mit einem Floor, damit auch bei hohen Fixkosten ein kleiner Rahmen bleibt. Gegen dieses
 * Budget (nach Abzug der bereits laufenden Raten) wird die Tragfähigkeit geprüft — nicht mehr die Rate
 * blind gegen den vollen Sponsor-FC.
 */
function disposableDebtServiceBudget(gameState: GameState, teamId: string): number {
  const sponsorIncome = estimateTeamAnnualRevenue(gameState, teamId);
  if (sponsorIncome <= 0) return 0;
  const salary = getTeamSalarySum(gameState, teamId);
  const buildingUpkeep = calculateFacilityUpkeep(getTeamFacilityState(gameState, teamId));
  const afterFixedCosts = sponsorIncome - salary * SALARY_SERVICE_WEIGHT - buildingUpkeep;
  return Math.max(sponsorIncome * resolveDebtServiceFloorShare(gameState, teamId), afterFixedCosts);
}

function round(value: number, digits = 2) {
  return Number(value.toFixed(digits));
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export type AiLoanDecision = {
  shouldBorrow: boolean;
  loanAmount: number;
  termSeasons: number;
  reason: string;
};

function noLoan(reason: string): AiLoanDecision {
  return { shouldBorrow: false, loanAmount: 0, termSeasons: 0, reason };
}

/**
 * Roster-Bedarf in € (Lücke bis playerOpt * Preisfloor pro Upgrade-Kauf), siehe
 * docs/design/kredit-system.md ("KI-Anbindung" Schritt 1). Geteilt zwischen `resolveAiLoanDecision`
 * (Bedarf für Kreditaufnahme) und `resolveAiEarlyPayoffDecision` (erwarteter Bedarf der nächsten
 * Saison, gegen den ein Überschuss geprüft wird).
 */
function estimateRosterNeedEur(
  gameState: GameState,
  teamId: string,
  fillFraction: number = LOAN_NEED_FILL_FRACTION,
): number {
  const team = gameState.teams.find((entry) => entry.teamId === teamId) ?? null;
  if (!team) return 0;
  const identity = gameState.teamIdentities.find((entry) => entry.teamId === teamId) ?? null;
  const rosterCount = gameState.rosters.filter((entry) => entry.teamId === teamId).length;
  const { playerMin, playerOpt } = deriveRosterTargets(team, identity);
  // Bedarf nur bis zur wettbewerbsfähigen Zwischenstufe (nicht das volle Opt) — den Rest füllt das Team
  // aus eigenem Cash, damit Kredite die Ausnahme bleiben und nicht die ganze Liga auf Opt fremdfinanziert.
  const competitiveFloor = resolveCompetitiveFloor(playerMin, playerOpt);
  const rosterGap = Math.max(0, competitiveFloor - rosterCount);
  if (rosterGap <= 0) return 0;
  // fillFraction steuert die Bewertung: die STRENGE (kleine) Fraction fürs QUALIFIKATIONS-Gate (wer
  // überhaupt leiht — nur wirklich cash-knappe Teams), eine GRÖSSERE fürs SIZING (damit ein
  // qualifiziertes Team genug für einen „guten" Spieler bekommt, nicht nur Trash → größere/variablere
  // Kredite mit variablen Laufzeiten).
  return round(rosterGap * estimateUpgradeBuyFloorMw(gameState, teamId) * fillFraction, 1);
}

/** Skaliert die Kreditbereitschaft nach Persönlichkeit runter (Hoarder/Cash-Creator borgen konservativ). */
function resolveWillingness(gameState: GameState, teamId: string, seasonId: string): number {
  const profile = getTeamStrategyProfile(gameState, teamId);
  const cashPriority = profile?.bias.cashPriority ?? 5;
  let willingness = clamp(1 - (cashPriority - 5) * WILLINGNESS_CASH_PRIORITY_STEP, MIN_WILLINGNESS, MAX_WILLINGNESS);
  if (isCashHoardingTeam(gameState, teamId, seasonId)) {
    willingness = clamp(willingness * HOARDER_WILLINGNESS_MULTIPLIER, MIN_WILLINGNESS, MAX_WILLINGNESS);
  }
  // Leverage-Vorsicht: je höher die vorhandene Schuldenlast relativ zu den Einnahmen, desto weniger
  // bereit ist das Team, weiter zu leihen (bewusste Zurückhaltung statt immer weiter aufzuhebeln).
  const revenue = estimateTeamAnnualRevenue(gameState, teamId);
  if (revenue > 0) {
    const leverage = sumOwedOutstanding(gameState, teamId) / revenue;
    willingness = clamp(willingness * (1 - leverage * LEVERAGE_WILLINGNESS_STEP), MIN_WILLINGNESS, MAX_WILLINGNESS);
  }
  return willingness;
}

/**
 * Wählt die KÜRZESTE Laufzeit, deren Rate in das noch freie Kreditdienst-Budget passt (Budget minus
 * bereits laufende Raten) — kleiner Bedarf ⇒ kurze Laufzeit, nicht ewig gestreckt. Passt die Rate erst
 * bei einer langen Laufzeit, wird diese genommen (lange Kredite sind erlaubt, "wenn begründet"): der
 * Fallback ist die LÄNGSTE Laufzeit (kleinste Rate), kein harter Block. `null` nur, wenn nach den
 * bestehenden Raten gar kein Spielraum mehr da ist (echte Überschuldung, kein weiterer Kredit).
 */
function resolveServiceableTermSeasons(input: {
  gameState: GameState;
  teamId: string;
  principal: number;
  finances: number;
}): number | null {
  const budget = disposableDebtServiceBudget(input.gameState, input.teamId);
  const existingInstallment = getTeamAnnualLoanInstallment(input.gameState, input.teamId);
  const room = budget - existingInstallment;
  // Kein Einkommensdatum (budget 0, z. B. brandneues Team ohne Payout-Log): kurze Default-Laufzeit zulassen.
  if (budget <= 0) return DEFAULT_TERM_SEASONS;
  // Bestehende Raten fressen bereits das ganze Budget → keine weitere Rate tragbar.
  if (room <= MIN_DEBT_SERVICE_ROOM) return null;

  // Die kürzeste Laufzeit, deren Rate NUR den Vorsichts-Anteil des Rahmens belegt — so wandert ein großer
  // Betrag auf eine längere (günstigere) Laufzeit, ein kleiner bleibt kurz (variable, prudente Laufzeiten).
  const comfortRoom = room * TERM_PRUDENCE_FRACTION;
  const leitzins = leitzinsFuer(input.gameState);
  for (const termSeasons of TERM_CANDIDATES) {
    const terms = computeLoanTerms({ principal: input.principal, termSeasons, finances: input.finances, leitzins, halbiert: klubGeldplanAktivFuer(input.gameState) });
    if (terms.installmentPerSeason <= comfortRoom) return termSeasons;
  }
  // Passt nicht in den Vorsichts-Anteil, aber noch in den vollen Rahmen → nimm die längste Laufzeit,
  // deren Rate wenigstens den vollen Rahmen nicht sprengt (kleinste mögliche Rate).
  for (let i = TERM_CANDIDATES.length - 1; i >= 0; i -= 1) {
    const terms = computeLoanTerms({ principal: input.principal, termSeasons: TERM_CANDIDATES[i]!, finances: input.finances, leitzins, halbiert: klubGeldplanAktivFuer(input.gameState) });
    if (terms.installmentPerSeason <= room) return TERM_CANDIDATES[i]!;
  }
  // Selbst die längste Laufzeit sprengt den Rahmen: KEINE Ausnahme mehr (22.11.). Die KI geht durch dieselbe Sperre wie der Mensch.
  return null;
}

/**
 * Die gemeinsame Sperre (`pruefeKreditAufnahme`, 20 % der Planeinnahmen, Sparauflage) mit der ECHTEN Rate des Bankkredits aus
 * `kreditKonditionen` (Raten je Spieltag in einer Raten-Saison, sonst Jahresrate). Reicht die Rate in der gewaehlten Laufzeit nicht, wird
 * eine laengere Kandidaten-Laufzeit probiert; passt keine, kommt der Sperrgrund zurueck. Nur der Notkredit der Bank ist ausgenommen.
 */
function pruefeKiKredit(input: {
  gameState: GameState;
  teamId: string;
  principal: number;
  termSeasons: number;
  finances: number;
}): { termSeasons: number } | { grund: string } {
  let letzter: string | null = null;
  for (const kandidat of TERM_CANDIDATES.filter((t) => t >= input.termSeasons)) {
    const bank = computeLoanTerms({ principal: input.principal, termSeasons: kandidat, finances: input.finances, leitzins: leitzinsFuer(input.gameState), halbiert: klubGeldplanAktivFuer(input.gameState) });
    const k = kreditKonditionen(input.gameState, input.principal, bank.interestRatePerSeason, kandidat);
    const pruefung = pruefeKreditAufnahme(input.gameState, input.teamId, k.installmentPerSeason);
    if (pruefung.ok) return { termSeasons: kandidat };
    if (pruefung.reason === "vorstand_sparauflage") return { grund: "vorstand_sparauflage" };
    letzter = pruefung.reason;
  }
  return { grund: letzter === "schuldendienst_obergrenze" ? "debt_service_ceiling" : (letzter ?? "debt_service_ceiling") };
}

/**
 * RISIKO-KREDIT (Chris 25.11., Stempel `wirtschaftsRegeln.verkaufSchwellen`): „ja das team soll kaufen, aber wenn sie das geld noch
 * haben benötigen sie den kredit nicht, wenn kein geld da ist aber es die lage vom team verbessert hängt das auch bisschen von der
 * risikobereitschaft des teams ab ob sie ihre lage verbessern wollen mit dem kredit“.
 *
 * Der bedarfsgetriebene Kredit oben leiht nur bis zur Zwischenstufe Min + halber Weg zu Opt. Darueber hinaus — bis zum Opt plus
 * einem Platz Tiefe — leiht ein Team nur, wenn (1) das Geld fehlt (Bedarf zum Fuellpreis ueber dem ausgebbaren Geld, mindestens
 * `MIN_MEANINGFUL_SHORTFALL`), (2) seine Risikobereitschaft die Schwelle `RISIKO_KREDIT_SCHWELLE` erreicht, und (3) der Betrag in
 * Kapazitaet, Tragfaehigkeit und Vorstands-Sperre passt (dieselben Pruefungen wie oben). Der Betrag waechst mit der Bereitschaft.
 * Ob der Kauf das Team wirklich verbessert, prueft die Fenster-Sitzung danach mit dem Kaufplaner (`deckleKreditAufKaufplan`: kein
 * Kredit ohne Kaufplan, gedeckelt auf die geplanten Ausgaben). Vorsichtige Teams leihen so kaum, mutige oefter.
 */
export const RISIKO_KREDIT_SCHWELLE = 0.55;

/**
 * Risikobereitschaft eines Teams 0..1 aus vorhandenen Kennzahlen: GM-/Strategie-Bias (riskTolerance hebt, cashPriority senkt,
 * starPriority hebt leicht) und Finanzwert der Team-Matrix (ein reiches Team traegt ein Risiko leichter). Neutral (alles 5) = 0,5.
 */
export function kreditRisikoBereitschaft(gameState: GameState, teamId: string): number {
  const bias = getTeamStrategyProfile(gameState, teamId)?.bias;
  const identity = gameState.teamIdentities.find((entry) => entry.teamId === teamId) ?? null;
  const finanzwert = Number.isFinite(identity?.finances) ? Number(identity?.finances) : 5;
  const finanz10 = finanzwert > 10 ? finanzwert / 10 : finanzwert;
  return clamp(
    0.5 +
      0.07 * ((bias?.riskTolerance ?? 5) - 5) -
      0.06 * ((bias?.cashPriority ?? 5) - 5) +
      0.03 * ((bias?.starPriority ?? 5) - 5) +
      0.02 * (finanz10 - 5),
    0,
    1,
  );
}

/**
 * Kreditrahmen fuer einen QUALITAETSTAUSCH (PM 25.11. nach Chris' Vorgabe): ein Team auf seinem Ziel, das einen klar besseren Spieler nur
 * mit Kredit bekaeme. Dieselben Bedingungen wie der Risiko-Kredit (Stempel, Risikobereitschaft, kein Hort-Team, kein geplatzter Kredit,
 * Kapazitaet, Tragfaehigkeit, Vorstands-Sperre). Liefert Betrag (Wunsch x Bereitschaft, gedeckelt), Laufzeit und die Zinskosten ueber die
 * Laufzeit — der Verkaufsplaner rechnet damit den Tausch gegen Halten (`planOrganicSellsForTeam`, Grund `tausch_kredit`). Aufgenommen wird
 * der Kredit spaeter in der Fenster-Sitzung ueber den Risiko-Kredit (`risk_driven_borrow`), gedeckelt auf den geplanten Kauf.
 */
export function risikoKreditRahmen(
  gameState: GameState,
  teamId: string,
  wunsch: number,
): { betrag: number; laufzeit: number; kosten: number; risiko: number } | null {
  if (wirtschaftsRegel(gameState, "verkaufSchwellen") !== "neu") return null;
  if (isSeasonOne(gameState.season.id)) return null;
  if (abstiegsLage(gameState, teamId) === "spart") return null;
  const team = gameState.teams.find((entry) => entry.teamId === teamId) ?? null;
  if (!team || !(wunsch > 0)) return null;
  if (isStrategicHoardTeam(gameState, teamId) || hasDefaultedLoan(gameState, teamId)) return null;
  const risiko = kreditRisikoBereitschaft(gameState, teamId);
  if (risiko < RISIKO_KREDIT_SCHWELLE) return null;
  const probe = originateLoan(gameState, { borrowerTeamId: teamId, principal: wunsch, termSeasons: DEFAULT_TERM_SEASONS }, { execute: false });
  if (probe.capacity <= 0) return null;
  const betrag = round(Math.min(wunsch, probe.capacity) * Math.min(1, risiko * resolveWillingness(gameState, teamId, gameState.season.id) * zinsNeigung(gameState)), 1);
  if (betrag < MIN_MEANINGFUL_SHORTFALL) return null;
  const finances = gameState.teamIdentities.find((entry) => entry.teamId === teamId)?.finances ?? 5;
  const laufzeit = resolveServiceableTermSeasons({ gameState, teamId, principal: betrag, finances });
  if (laufzeit == null) return null;
  const erlaubt = pruefeKiKredit({ gameState, teamId, principal: betrag, termSeasons: laufzeit, finances });
  if ("grund" in erlaubt) return null;
  const konditionen = computeLoanTerms({ principal: betrag, termSeasons: erlaubt.termSeasons, finances, leitzins: leitzinsFuer(gameState), halbiert: klubGeldplanAktivFuer(gameState) });
  const kosten = round(Math.max(0, konditionen.installmentPerSeason * erlaubt.termSeasons - betrag), 2);
  return { betrag, laufzeit: erlaubt.termSeasons, kosten, risiko };
}

function risikoKreditOder(gameState: GameState, teamId: string, sonst: AiLoanDecision): AiLoanDecision {
  if (wirtschaftsRegel(gameState, "verkaufSchwellen") !== "neu") return sonst;
  const team = gameState.teams.find((entry) => entry.teamId === teamId) ?? null;
  if (!team) return sonst;
  if (isStrategicHoardTeam(gameState, teamId) || hasDefaultedLoan(gameState, teamId)) return sonst;
  const risiko = kreditRisikoBereitschaft(gameState, teamId);
  if (risiko < RISIKO_KREDIT_SCHWELLE) return sonst;
  const identity = gameState.teamIdentities.find((entry) => entry.teamId === teamId) ?? null;
  const { playerOpt } = deriveRosterTargets(team, identity);
  const kader = gameState.rosters.filter((entry) => entry.teamId === teamId).length;
  const luecke = Math.max(0, playerOpt + 1 - kader);
  if (luecke <= 0) return sonst;
  const bedarf = luecke * estimateUpgradeBuyFloorMw(gameState, teamId) * LOAN_AMOUNT_FILL_FRACTION;
  const ausgebbar = resolveTeamSpendableCashForPlanning(gameState, teamId, team.cash ?? 0);
  const fehlt = round(bedarf - ausgebbar, 1);
  // Wer das Geld hat, kauft ohne Kredit.
  if (fehlt < MIN_MEANINGFUL_SHORTFALL) return sonst;
  const probe = originateLoan(gameState, { borrowerTeamId: teamId, principal: fehlt, termSeasons: DEFAULT_TERM_SEASONS }, { execute: false });
  if (probe.capacity <= 0) return sonst;
  const betrag = round(Math.min(fehlt, probe.capacity) * Math.min(1, risiko * resolveWillingness(gameState, teamId, gameState.season.id) * zinsNeigung(gameState)), 1);
  if (betrag < MIN_MEANINGFUL_SHORTFALL) return sonst;
  const finances = identity?.finances ?? 5;
  const laufzeit = resolveServiceableTermSeasons({ gameState, teamId, principal: betrag, finances });
  if (laufzeit == null) return sonst;
  const erlaubt = pruefeKiKredit({ gameState, teamId, principal: betrag, termSeasons: laufzeit, finances });
  if ("grund" in erlaubt) return sonst;
  return { shouldBorrow: true, loanAmount: betrag, termSeasons: erlaubt.termSeasons, reason: "risk_driven_borrow" };
}

/**
 * Entscheidet, ob ein KI-Team im Preseason (unmittelbar vor der Kaufphase) einen Bankkredit
 * aufnimmt. Rein bedarfsgetrieben: kein Kaderbedarf → kein Kredit; genug Cash für den Bedarf →
 * kein Kredit; keine Kreditkapazität → kein Kredit. Deterministisch, kein Zufall.
 */
export function resolveAiLoanDecision(gameState: GameState, teamId: string): AiLoanDecision {
  // SAISON_KREDIT (22.12., Chris: „max 1 während der saison und einer zum übergangsfenster“): während der Saison gibt es nur den Saison-Kredit
  // (`sichereKiZahlungsfaehigkeit`), im Übergangsfenster zusätzlich EINEN Kredit für Käufe bzw. die Fehlkalkulation vom Saisonende.
  // Nur KI-Klubs: die Kreditwege eines menschlichen Teams (auch delegiert) bleiben wie vorher.
  if (saisonKreditAktivFuer(gameState) && getTeamControlSettings(gameState, teamId)?.controlMode === "ai") {
    const zielSaison = uebergangsFensterZielSaison(gameState);
    if (zielSaison == null) return noLoan("saison_kredit_ist_der_einzige");
    if (uebergangsKreditVon(gameState, teamId, zielSaison)) return noLoan("uebergangskredit_genutzt");
  }
  return entscheideKiKredit(gameState, teamId);
}

function entscheideKiKredit(gameState: GameState, teamId: string): AiLoanDecision {
  const team = gameState.teams.find((entry) => entry.teamId === teamId) ?? null;
  if (!team) return noLoan("team_not_found");

  const seasonId = gameState.season.id;

  // Season 1 = keine Kredite (harte Regel), siehe docs/design/kredit-system.md.
  if (isSeasonOne(seasonId)) return noLoan("season_one_no_loans");

  const identity = gameState.teamIdentities.find((entry) => entry.teamId === teamId) ?? null;

  /**
   * LIQUIDITAETS-KREDIT — der Fall, den Chris gemeldet hat: „Gerade auch bei teams wie D-P die mit
   * negativem Cash rein gehen. Nach den Käufen darf man kein negatives Cash haben. Also müssten die
   * einen Kredit aufnehmen oder nicht?"
   *
   * Seit die Verkaeufe am Saisonende stattfinden (#445) und das Kauffenster reines Kaufen ist, hat
   * ein Team, das mit Minus in die neue Saison geht, dort KEINEN Weg mehr heraus: verkaufen darf es
   * im Fenster nicht, und die bedarfsgetriebene Pruefung weiter unten laesst es abblitzen, sobald
   * der Kader gross genug ist (`no_need`) — obwohl gerade das Geld fehlt. Das Minus bliebe die
   * ganze Saison stehen, und mit ihm die Sperre gegen jeden Kauf (der Kauf-Puffer verlangt ein
   * Konto ueber dem Liquiditaetspuffer).
   *
   * Deshalb qualifiziert negatives Cash fuer sich genommen. Der Betrag ist die kleinste Summe, die
   * das Konto ueber den Liquiditaetspuffer hebt — kein Aufschlag fuer Kaeufe, das macht der
   * bedarfsgetriebene Zweig. Er wird bewusst NICHT mit der Bereitschaft skaliert: ein halber Kredit
   * liesse das Team im Minus stehen, also im selben Zustand, nur mit Zinsen. Auch die
   * Hort-Persoenlichkeit zaehlt hier nicht — ein Team im Minus muss das aufloesen, unabhaengig
   * davon, wie gern es sonst Geld hortet.
   *
   * Kapazitaet und Tragfaehigkeit gelten weiter: sagt die Bank nein, bleibt es ein Nein mit Grund.
   */
  const cash = team.cash ?? 0;
  if (cash < 0) {
    const puffer = resolveTeamLiquidityBufferTarget(gameState, teamId);
    const bedarf = round(Math.abs(cash) + puffer, 1);
    const kapazitaetsProbe = originateLoan(
      gameState,
      { borrowerTeamId: teamId, principal: bedarf, termSeasons: DEFAULT_TERM_SEASONS },
      { execute: false },
    );
    if (kapazitaetsProbe.capacity <= 0) return noLoan("liquidity_no_capacity");
    const betrag = round(Math.min(bedarf, kapazitaetsProbe.capacity), 1);
    if (betrag <= 0) return noLoan("liquidity_no_capacity");
    const laufzeit = resolveServiceableTermSeasons({
      gameState,
      teamId,
      principal: betrag,
      finances: identity?.finances ?? 5,
    });
    if (laufzeit == null) return noLoan("liquidity_debt_service_ceiling");
    // Auch der Liquiditaetskredit geht durch Obergrenze und Sparauflage; nur der Notkredit der Bank (Backstop) ist ausgenommen.
    const erlaubt = pruefeKiKredit({ gameState, teamId, principal: betrag, termSeasons: laufzeit, finances: identity?.finances ?? 5 });
    if ("grund" in erlaubt) return noLoan(erlaubt.grund === "debt_service_ceiling" ? "liquidity_debt_service_ceiling" : erlaubt.grund);
    return {
      shouldBorrow: true,
      loanAmount: betrag,
      termSeasons: erlaubt.termSeasons,
      reason: "liquidity_negative_cash",
    };
  }

  const rosterCount = gameState.rosters.filter((entry) => entry.teamId === teamId).length;
  const { playerMin, playerOpt } = deriveRosterTargets(team, identity);
  // Trigger nur unter der wettbewerbsfähigen Zwischenstufe (Min + halber Weg zu Opt), NICHT schon unter
  // Opt. Ein Team, das diese Stufe aus eigener Kraft erreicht, nimmt keinen Kredit auf — den Rest bis Opt
  // finanziert es aus eigenem Cash. So bleibt Kredit die Ausnahme statt Standard-Preseason-Top-up.
  const competitiveFloor = resolveCompetitiveFloor(playerMin, playerOpt);
  // ABSTIEGS-WAGNIS (Stempel `kiVertragsMass`): vorsichtige Absteiger leihen nichts fuer Zukaeufe, ausser der Kader ist unter dem Minimum.
  if (abstiegsLage(gameState, teamId) === "spart" && rosterCount >= playerMin) return noLoan("nach_abstieg_sparen");
  const rosterGap = Math.max(0, competitiveFloor - rosterCount);

  if (rosterGap <= 0) return risikoKreditOder(gameState, teamId, noLoan("no_need"));
  // Reine Hort-Teams (Cash-Creator-Identität) borgen aus Charakter nicht.
  if (isStrategicHoardTeam(gameState, teamId)) return noLoan("strategic_hoard");

  // Distress-Vorsicht: ein Team, das bereits einen Kredit hat platzen lassen (defaulted), bekommt keinen
  // NEUEN Kredit oben drauf, solange es nicht unter dem harten Roster-Minimum steht — erst stabilisieren
  // (Verkäufe/Tilgung) statt weiter in die Spirale leihen. Das ist kein harter Mechanik-Block: below-min
  // bleibt ausgenommen (Überlebenskredit, sonst bricht der Saison-Preflight teams_under_7), und ohne
  // geplatzten Kredit greift es gar nicht. Kappt gezielt die chronischen Wiederholungs-Kreditnehmer.
  const belowHardMin = rosterCount < playerMin;
  if (hasDefaultedLoan(gameState, teamId) && !belowHardMin) return noLoan("distress_defaulted_debt");

  // Kein harter Leverage-Block mehr (User: Kredite sollen möglich bleiben, "wenn begründet"): die
  // Vorsicht gegen eine Schuldenspirale läuft jetzt weich über (a) das Kreditdienst-Budget in
  // resolveServiceableTermSeasons, das die bereits laufenden Raten UND Gehalt/Gebäudekosten
  // gegenrechnet, und (b) die leverage-abhängig sinkende Bereitschaft in resolveWillingness.

  const needsEur = estimateRosterNeedEur(gameState, teamId);
  const spendableCash = resolveTeamSpendableCashForPlanning(gameState, teamId, team.cash ?? 0);
  const shortfall = round(needsEur - spendableCash, 1);
  if (shortfall <= 0) return risikoKreditOder(gameState, teamId, noLoan("cash_sufficient"));
  // Kredit ist kein Routine-Top-up: nur bei spürbarer Finanzierungslücke. AUSNAHME: ein Team unter dem
  // harten Roster-Minimum darf immer leihen, um überhaupt einen spielfähigen Kader stellen zu können
  // (sonst hält der Saison-Preflight "teams_under_7" den ganzen Lauf an) — dafür greift die Schwelle nicht.
  if (!belowHardMin && shortfall < MIN_MEANINGFUL_SHORTFALL) return risikoKreditOder(gameState, teamId, noLoan("shortfall_minor"));

  // SIZING (getrennt von der Qualifikation): der Betrag wird zum größeren Fill-Preis bemessen, damit ein
  // qualifiziertes Team genug für einen guten Spieler bekommt statt nur Trash — so sind die Kredite nicht
  // alle uniform winzig, sondern je nach Lücke/Kapazität unterschiedlich groß (und damit variabel lang).
  const amountNeed = estimateRosterNeedEur(gameState, teamId, LOAN_AMOUNT_FILL_FRACTION);
  const amountShortfall = round(Math.max(shortfall, amountNeed - spendableCash), 1);

  // Reuse loan-service's own capacity math (cash + market value, minus outstanding debt) instead
  // of duplicating it — a provisional preview call is enough to read back `capacity`.
  const capacityPreview = originateLoan(
    gameState,
    { borrowerTeamId: teamId, principal: amountShortfall, termSeasons: DEFAULT_TERM_SEASONS },
    { execute: false },
  );
  const capacity = capacityPreview.capacity;
  if (capacity <= 0) return noLoan("no_capacity");

  const willingness = resolveWillingness(gameState, teamId, seasonId);
  const cappedAmount = Math.min(amountShortfall, capacity);
  // Stempel `zinsen`: teures Geld nur so weit wie noetig; unter dem harten Kader-Minimum bremst der Zins nicht.
  const loanAmount = round(cappedAmount * Math.min(1, willingness * (belowHardMin ? 1 : zinsNeigung(gameState))), 1);
  if (loanAmount <= 0) return noLoan("no_capacity");

  const finances = identity?.finances ?? 5;
  const termSeasons = resolveServiceableTermSeasons({ gameState, teamId, principal: loanAmount, finances });
  // Keine kurze Laufzeit ist zusammen mit der bestehenden Last tragbar → Kredit ablehnen statt strecken.
  if (termSeasons == null) return noLoan("debt_service_ceiling");
  const erlaubt = pruefeKiKredit({ gameState, teamId, principal: loanAmount, termSeasons, finances });
  if ("grund" in erlaubt) return noLoan(erlaubt.grund);

  return { shouldBorrow: true, loanAmount, termSeasons: erlaubt.termSeasons, reason: "need_driven_borrow" };
}

export type AiEarlyPayoffDecision = {
  loanIdsToPayoff: string[];
  reason: string;
};

/** Maximaler Anteil des Überschusses, den ein ausgeprägter Spender als Transfer-Trockenpulver zurückhält. */
const MAX_SPENDER_HOLDBACK = 0.7;
/** Selbst ein extremer Spender setzt mindestens diesen Anteil des Überschusses für Ablösungen ein. */
const MIN_PAYOFF_DEPLOY_FRACTION = 0.3;

/**
 * Wie viel des Ablöse-Überschusses ein Team tatsächlich in vorzeitige Tilgung steckt — organisch nach
 * GM-Disposition, kein harter Schwellwert. Ein finanziell disziplinierter/vorsichtiger GM (hohe
 * cashPriority, niedrige riskTolerance/starPriority) setzt den GANZEN Überschuss ein und tilgt teure
 * Kredite aggressiv; ein Spender (niedrige cashPriority, hohe Risiko-/Star-Gier) behält einen Teil als
 * Trockenpulver für Transfers zurück und tilgt entsprechend weniger. Neutral (alle Bias = 5) → 1.0,
 * also unverändertes Verhalten.
 */
function resolveEarlyPayoffDeployFraction(gameState: GameState, teamId: string): number {
  const profile = getTeamStrategyProfile(gameState, teamId);
  const cashPriority = profile?.bias.cashPriority ?? 5;
  const riskTolerance = profile?.bias.riskTolerance ?? 5;
  const starPriority = profile?.bias.starPriority ?? 5;
  // "spenderness": 0 für einen neutralen/disziplinierten GM, steigt Richtung 1 für einen klassischen
  // Spender (will Cash lieber in Stars/Transfers stecken als Schulden vorzeitig ablösen).
  const spenderness = clamp(
    (5 - cashPriority) * 0.09 + (riskTolerance - 5) * 0.05 + (starPriority - 5) * 0.03,
    0,
    1,
  );
  return round(clamp(1 - spenderness * MAX_SPENDER_HOLDBACK, MIN_PAYOFF_DEPLOY_FRACTION, 1), 3);
}

/**
 * Ordnet Ablöse-Kandidaten so, dass mit begrenztem Überschuss möglichst viele Kredite abgelöst
 * werden können: kleinste Ablösesumme zuerst, bei Gleichstand die höher verzinsten Kredite zuerst
 * (die teuerste laufende Last wird zuerst los).
 */
function sortEarlyPayoffCandidates(loans: LoanRecord[]): Array<{ loan: LoanRecord; payoff: number }> {
  return loans
    .map((loan) => ({ loan, payoff: computeEarlyPayoff(loan).payoff }))
    .sort((left, right) => {
      if (left.payoff !== right.payoff) return left.payoff - right.payoff;
      return right.loan.interestRatePerSeason - left.loan.interestRatePerSeason;
    });
}

/**
 * Anti-Churn-KI-Entscheidung für Vorab-Rückzahlung (Verkaufsphase), siehe
 * docs/design/kredit-system.md ("Vorab-Rückzahlung" / "Anti-Churn-Balancing"). Löst nur aus
 * echtem Überschuss ab (spendableCash über dem erwarteten Kaufbedarf der nächsten Saison), nie
 * einen gerade erst (dieselbe Saison) aufgenommenen Kredit (Hysterese) und nie, wenn das Team in
 * derselben Saison bereits geliehen hat (kein Leihen+Ablösen in einer Saison). Deterministisch,
 * kein Zufall.
 */
export function resolveAiEarlyPayoffDecision(gameState: GameState, teamId: string): AiEarlyPayoffDecision {
  const team = gameState.teams.find((entry) => entry.teamId === teamId) ?? null;
  if (!team) return { loanIdsToPayoff: [], reason: "team_not_found" };

  const seasonId = gameState.season.id;
  const activeLoans = (gameState.seasonState.loans ?? []).filter(
    (loan) => loan.borrowerTeamId === teamId && loan.status === "active",
  );
  if (activeLoans.length === 0) return { loanIdsToPayoff: [], reason: "no_active_loans" };

  // Ein Team, das in dieser Saison bereits geliehen hat, löst nicht gleichzeitig ab.
  if (activeLoans.some((loan) => loan.originatedSeasonId === seasonId)) {
    return { loanIdsToPayoff: [], reason: "borrowed_this_season" };
  }

  const needsEur = estimateRosterNeedEur(gameState, teamId);
  const spendableCash = resolveTeamSpendableCashForPlanning(gameState, teamId, team.cash ?? 0);
  const surplus = round(spendableCash - needsEur, 1);
  if (surplus <= 0) return { loanIdsToPayoff: [], reason: "no_surplus" };

  // Organisch statt „alles-oder-nichts": nur ein disposition-abhängiger Teil des Überschusses fließt
  // in vorzeitige Tilgung. Ein disziplinierter GM setzt (nahezu) den ganzen Überschuss ein und wird
  // teure Kredite aggressiv los; ein Spender hält Trockenpulver für Transfers zurück (siehe
  // resolveEarlyPayoffDeployFraction). Die Ablöse skaliert damit sowohl mit dem Überschuss-Verhältnis
  // (größerer Überschuss ⇒ mehr Budget) als auch mit der GM-Disposition — kein harter Universalwert.
  let payoffBudget = round(surplus * resolveEarlyPayoffDeployFraction(gameState, teamId), 1);
  if (payoffBudget <= 0) return { loanIdsToPayoff: [], reason: "surplus_reserved_for_transfers" };

  // Hysterese: ein gerade erst (dieselbe Saison) aufgenommener Kredit wird nicht abgelöst.
  const candidates = activeLoans.filter((loan) => loan.originatedSeasonId !== seasonId);
  if (candidates.length === 0) return { loanIdsToPayoff: [], reason: "no_eligible_loans" };

  const loanIdsToPayoff: string[] = [];
  for (const { loan, payoff } of sortEarlyPayoffCandidates(candidates)) {
    if (payoffBudget < payoff) continue;
    loanIdsToPayoff.push(loan.loanId);
    payoffBudget = round(payoffBudget - payoff, 1);
  }

  if (loanIdsToPayoff.length === 0) {
    return { loanIdsToPayoff: [], reason: "insufficient_surplus_for_any_loan" };
  }
  return { loanIdsToPayoff, reason: "surplus_payoff" };
}
