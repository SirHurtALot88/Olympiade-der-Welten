import { mitVerhandlungsBasis, unterschreibeMitKlausel, verhandlungsBasis } from "@/lib/contracts/abstiegs-klausel";
import { persoenlichkeitVon } from "@/lib/persoenlichkeit/persoenlichkeit-kern";
import type { ErfolgsBonus } from "@/lib/contracts/erfolgsgehalt";
import { erfolgsAnsichtFuer, erfolgsGehaltAktivFuer, setzeErfolgsBoni, staerkeRang } from "@/lib/contracts/erfolgsgehalt-spielstand";
import { istWichtig, sprengtEinnahmen, eigeneKasse } from "@/lib/contracts/gehaltsmasse";
import { gehaltTraegtSich } from "@/lib/contracts/stamm-halten";
import { kiVertragsMassFuer } from "@/lib/resolve/ki-vertrags-mass";
import { mitAbgangsGrund } from "@/lib/morale/abgangs-grund";
import { GEHALTS_POKER, gehaltsPokerHaltung } from "@/lib/contracts/gehalts-poker";
import { wechselAufschlag } from "@/lib/morale/moral-verhalten";
import { punkteFaktorVon, verlaengerungsPunkte } from "@/lib/contracts/tisch-vertragspunkte";
import { kiAntwortetFuer } from "@/lib/market/angebot-vorgang";
import { pruefeZweiJa, zweiJaFuerKauf, ZWEI_JA_SPIELER_NEIN, type ZweiJaAnzeige } from "@/lib/wechsel/zwei-ja-spielstand";
import { beendeLeihenZumSaisonende } from "@/lib/leihe/leihe";
import { marktwertModellAktivFuer } from "@/lib/resolve/marktwert-modell";
import { marktwertFuer } from "@/lib/marktwert/marktwert-spielstand";
import { vertragsKennung, type VertragsPunkteAnsicht, type VertragsPunkteWahl } from "@/lib/contracts/vertrags-punkte";
import { wendeVertragsPunkteAn } from "@/lib/contracts/vertrags-punkte-rechnung";
import { abloeseSaisonNr } from "@/lib/finance/abloese-raten";
import { praemieJeEinsatz } from "@/lib/market/spieler-klauseln";
import { bucheKlubAbschiede, bucheKlubSaisonende } from "@/lib/klub/klub-buch";
import { istSportinvalide } from "@/lib/alter/karriere-aus-lesen";
import { istUnverkaeuflich } from "@/lib/market/unverkaeuflich";
import { beendeOffeneWechsel, mitWechselSperre, verlaengernHinweis } from "@/lib/market/verlaengert-sperre";
import { ohneUnbestaetigteVorvertraege } from "@/lib/market/abschluss-bestaetigung";
import { gehaltsNachlassKontext } from "@/lib/contracts/gehalts-nachlass-spielstand";
import { istUnzufrieden, kiWunschForm, spielerWuenscheAktiv, wunschKontextFuer } from "@/lib/contracts/spieler-wuensche-spielstand";
import type { WunschKontext } from "@/lib/contracts/spieler-wuensche-typen";
import { vertragsendeBringtAbloese } from "@/lib/contracts/vertragsende-abloese";
import { vorvertraegeDerSaison, vorvertragOffeneAngebote, vorvertragVerlaengerungsSperre, vorvertragZugesagt } from "@/lib/market/vorvertrag-lesen";
import { vorvertraegeAbschliessen, vorvertragVollzug, type VorvertragVollzug } from "@/lib/market/vorvertrag-vollzug";
import { applyDefaultTrainingFieldsToRosteredPlayers } from "@/lib/training/player-training-backfill";
import { friereKaufErwartungEin } from "@/lib/board/transfer-bilanz";
import { waehleKaderSicherungVerlaengerungen, waehleSicherungMitZweiJahren } from "@/lib/contracts/kader-sicherung-verlaengerung";
import { kaderSicherungAktivFuer } from "@/lib/resolve/kader-sicherung";
import { vertragsendeOhneGeldAktivFuer } from "@/lib/resolve/vertragsende-ohne-geld";
import { createHash, randomUUID } from "node:crypto";

import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import { gehaltskurveFaktorFuer } from "@/lib/contracts/gehaltskurve";
import { verlaengerungsKonjunkturFuer } from "@/lib/contracts/gehaltsmass";
import { forderungAufschlagEingabeFuer } from "@/lib/contracts/forderung-aufschlag";
import { verlaengerungLeistungAktivFuer } from "@/lib/resolve/verlaengerung-leistung";
import { isBereichDelegiert } from "@/lib/foundation/team-delegation";
import {
  getContractShapeTeamContext,
  wendeLiquiditaetUndMixAn,
  type ContractShapeTeamContext,
} from "@/lib/market/contract-shape-context";
import type {
  ContractEventRecord,
  ContractShape,
  ContractStatus,
  GameState,
  Player,
  PlayerRelationshipEventRecord,
  PreSeasonWorkflowLogRecord,
  RosterEntry,
  Team,
  TeamStrategyProfile,
  TransferHistoryEntry,
} from "@/lib/data/olyDataTypes";
import {
  SEASON_END_CONTRACT_TICK_STEP_ID,
  hasSeasonEndContractTickApplied,
} from "@/lib/contracts/saisonende-alterung-marke";
import { entferneEntwurfNachUnterschrift } from "@/lib/contracts/verhandlungs-entwuerfe";
import { verdiktBlocker } from "@/lib/market/contract-negotiation-preview";
import { resolveContractExitRenewBias } from "@/lib/contracts/contract-exit-renew-bias";
import {
  normalizeContractLength,
  normalizeRosterContractStatus,
} from "@/lib/contracts/roster-contract-status";
import { endSaisonFuerNeuenVertrag, planBeschriftungsBasis } from "@/lib/contracts/vertragslaufzeit";
import { istVorDerAlterungUnterschrieben } from "@/lib/contracts/vertragsende";
import { vertragsEndSaison } from "@/lib/contracts/vertragsende";
import {
  FRUEH_VERLAENGERN,
  fruehGehaltsBodenFuer,
  fruehMindestLaufzeit,
  fruehSperrGrund,
  gewaehlteLaufzeit,
  hofftAufMehr,
  istFruehFall,
} from "@/lib/contracts/frueh-verlaengern";
import { fruehVerlaengernAktivFuer } from "@/lib/resolve/frueh-verlaengern";
import {
  gesamtSpieltage,
  gespielteSpieltage,
  istInSaisonModus,
  pruefeInSaisonVerlaengerung,
} from "@/lib/contracts/verlaengerung-in-saison";
import { getCurrentSeasonNumber } from "@/lib/foundation/season-history-clamp";
import {
  applyAiContractDissolutions,
  type AiDissolutionDecision,
  type AiDissolutionRenewalSignal,
} from "@/lib/morale/ai-contract-dissolution-service";
import { deriveRosterTargets } from "@/lib/foundation/roster-limits";
import { getSeasonDerivations } from "@/lib/foundation/get-season-derivations";
import { zieheSaisonstandGuvNachImSaisonendfenster } from "@/lib/finance/season-guv-nachbuchung";
import { persistGameStateWithMaterializedDerivations } from "@/lib/foundation/materialize-season-derivations";
import {
  getSeasonEconomyFactorWindow,
  isBeforeSeasonEconomyFactorAdvance,
} from "@/lib/season/season-economy-factors";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import type { PlayerRatingContractRow } from "@/lib/foundation/player-rating-contract";
import { mvsRangGrenzeFuer } from "@/lib/resolve/mvs-skala";
import { getTeamStrategyProfile } from "@/lib/foundation/team-strategy-profiles";
import { getTeamGeneralManager } from "@/lib/foundation/team-general-managers";
import { gehaltAusJahresplan, resolvePlayerEconomyContract } from "@/lib/foundation/player-economy-contract";
import {
  buildContractNegotiationPreview,
  buildContractSalarySchedule,
  buildPlayerContractPreference,
  type ContractNegotiationPreview,
} from "@/lib/market/contract-negotiation-preview";
import { applySellPricingPolicyToBreakdown } from "@/lib/market/transfermarkt-sell-pricing-policy";
import { berechneVorstandBudgetStand, gehaltPolsterBedarf, pflichtKaderFuer, pruefeVerlaengerungGegenVorstandFreigabe } from "@/lib/finance/vorstand-budgetfreigabe";
import { kaufHaltbarAktivFuer } from "@/lib/resolve/kauf-haltbar";
import { bucheTreuepraemie } from "@/lib/finance/vorstand-praemien";
import { buildTransfermarktSaleFactorBreakdown, normalizeVisibleRosterMoney } from "@/lib/market/transfermarkt-sale-factor";
import { MARKET_BRACKET_DEFINITIONS } from "@/lib/ai/market-pick-engine/market-brackets";
import {
  applyMoraleToSalary,
  assessPlayerMorale,
  evaluatePromisedRoleAttendanceOutcome,
  type PlayerMoraleAssessment,
} from "@/lib/morale/player-morale-service";
import { kasseVorSpieltagsbuchungen } from "@/lib/finance/finanzen-je-spieltag";
import { getCanonicalSeasonLabel } from "@/lib/season/season-label";
import { alleTraitsVon, klauselFuerVertrag, klauselTraitInfo, klauselZeilen, type KlauselZeile } from "@/lib/marketing/marketing-klausel";
import { gehaltMitKlausel, klauselErlaubt, type Werbeklausel } from "@/lib/marketing/marketing-modell";
import { werbeKurveFuer, werbeklauselAktiv } from "@/lib/marketing/marketing-regel";
import { werbesatzFuer } from "@/lib/marketing/werbesatz";
import { moralOhneWerbung } from "@/lib/morale/player-morale-service";
import type { PersistedSaveGame, PersistenceService } from "@/lib/persistence/types";
import { wirtschaftsRegel } from "@/lib/resolve/wirtschafts-regeln";
import {
  ersatzKosten,
  jahresplan,
  staffleVertragsende,
  vertragswert,
  waehleLaufzeit,
  type LaufzeitWahl,
} from "@/lib/contracts/vertragswert";
import {
  angebotsGehaltFuer,
  bracketLeistungsFaktor,
  kasseEngFuerVerlaengerung,
  staffelKontext,
  vertragsPlanAktiv,
  wunschFensterVon,
  vertragswertAnzeige,
  vertragswertSpieler,
  type VertragswertAnzeige,
  type VertragswertSpielerKontext,
} from "@/lib/contracts/vertragswert-spielstand";
import { laufzeitFensterFuer } from "@/lib/contracts/laufzeit-forderung-spielstand";
import { LAUFZEIT_PLAN, waehleStaffelLaufzeit } from "@/lib/contracts/laufzeit-plan";
import { bandInReichweite, kiLaufzeitPlanFuerVerlaengerung } from "@/lib/contracts/laufzeit-plan-spielstand";
import { laufzeitNachlassFuer } from "@/lib/resolve/laufzeit-plan";
import { mitGescheiterterVerlaengerung, scheiterGrundDerZeile } from "@/lib/contracts/verlaengerung-scheitern";
import { verlaengerungPlanAktivFuer } from "@/lib/resolve/verlaengerung-plan";
import { baueVerhandlungsInfo, type VerhandlungsInfo } from "@/lib/contracts/verhandlungs-info";
import { annehmbareLaufzeiten, naechsteAnnehmbareLaufzeit } from "@/lib/contracts/laufzeit-forderung";
import { spielerTischGeschlossen } from "@/lib/contracts/spieler-tisch-stand";

// Weiterexport: die Abwaegung „Verlust realisieren oder ueberbruecken" ist in eine eigene Datei
// gewandert (siehe dort), damit die KI-Aufloesung sie nutzen kann, ohne einen Import-Zyklus mit
// diesem Dienst zu bauen. Aufrufer und Tests behalten ihren bisherigen Importpfad.
export { resolveContractExitRenewBias } from "@/lib/contracts/contract-exit-renew-bias";

export type ContractRenewalAction = "renew" | "release";

export type ContractRenewalPreviewRow = {
  rowId: string;
  teamId: string;
  teamName: string;
  playerId: string;
  playerName: string;
  controlMode: "manual" | "ai" | "passive";
  currentSalary: number;
  currentLength: number;
  statusBeforeTick: ContractStatus;
  statusAfterTick: ContractStatus;
  lengthAfterTick: number;
  renewalSalaryPreview: number | null;
  renewalSalaryBeforeMorale: number | null;
  morale: {
    morale: number;
    visibleMood: PlayerMoraleAssessment["visibleMood"];
    smiley: string;
    contractIntent: PlayerMoraleAssessment["contractIntent"];
    salaryModifier: number;
    contractLengthLimit: number | null;
    renewalRisk: number;
    reasons: string[];
    suggestedActions: string[];
    warnings: string[];
  } | null;
  exitValue: number | null;
  saleFactor: number | null;
  marketValueAtExit: number | null;
  purchasePrice: number | null;
  profitLoss: number | null;
  recommendedLength: number;
  recommendedContractShape: ContractShape;
  recommendedAction: "renew" | "sell_or_replace" | "release" | "manual_decision" | "no_action";
  renewalBlockReason: "none" | "cash_gate" | "heuristic" | "morale" | "bad_value" | "manual" | "laufzeit" | "freigegeben" | null;
  canRenewEffective: boolean;
  /** Wuerde die KI ihn verlaengern, wenn nur die Kasse nicht im Weg stuende? (`kader_sicherung`) */
  willVerlaengern?: boolean;
  /** ZWEI JA: der Spieler sagt nein. Gilt auch dann, wenn ihn nur die Kadersicherung halten wollte. */
  spielerSagtNein?: boolean;
  decisionReason: string | null;
  marketValue: number | null;
  ovr: number | null;
  mvs: number | null;
  pps: number | null;
  xpAvailable: number | null;
  teamFit: number | null;
  warnings: string[];
  blockingReasons: string[];
};

export type ContractSeasonEndPreview = {
  ok: boolean;
  saveId: string;
  seasonId: string;
  confirmToken: string;
  rows: ContractRenewalPreviewRow[];
  expiringCount: number;
  outOfContractAfterTickCount: number;
  manualDecisionCount: number;
  aiRenewalCandidates: number;
  aiReleaseCandidates: number;
  warnings: string[];
  blockingReasons: string[];
};

export type ContractSeasonEndApplyResult = ContractSeasonEndPreview & {
  dryRun: false;
  productiveWrites: true;
  applied: boolean;
  releasedPlayers: number;
  renewedPlayers: number;
  contractEventsWritten: number;
};

export type ContractActionPreview = {
  ok: boolean;
  saveId: string;
  seasonId: string;
  teamId: string;
  playerId: string;
  action: ContractRenewalAction;
  confirmToken: string;
  negotiationPreview: ContractNegotiationPreview | null;
  /** Darunter unterschreibt er nicht (vorzeitig: heutiges Gehalt; Schmerzgrenze), sonst `null`. */
  gehaltsBoden?: number | null;
  /** ROLLE & KLAUSELN am Verhandlungstisch, sonst `null`. */
  vertragsPunkte?: VertragsPunkteAnsicht | null;
  /** Nur bei `release`: die Abloese, die die Freigabe bucht (`buildContractExitValue`, gezeigt = gebucht); 0 = ablösefrei. */
  exitValue?: number | null;
  morale: ContractRenewalPreviewRow["morale"];
  moraleAdjustedExpectedSalary: number | null;
  /** ZWEI JA (28.12.): was Spieler und Klub sagen; `null`, wenn die Regel nicht gilt. */
  zweiJa?: ZweiJaAnzeige | null;
  /** Vertragswert-Anzeige (Stempel `vertragsPlan`): Erwartung besser/gleich/schlechter und Formkarten-Beitrag (eigener Spieler: gescoutet). */
  vertragswertAnzeige?: VertragswertAnzeige | null;
  /** Nur bei einer Verlaengerung mitten in der Saison: ab wann, bis wann, alt gegen neu. */
  inSaison?: ContractInSaisonVorschau | null;
  /** VORZEITIG (23.12.): gesetzt, wenn der Vertrag noch laenger laeuft — kuerzeste neue Laufzeit und bisherige Endsaison. */
  fruehVerlaengerung?: { mindestLaufzeit: number; endSaisonNummer: number | null } | null;
  /** WECHSELSPERRE (23.12.): was die Unterschrift sperrt (Satz fuer den Dialog), sonst `null`. */
  wechselSperreHinweis?: string | null;
  /** W6: er will weg und verlangt deshalb mehr (Satz am Tisch). */
  wechselWunschHinweis?: string | null;
  /**
   * VERHANDLUNGSFENSTER (28.11.): Leistung, Entwicklung, Form/Moral, Verletzungen, Kaderrang und Marktwert (`baueVerhandlungsInfo`), dazu
   * der Abgang zum Verkaufswert, falls nicht verlaengert wird, und die Vertragswert-Einschaetzung des Angebots (dieselbe Rechnung wie die
   * KI). Nur bei `renew`.
   */
  verhandlungsInfo?: VerhandlungsInfo | null;
  abgang?: { verkaufswert: number | null; marktwert: number | null; freigabeMoeglich: boolean } | null;
  vertragswertUrteil?: { wert: number; abgang: number; lohnt: boolean } | null;
  warnings: string[];
  blockingReasons: string[];
  /** Werbeklausel (23.11.): die drei Zeilen der Verhandlung samt gewaehlter Stufe und dem Gehalt, das unterschrieben wuerde; `null` ohne Regel. */
  klausel?: { gewaehlt: Werbeklausel; teamSatz?: boolean; basisGehalt: number; gehalt: number; zeilen: KlauselZeile[]; ablehnung: string | null; loyal: boolean } | null;
};

export type ContractInSaisonVorschau = {
  /** Der neue Vertrag gilt ab diesem Spieltag (1-basiert, der naechste noch nicht gebuchte). */
  abSpieltag: number;
  gesamtSpieltage: number;
  /** Letzte gebundene Saison (Nummer) und ihr Label. */
  endSaisonNummer: number | null;
  endSaisonLabel: string | null;
  /** Gehalt je Saison (gross) und je Spieltag (klein): vorher und nachher. */
  altesGehaltSaison: number;
  neuesGehaltSaison: number;
  altesGehaltProSpieltag: number;
  neuesGehaltProSpieltag: number;
};

type ContractExitValue = {
  exitValue: number | null;
  saleFactor: number | null;
  marketValueAtExit: number | null;
  purchasePrice: number | null;
  profitLoss: number | null;
};

function roundMoney(value: number | null | undefined, digits = 2) {
  return typeof value === "number" && Number.isFinite(value) ? Number(value.toFixed(digits)) : null;
}

// Die Regel selbst liegt in `roster-contract-status.ts` — der Aufloesungs-Dienst braucht sie
// ebenfalls und duerfte sie hier nicht importieren (Kreis ueber die KI-Aufloesung).
/**
 * Die Vorgabe fuer eine Verlaengerung ohne ausdrueckliche Laufzeit — dieselbe Zahl, mit der auch
 * das Verhandlungsfenster aufgeht (`openContractRenewalNegotiation`). Bewusst KEINE Ableitung aus
 * dem alten Vertrag: der sagt nichts darueber, wie lange der neue laufen soll.
 */
const STANDARD_VERTRAGSLAENGE = 2;

const normalizeLength = normalizeContractLength;
export { normalizeRosterContractStatus };

function statusAfterSeasonTick(gameState: GameState, entry: RosterEntry): { nextLength: number; nextStatus: ContractStatus } {
  if (istVorDerAlterungUnterschrieben(gameState, entry)) {
    return { nextLength: normalizeLength(entry.contractLength), nextStatus: "active" };
  }
  const nextLength = Math.max(0, normalizeLength(entry.contractLength) - 1);
  if (nextLength <= 0) {
    return { nextLength, nextStatus: "out_of_contract" };
  }
  if (nextLength === 1) {
    return { nextLength, nextStatus: "expiring" };
  }
  return { nextLength, nextStatus: "active" };
}

/**
 * EIN SAISONWECHSEL FUER EINEN VERTRAG: die Schedule rueckt um ein Jahr vor, `salary` wird mit der
 * neuen Jahr-1-Rate UEBERSCHRIEBEN.
 *
 * Genau dieses Ueberschreiben ist die Falle, die die Apron-Bemessung nicht beruehren darf: bei
 * einem front_loaded-Vertrag ist `salary` nach dem ersten Saisonwechsel kleiner als das verhandelte
 * Jahresgehalt. `negotiatedAnnualSalary` steht NICHT im Rueckgabetyp und wird deshalb vom Spread
 * `{ ...entry, ...scheduleUpdate }` nicht angefasst — das ist beabsichtigt und der Grund, warum das
 * Feld ueberhaupt existiert.
 *
 * Exportiert, damit der Waechter-Test einen Saisonwechsel simulieren kann, ohne die ganze
 * Saisonende-Kette zu fahren — ohne ihn bliebe die Falle unsichtbar.
 */
export function advanceRosterContractSchedule(entry: RosterEntry, nextLength: number): Pick<RosterEntry, "salary" | "upkeep" | "yearlySalarySchedule"> {
  const existingSchedule = entry.yearlySalarySchedule ?? [];
  if (existingSchedule.length <= 1 || nextLength <= 0) {
    return {
      salary: entry.salary,
      upkeep: entry.upkeep,
      yearlySalarySchedule: nextLength > 0 ? existingSchedule.slice(0, nextLength) : [],
    };
  }

  const nextSchedule = existingSchedule.slice(1, nextLength + 1);
  const nextSalary = roundMoney(nextSchedule[0]?.salary) ?? entry.salary;
  return {
    salary: nextSalary,
    upkeep: nextSalary,
    yearlySalarySchedule: nextSchedule,
  };
}

// Root-cause fix (2026-07-04, contract-length synchronized-expiry-wave — see
// outputs/real-engine-s1s5-final/progress-log.md, second contributor after the "fill" deal-role
// mislabeling fixed in transfermarkt-local-service.ts): this used to return one single, fixed
// number per (role, highValue, conservativeTeam) bucket — every "bench" player on a
// cash-tight team got exactly 1, every other "bench" player got exactly 2, with zero variety
// within a bucket. Since a large fraction of any roster shares the same bucket in the same
// season (most players are "bench", most teams are cash-tight right after season-end payouts),
// that turned every renewal cycle into another wave of identically-timed re-expirations,
// perpetuating the same synchronization the "fill" fix addresses for new signings. The fix reuses
// the existing, already-organic (trait+seed based) idealLength from buildPlayerContractPreference
// — the same mechanism new signings already get — as the baseline, and only uses the
// role/value/cash context to bound it (min/max) rather than to hard-override it. This keeps every
// existing guarantee (starters/high-value get longer, cash-tight teams get shorter) while letting
// otherwise-identical players spread naturally across 1-5 seasons instead of collapsing onto one
// number.
function getRecommendedLength(
  entry: RosterEntry,
  player: Player | null,
  rating: PlayerRatingContractRow | null,
  team: Team | null,
  teamStrategyProfile: TeamStrategyProfile | null,
  gmArchetype?: string | null,
  /** Feste MVS-Rang-Grenze dieses Spielstands (`mvsRangGrenzeFuer(gameState, 40)`). */
  mvsTop40 = 40,
) {
  const highValue =
    (rating?.ovrRank != null && rating.ovrRank <= 40) ||
    (rating?.ppsSeasonRank != null && rating.ppsSeasonRank <= 40) ||
    (rating?.mvsRank != null && rating.mvsRank <= mvsTop40);

  // ROLLEN-ETIKETT ENTFERNT (Chris 25.11., docs/design/vertragswert-bau-25-11.md): bis dahin hingen die Grenzen an „Stammspieler /
  // Bank / Nachwuchs“. Jeder Kaufweg schrieb „Nachwuchs“, nichts setzte je „Stammspieler“ (Abbild 25.11.: 327 von 328) — es galt also
  // praktisch immer der Nachwuchs-Zweig: 1 bis 3 Jahre, mit Top-40-Rang 2 bis 4. Genau diese Grenzen bleiben fuer Saisons ohne Stempel
  // `vertragsPlan` (Rueckweg); mit Stempel waehlt der Vertragswert die Laufzeit (`waehleVerlaengerungsLaufzeit`), ohne Sperre nach Rang.
  // 1-Jahres-Verträge sind bewusst ERLAUBT: ein auslaufender Vertrag erzeugt einen sauberen Exit (Erlös ~MW, OHNE Buyout-Restgehalt).
  let min = highValue ? 2 : 1;
  let max = highValue ? 4 : 3;

  // Culture keeper binds good players longer: a direct archetype floor of 3-4 seasons for high-value
  // players, independent of the diluted blended long/loyalty bias which rarely clears its own gates.
  if (gmArchetype === "culture_keeper" && highValue) {
    min = Math.max(min, 3);
    max = Math.max(max, 4);
  }

  const organicBaseline = buildPlayerContractPreference(player, teamStrategyProfile)?.idealLength ?? 2;
  return Math.max(min, Math.min(max, organicBaseline));
}

/**
 * Phase B — Sicherheits-Rabatt fürs Gehalt bei LÄNGEREN Verträgen. Ein zufriedener (hohe Morale),
 * loyaler Spieler gibt für die Sicherheit einer längeren Bindung Gehalt ab; je länger der Vertrag und je
 * zufriedener/loyaler, desto größer der Rabatt (gedeckelt). Greift erst ab 3 Jahren — kurze Verträge
 * bekommen keinen Rabatt (da ist keine „Sicherheit" zu vergüten).
 */
function resolveLengthSecurityDiscount(
  morale: PlayerMoraleAssessment | null | undefined,
  recommendedLength: number,
  profile: TeamStrategyProfile | null,
): number {
  if (recommendedLength <= 2) return 0;
  const moraleScore = morale?.morale ?? 50; // 0..100
  const contentment = clamp01((moraleScore - 50) / 50); // 0 bei neutral, 1 bei Top-Morale
  if (contentment <= 0) return 0;
  const extraYears = recommendedLength - 2; // 1 bei 3y … 3 bei 5y
  const loyalty = clamp01((profile?.bias.loyaltyBias ?? 5) / 10);
  // Max ~12 % bei Top-Morale + 5-Jahres-Vertrag + loyaler Kultur.
  return Math.min(0.15, contentment * extraYears * 0.04 * (0.6 + 0.4 * loyalty));
}

function getTeamRosterCount(gameState: GameState, teamId: string) {
  return gameState.rosters.filter((entry) => entry.teamId === teamId).length;
}

/**
 * KEINE KADERGROESSEN-BREMSE AUF ABGAENGE (Stempel `verkaufSchwellen: neu`, Chris 24.11., „fuer immer“): „Es ist immer erlaubt, alle
 * moeglichen Spieler zu verkaufen. Es gibt keine Groesse, die sagt, du darfst nicht unter die Soll-Kadergroesse gehen.“ Ein Vertragsende
 * ist ein Verkauf (CLAUDE.md, 22.11.) — also haelt auch die Verlaengerungs-Entscheidung keinen Spieler mehr WEGEN der Kadergroesse
 * (Kader unter Opt/Minimum, Mindestkader-Risiko im Kostenvergleich, gelockertes Kassen-Tor unter dem Minimum). Die Kadergroesse steuert
 * nur das Nachkaufen. Ohne Stempel (bestehende Saison, Rueckweg `OLY_KI_VERKAUF_SCHWELLEN=aus`) wie vorher.
 */
function ohneKadergroessenBremse(gameState: GameState): boolean {
  return wirtschaftsRegel(gameState, "verkaufSchwellen") === "neu";
}

function getTeamPlayerMin(gameState: GameState, teamId: string) {
  const identity = gameState.teamIdentities.find((entry) => entry.teamId === teamId);
  return Math.max(identity?.playerMin ?? 7, 7);
}

function isForceReleaseCase(input: {
  morale?: PlayerMoraleAssessment | null;
  badValueContract: boolean;
}) {
  return (
    input.badValueContract ||
    input.morale?.contractIntent === "refuses_extension"
  );
}

function clamp01(value: number) {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

const DEFAULT_REPLACEMENT_FEE_MW = 15;
const TCO_RENEW_MARGIN = 0.08;

function resolveExpectedReplacementFeeMw(input?: { leagueDepthFloorMw?: number | null }) {
  const depthFloor =
    input?.leagueDepthFloorMw ??
    MARKET_BRACKET_DEFINITIONS.find((definition) => definition.lane === "backup")?.defaultTargetMw ??
    DEFAULT_REPLACEMENT_FEE_MW;
  return roundMoney(Math.max(DEFAULT_REPLACEMENT_FEE_MW, depthFloor)) ?? DEFAULT_REPLACEMENT_FEE_MW;
}

/**
 * Total cost of ownership: exit path (fee + replacement + P/L + min risk) vs renew path (salary × years).
 */
export function resolveContractRenewalTco(input: {
  exitProfitLoss: number | null;
  exitPurchasePrice: number | null;
  exitValue: number | null;
  renewalSalary: number | null;
  currentSalary: number | null;
  renewLength: number;
  ratingValue: number;
  badValueContract: boolean;
  rosterAfterRelease?: number;
  playerMin?: number;
  expectedReplacementFee?: number | null;
}): {
  exitTco: number;
  renewTco: number;
  shouldBiasRenew: boolean;
  preferRenewOverExit: boolean;
  exitLossAbs: number;
  renewalYearCost: number;
  minRiskPremium: number;
  score: number;
} {
  const exitBias = resolveContractExitRenewBias({
    exitProfitLoss: input.exitProfitLoss,
    exitPurchasePrice: input.exitPurchasePrice,
    exitValue: input.exitValue,
    renewalSalary: input.renewalSalary,
    currentSalary: input.currentSalary,
    ratingValue: input.ratingValue,
    badValueContract: input.badValueContract,
  });
  const exitValue = input.exitValue ?? 0;
  const replacementFee = resolveExpectedReplacementFeeMw({
    leagueDepthFloorMw: input.expectedReplacementFee,
  });
  const profitLossAbs = Math.max(0, -(input.exitProfitLoss ?? 0));
  const underMin =
    input.playerMin != null &&
    input.rosterAfterRelease != null &&
    input.rosterAfterRelease < input.playerMin;
  const minRiskPremium = underMin ? replacementFee * 0.35 : 0;
  const exitTco = roundMoney(exitValue + replacementFee + profitLossAbs + minRiskPremium) ?? 0;
  const renewLength = Math.max(1, Math.min(5, input.renewLength));
  const renewalYearCost = exitBias.renewalYearCost;
  const renewTco = roundMoney(renewalYearCost * renewLength) ?? renewalYearCost;
  const renewCheaper = renewTco < exitTco * (1 - TCO_RENEW_MARGIN);
  const shouldBiasRenew =
    underMin ||
    exitBias.shouldBiasRenew ||
    renewCheaper ||
    (exitBias.preferRenewOverExit && !input.badValueContract);
  const preferRenewOverExit =
    underMin || exitBias.preferRenewOverExit || (renewCheaper && input.ratingValue >= 28);
  return {
    exitTco,
    renewTco,
    shouldBiasRenew,
    preferRenewOverExit,
    exitLossAbs: exitBias.exitLossAbs,
    renewalYearCost,
    minRiskPremium,
    score: exitBias.score + (renewCheaper ? 0.15 : 0) + (underMin ? 0.35 : 0),
  };
}

/**
 * Quality proxy on the OVR ~0–100 scale for players WITHOUT a computed OVR. The organic squad builder
 * deliberately leaves mvs/ovr null and scores from stats, so `rawOvrScore`/`player.rating` are 0/null
 * for its players — which made EVERY renewal signal below fail and `badValueContract` fire for the
 * whole league (ratingValue < 65 is always true at 0), so no keeper was ever renewed and rosters
 * collapsed season over season. Fall back to a core-stat average plus a small "solide discipline"
 * breadth bonus so the OVR-based signals + badValueContract behave sensibly for stats-only players.
 */
function resolveStatsQualityScore(player: Player | null): number {
  const cs = player?.coreStats;
  if (!cs) return 0;
  const core = ((cs.pow ?? 0) + (cs.spe ?? 0) + (cs.men ?? 0) + (cs.soc ?? 0)) / 4;
  let solide = 0;
  for (const value of Object.values(player?.disciplineRatings ?? {})) {
    if (typeof value === "number" && value > 60) solide += 1;
  }
  return core + Math.min(solide, 6) * 2;
}

/** OVR when present, otherwise the stats-based quality proxy (organic players carry no OVR). */
function resolveContractRatingValue(
  rating: { rawOvrScore?: number | null } | null,
  player: Player | null,
): number {
  const ovr = rating?.rawOvrScore ?? player?.rating ?? null;
  if (typeof ovr === "number" && ovr > 0) return ovr;
  return resolveStatsQualityScore(player);
}

function shouldAiRenewContract(input: {
  entry: RosterEntry;
  player: Player | null;
  rating: PlayerRatingContractRow | null;
  renewalSalaryPreview: number | null;
  morale?: PlayerMoraleAssessment | null;
  contractStrategy?: string | null;
  rosterAfterRelease?: number;
  playerMin?: number;
  playerOpt?: number;
  /** Realized profit/loss (vs. purchase price) if the player were released now instead of renewed. */
  exitProfitLoss?: number | null;
  exitPurchasePrice?: number | null;
  exitValue?: number | null;
  currentSalary?: number | null;
  renewLength?: number;
  gmArchetype?: string | null;
  /** Stempel `verkaufSchwellen`: Kadergroesse (Opt, Minimum) haelt keinen Spieler (siehe `ohneKadergroessenBremse`). */
  ohneKadergroesse?: boolean;
  /** Feste MVS-Rang-Grenzen dieses Spielstands (`mvsRangGrenzeFuer`, waechst mit der Teamzahl). */
  mvsTop40?: number;
  mvsTop80?: number;
}) {
  const {
    entry,
    player,
    rating,
    renewalSalaryPreview,
    morale,
    contractStrategy,
    rosterAfterRelease,
    playerMin,
    playerOpt,
    exitProfitLoss,
    exitPurchasePrice,
    exitValue,
    currentSalary,
    renewLength,
    gmArchetype,
    ohneKadergroesse,
  } = input;
  if (contractStrategy === "do_not_renew") {
    return false;
  }
  const marketValue =
    rating?.marketValue ??
    player?.displayMarketValue ??
    player?.marketValue ??
    entry.currentValue ??
    entry.purchasePrice ??
    0;
  const ratingValue = resolveContractRatingValue(rating, player);
  const salaryAfterRenewal = renewalSalaryPreview ?? entry.salary ?? 0;
  const salaryToMarketRatio = marketValue > 0 ? salaryAfterRenewal / marketValue : 1;
  const badValueContract = marketValue > 0 && salaryToMarketRatio > 0.42 && ratingValue < 65;
  const salaryRisk =
    renewalSalaryPreview != null && entry.salary > 0 && renewalSalaryPreview > entry.salary * 1.6;
  const moraleBlocksLongRenewal =
    morale != null && (morale.contractIntent === "refuses_extension" || morale.contractIntent === "considering_exit");
  if (
    contractStrategy === "extend_core" &&
    !isForceReleaseCase({ morale, badValueContract }) &&
    !salaryRisk &&
    !moraleBlocksLongRenewal
  ) {
    return true;
  }
  const hasStrongSeasonSignal =
    (rating?.ppsSeason != null && rating.ppsSeason > 0 && rating.ppsSeasonRank != null && rating.ppsSeasonRank <= 80) ||
    (rating?.mvs != null && rating.mvs > 0 && rating.mvsRank != null && rating.mvsRank <= (input.mvsTop80 ?? 80));
  const hasStrongRosterSignal =
    (rating?.ovrRank != null && rating.ovrRank <= 80 && (rating?.rawOvrScore ?? 0) >= 55) ||
    (rating?.rawOvrScore != null && rating.rawOvrScore >= 70) ||
    (player?.rating != null && player.rating >= 70);
  const hasMarketValueSignal =
    (rating?.marketValue != null && rating.marketValue >= 30) ||
    (player?.displayMarketValue != null && player.displayMarketValue >= 30) ||
    (player?.marketValue != null && player.marketValue >= 30);
  const moraleSalaryRisk = morale != null && morale.moraleSalaryModifier >= 1.22;
  // (Bis 25.11. verlangte das Signal zusaetzlich das Rollen-Etikett „Stammspieler“ oder „Nachwuchs“ — jeder Kaufweg schrieb
  // „Nachwuchs“, die Bedingung war also immer wahr. Das Etikett ist entfernt, Chris 25.11.; das Signal rechnet unveraendert.)
  const usefulRoleSignal =
    ratingValue >= 48 &&
    marketValue >= 14 &&
    salaryToMarketRatio <= 0.38;
  const cheapBridgeSignal = marketValue >= 18 && salaryToMarketRatio <= 0.28;
  const hasRotationSignal =
    (rating?.ovrRank != null && rating.ovrRank <= 100) &&
    !badValueContract;
  const moraleBridgeRenew =
    morale?.contractIntent === "considering_exit" &&
    rating?.ovrRank != null &&
    rating.ovrRank <= 19;
  const rosterRetentionSignal =
    !ohneKadergroesse &&
    playerOpt != null &&
    rosterAfterRelease != null &&
    rosterAfterRelease < playerOpt &&
    ratingValue >= 42 &&
    !badValueContract;
  const hardMinRetentionSignal =
    !ohneKadergroesse &&
    playerMin != null &&
    rosterAfterRelease != null &&
    rosterAfterRelease < playerMin &&
    !(badValueContract && ratingValue < 38) &&
    !isForceReleaseCase({ morale, badValueContract });

  const renewalTco = resolveContractRenewalTco({
    exitProfitLoss: exitProfitLoss ?? null,
    exitPurchasePrice: exitPurchasePrice ?? null,
    exitValue: exitValue ?? null,
    renewalSalary: renewalSalaryPreview,
    currentSalary: currentSalary ?? entry.salary ?? null,
    renewLength: renewLength ?? 1,
    ratingValue,
    badValueContract,
    // Mindestkader-Risiko nur ohne Stempel `verkaufSchwellen` (Kadergroesse ist kein Grund zu verlaengern).
    rosterAfterRelease: ohneKadergroesse ? undefined : rosterAfterRelease,
    playerMin: ohneKadergroesse ? undefined : playerMin,
  });

  if (contractStrategy === "market_test" || contractStrategy === "salary_cap") {
    return renewalTco.shouldBiasRenew && !badValueContract && !salaryRisk;
  }

  const exitLossRenewBias = {
    shouldBiasRenew: renewalTco.shouldBiasRenew,
    preferRenewOverExit: renewalTco.preferRenewOverExit,
    score: renewalTco.score,
    exitLossAbs: renewalTco.exitLossAbs,
    renewalYearCost: renewalTco.renewalYearCost,
  };

  // Culture keeper actively renews its good/core players (rank <= 40) instead of letting them run
  // toward a market exit — the same strategy-level renew bias the extend_core strategy already grants.
  const cultureKeeperHighValue =
    gmArchetype === "culture_keeper" &&
    ((rating?.ovrRank != null && rating.ovrRank <= 40) ||
      (rating?.ppsSeasonRank != null && rating.ppsSeasonRank <= 40) ||
      (rating?.mvsRank != null && rating.mvsRank <= (input.mvsTop40 ?? 40)));
  const strategyRenewBias =
    contractStrategy === "extend_core" ||
    contractStrategy === "prospect_hold" ||
    contractStrategy === "wait_and_see" ||
    cultureKeeperHighValue;

  return (
    strategyRenewBias ||
    hasStrongSeasonSignal ||
    hasStrongRosterSignal ||
    hasMarketValueSignal ||
    usefulRoleSignal ||
    cheapBridgeSignal ||
    hasRotationSignal ||
    moraleBridgeRenew ||
    rosterRetentionSignal ||
    hardMinRetentionSignal ||
    exitLossRenewBias.shouldBiasRenew
  ) && !salaryRisk && !badValueContract && !moraleBlocksLongRenewal && !moraleSalaryRisk;
}

function getTeamRosterSalaryTotal(gameState: GameState, teamId: string) {
  return gameState.rosters
    .filter((entry) => entry.teamId === teamId)
    .reduce((sum, entry) => sum + (entry.salary ?? 0), 0);
}

/** Nur reine KI-Klubs: Ehrgeiz ab 65 und Kader unter den sechs staerksten der Liga, dann ein Top-6-Bonus (15 % vom Gehalt). */
function kiErfolgsAngebot(gameState: GameState, teamId: string, playerId: string): { boni: ErfolgsBonus[]; faktor: number } | null {
  if (!erfolgsGehaltAktivFuer(gameState)) return null;
  const grund = getTeamControlSettings(gameState, teamId)?.controlMode ?? (gameState.teams.find((t) => t.teamId === teamId)?.humanControlled ? "manual" : "ai");
  const player = gameState.players.find((p) => p.id === playerId);
  if (grund !== "ai" || !player || persoenlichkeitVon(player).werte.EHR < 65 || staerkeRang(gameState, teamId) > 6) return null;
  const basis = erfolgsAnsichtFuer(gameState, teamId, playerId, []);
  if (!basis || !(basis.gehalt > 0)) return null;
  const boni: ErfolgsBonus[] = [{ ziel: "top6", betrag: Math.round(basis.gehalt * 15) / 100 }];
  const ansicht = erfolgsAnsichtFuer(gameState, teamId, playerId, boni);
  return ansicht ? { boni, faktor: ansicht.faktor } : null;
}

/**
 * KI_VERTRAGS_MASS am Saisonende (waehrend der Saison prueft der Verlaengerungslauf selbst und setzt den Spieler auf die Liste).
 * Nur KI-gefuehrte Teams; fuer Menschen aendert sich nichts.
 */
function kiUeberEinnahmenAmSaisonende(gameState: GameState, teamId: string, playerId: string, neuesGehalt: number): boolean {
  if (kiVertragsMassFuer(gameState) !== "neu" || istInSaisonModus(gameState)) return false;
  const einstellung = getTeamControlSettings(gameState, teamId);
  const grund = einstellung?.controlMode ?? (gameState.teams.find((t) => t.teamId === teamId)?.humanControlled ? "manual" : "ai");
  if (grund === "manual" && !(einstellung && isBereichDelegiert(einstellung, "transfers"))) return false;
  // Die Wichtigen nie hier: am Saisonende kann man sie nicht mehr verkaufen, sie gingen abloesefrei.
  if (istWichtig(gameState, teamId, playerId)) return false;
  return sprengtEinnahmen(gameState, { teamId, playerId, neuesGehalt, wichtig: false });
}

export function buildAiRenewalCashGate(input: {
  gameState: GameState;
  team: Team | null;
  teamId: string;
  currentSalary: number;
  renewalSalary: number | null;
  profile: TeamStrategyProfile | null;
  /** STAMM_HALTEN: mit Spieler prüft das Tor zusätzlich, ob sich sein Gehalt aus den festen Einnahmen trägt. */
  playerId?: string;
}) {
  const cash = input.team?.cash ?? 0;
  const salaryTotal = getTeamRosterSalaryTotal(input.gameState, input.teamId);
  const rosterCount = getTeamRosterCount(input.gameState, input.teamId);
  const playerMin = getTeamPlayerMin(input.gameState, input.teamId);
  // KEINE KADERGROESSEN-BREMSE (Stempel `verkaufSchwellen`, Chris 24.11.): die Lockerung des Kassen-Tors unter dem Minimum hielt einen
  // Spieler, den das Team sich nicht leisten kann, allein wegen der Kadergroesse. Mit Stempel entscheidet die Kasse; das Team kauft nach.
  const rosterUnderMin = rosterCount < playerMin && !ohneKadergroessenBremse(input.gameState);
  const bias = input.profile?.bias ?? null;
  const longContractPreference = bias?.longContractPreference ?? (input.profile?.longContractsBias === "high" ? 8 : input.profile?.longContractsBias === "low" ? 3 : 5);
  const riskTolerance = bias?.riskTolerance ?? (input.profile?.riskToleranceLevel === "high" ? 8 : input.profile?.riskToleranceLevel === "low" ? 3 : 5);
  const wageSensitivity = bias?.wageSensitivity ?? 5;
  const cashPriority = bias?.cashPriority ?? 5;
  const identity = input.gameState.teamIdentities.find((entry) => entry.teamId === input.teamId) ?? null;
  const identityFinances = identity?.finances ?? 5;
  const salaryFactorCurrent = readSeasonSalaryFactors(input.gameState)[0] ?? 1;
  const salaryIncrease = Math.max(0, (input.renewalSalary ?? input.currentSalary) - input.currentSalary);
  const baseReserve = 3 + salaryTotal * 0.08;
  const strategyReserve =
    longContractPreference * 0.9 +
    wageSensitivity * 0.55 +
    cashPriority * 0.6 +
    Math.max(0, 6 - riskTolerance) * 0.9 +
    Math.max(0, identityFinances - 5) * 0.45 +
    (salaryFactorCurrent < 1 ? (1 - salaryFactorCurrent) * 8 : 0);
  const requiredReserve = roundMoney(baseReserve + strategyReserve + salaryIncrease * 2) ?? 0;
  const effectiveReserve = rosterUnderMin ? Math.min(requiredReserve, Math.max(1, cash * 0.15)) : requiredReserve;
  const canRenew =
    (cash > 0 && cash >= effectiveReserve) ||
    (input.playerId != null && gehaltTraegtSich(input.gameState, input.teamId, input.playerId, input.renewalSalary ?? input.currentSalary));
  return {
    canRenew,
    cash,
    requiredReserve: effectiveReserve,
    salaryTotal: roundMoney(salaryTotal) ?? salaryTotal,
    warning: canRenew ? null : `ai_cash_buffer_required:${effectiveReserve.toFixed(1)}`,
    rosterUnderMin,
  };
}

/**
 * DAS SALARY-FACTOR-FENSTER — ein Leser fuer diese Datei, eine Quelle fuer den ganzen Baum.
 *
 * `getSeasonEconomyFactorWindow` ist die einzige Stelle, die das Fenster kennt; hier wird es nur
 * auf die nackten Faktoren (horizonIndex 0..4) heruntergebrochen. Kein zweiter Nachbau, kein
 * direkter Griff in `seasonState.seasonEconomyFactors`.
 */
function readSeasonSalaryFactors(gameState: GameState): number[] {
  return getSeasonEconomyFactorWindow({
    saveId: gameState.season.id,
    seasonId: gameState.season.id,
    seasonState: gameState.seasonState,
  })
    .slice()
    .sort((left, right) => left.horizonIndex - right.horizonIndex)
    .map((entry) => entry.factor);
}

/**
 * DIE FAKTOREN DER SAISONS, DIE DIESER VERTRAG BEZAHLT — Jahr 1 zuerst.
 *
 * Verlaengert wird in der Saisonende-Kette; das Faktor-Fenster rueckt erst in deren letztem Schritt
 * vor (`next_season_setup`). Jahr 1 des neuen Vertrags ist dann `horizonIndex 1`, nicht 0 — genau
 * dieselbe Verschiebung wie beim Apron (siehe `resolveApronDecisionSalaryFactor`). Laeuft die
 * Bewertung dagegen in einer bereits gestarteten Saison, ist Jahr 1 der Horizont 0.
 *
 * JAHRE JENSEITS DES FENSTERS bekommen das MITTEL DER BEKANNTEN Jahre — nicht den letzten Wert
 * fortgeschrieben und nicht abgeschnitten. Das Fenster traegt 5 Saisons, betroffen sind also nur
 * Laufzeiten ab 5 (am Abbild 9 von 262 mehrjaehrigen Vertraegen, 3,4 %). Das Mittel ist die
 * neutrale Fuellung: es verschiebt keine der beiden Haelften gegenueber der anderen und erfindet
 * damit kein Gefaelle. Den letzten Faktor fortzuschreiben waere die Behauptung, der Trend halte an
 * — genau das Raten, das `docs/APRON_UND_VERTRAGSFORMEN.md` (Abschnitt 5 B) ausschliesst.
 */
export function resolveContractTermSalaryFactors(gameState: GameState, contractLength: number): number[] {
  const window = readSeasonSalaryFactors(gameState);
  const offset = isBeforeSeasonEconomyFactorAdvance(gameState.gamePhase) ? 1 : 0;
  const laufzeit = Math.max(0, Math.round(contractLength));
  const bekannt = window.slice(offset, offset + laufzeit);
  if (bekannt.length === 0 || bekannt.length >= laufzeit) return bekannt;
  const mittel = bekannt.reduce((sum, value) => sum + value, 0) / bekannt.length;
  return [...bekannt, ...Array.from({ length: laufzeit - bekannt.length }, () => mittel)];
}

/**
 * SCHWELLE DER FORMWAHL — 0,15, hergeleitet in `docs/APRON_UND_VERTRAGSFORMEN.md` Abschnitt 5 A,
 * nicht geschaetzt. Drei gemessene Anker:
 *
 * 1. SIGNAL > VERSCHOBENES: der Wertungsanteil ist linear in f (Rang 1 = 82,7 · Rang 16 = 33,9 ·
 *    Rang 24 = 13,3 bei f=1). Bei |Δ|=0,15 betraegt die Einnahmendifferenz zwischen den
 *    Vertragsjahren 12,4 / 5,1 / 2,0 — die Form verschiebt dagegen nur 0,49–1,99 je Vertrag
 *    (mittleres Jahresgehalt mehrjaehriger Vertraege 6,65 bzw. 4,87 × 10/20/30 %). Bei 0,10 faellt
 *    der Swing eines Rang-24-Teams (1,3) UNTER das Verschobene — dort dreht man Vertraege fuer
 *    einen Effekt, der kleiner ist als die Drehung.
 * 2. AUSLOESEHAEUFIGKEIT (500 000 Ziehungen aus der echten Roll-Spanne 0,82–1,24):
 *    P(|Δ| ≥ T) = 58/59/43 % bei T=0,10 · 41/42/23 % bei T=0,15 · 28/28/11 % bei T=0,20
 *    (2/3/4 Jahre). Das Fenster ist LIGA-GLOBAL: feuert die Regel, feuert sie fuer alle 32 Teams
 *    zugleich. 0,10 uebersteuerte die Profile in der Mehrzahl aller Fenster (Monokultur), 0,20
 *    machte ausgerechnet die Laufzeit mit dem groessten Hebel (4 Jahre, ±30 %) fast taub (11 %).
 * 3. KOSTENSEITE: frueh gebundenes Geld kostet schlimmstenfalls den Kreditzins (7–20 %/Saison) auf
 *    die verschobene Summe, also ≤ 0,27/Saison — die Schwelle braucht keine Kostenmarge, nur
 *    Rauschabstand. Das echte Kostenrisiko faengt die Cash-Wache in `chooseAiRenewalContractShape`.
 *
 * Benannte Konstante, damit die Kontrollmessung nachjustieren kann, ohne den Code zu verstehen.
 * NICHT vertretbar sind < 0,10 (Anker 1 kippt fuer die halbe Liga) und > 0,20 (Anker 2).
 * Nachjustiert wird am Langlauf-A/B (Kreditzinsen, `ai_cash_buffer_required`-Blockaden), NICHT an
 * der Flip-Quote.
 */
export const AI_CONTRACT_SHAPE_FACTOR_GEFAELLE_SCHWELLE = 0.15;

/**
 * DAS GEFAELLE Δ = Mittel(ENDHAELFTE der Vertragsjahre) − Mittel(ANFANGSHAELFTE).
 * Positiv = die Einnahmen STEIGEN ueber die Laufzeit (→ spaeter zahlen), negativ = sie fallen
 * (→ frueh zahlen). Alle Vertragsjahre zaehlen VOLL, spaete Jahre werden NICHT abgewertet: die
 * Faktoren sind deterministisch vorausgewuerfelt, es gibt keine Unsicherheit, die eine Abwertung
 * rechtfertigte (anders als bei den Apron-LINIEN, die wirklich unbekannt sind).
 *
 * WARUM DIE HAELFTEN-STATISTIK UND NICHT „naechste Saison gegen den Rest": die naive Variante
 * verduennt einen spaeten Ausreisser. Am Messkoerper `1hf25q` (Vertragsjahre [0,87, 0,83, 0,91,
 * 1,24]) liefert sie Δ = −0,12 und damit das FALSCHE VORZEICHEN; die Haelften-Statistik zeigt den
 * 1,24-Jahrgang korrekt mit Δ = +0,22. Die Haelften passen ausserdem exakt zur Gewichtsrampe von
 * `buildShapeWeights` (linear, symmetrisch um die Laufzeitmitte).
 *
 * Bei ungerader Laufzeit gehoert das Mitteljahr zu KEINER Haelfte — die Rampe bewegt es kaum
 * (Gewicht ≈ 1), und es wuerde beide Mittelwerte nur gleichsinnig verschieben.
 */
function resolveSalaryFactorGefaelle(factors: readonly number[]): number {
  if (factors.length < 2) return 0;
  const half = Math.floor(factors.length / 2);
  const anfang = factors.slice(0, half);
  const ende = factors.slice(factors.length - half);
  const mittel = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
  // Auf 6 Stellen runden: die Faktoren tragen zwei Nachkommastellen, alles darunter ist
  // Binaerbruch-Rauschen. Ohne das Runden entscheidet an der Schwelle die Reihenfolge der
  // Subtraktion (1 − 1,15 = −0,14999999999999991) darueber, ob die Regel greift.
  return Math.round((mittel(ende) - mittel(anfang)) * 1e6) / 1e6;
}

/**
 * DIE VERTRAGSFORM EINER KI-VERLAENGERUNG.
 *
 * DIE APRON HAT HIER NICHTS ZU SUCHEN — nachgemessen, nicht vermutet: die Apron bemisst das
 * GEGLAETTETE Formel-Gehalt (`contract.expectedSalary`, siehe Kopfkommentar von
 * `lib/season/apron-service.ts`), nicht die Jahreszahlung. Ein Experiment am Spielstand hat die
 * zehn mehrjaehrigen Vertraege des groessten Zahlers auf `front_loaded` gestellt: die echte
 * Jahr-1-Gehaltssumme stieg um 10,5, die Apron-Abgabe aenderte sich um EXAKT 0,00. Wer hier eine
 * Regel „Form gegen die Apron" einbaut, baut eine Regel ohne Wirkung — und bricht die
 * Anti-Gaming-Entscheidung, die genau das verhindern soll. Ein Waechter-Test haelt die 0,00 fest.
 *
 * WAS DIE FORM WIRKLICH BEWEGT, IST CASH-TIMING. Gehaltszahlungen skalieren NICHT mit dem Salary
 * Factor (es gibt keinen `salaryFactor` in `lib/player-formulas/`, abgebucht wird die nominale
 * Schedule-Summe), die EINNAHMEN aber schon (Wertungstopf = 1133 × f, im Ligamittel rund ±12 je
 * Team zwischen f=0,83 und f=1,19). Faellt das Fenster ueber die Laufzeit, ist frueh zahlen
 * guenstiger; steigt es, spaeter. Die Form verschiebt real 10/20/30 % des Jahresgehalts bei 2/3/4
 * Jahren Laufzeit.
 *
 * RANGFOLGE: KASSENKLEMME > FAKTOR > PROFIL — entschieden und begruendet in
 * `docs/APRON_UND_VERTRAGSFORMEN.md` Abschnitt 5 C, nicht nach Gefuehl gereiht.
 *   1. `tightNow && cashPreservationProfile → back_loaded` bleibt die ERSTE Regel: eine erzwungene
 *      Kreditaufnahme kostet 7–20 %/Saison auf die GESAMTE Luecke und ein gerissenes Cash-Gate
 *      blockiert die Verlaengerung ganz (`ai_cash_buffer_required`) — das schlaegt jeden
 *      Ausrichtungsgewinn von ≤ ~2 je Vertrag.
 *   2. DANN der Faktor — und der UEBERSTIMMT die Profil-Neigungen. `cashPriority`,
 *      `wageSensitivity`, `long-`/`shortContractPreference` und `sellForProfitAggression` sind
 *      Geschmack ohne Informationsgehalt ueber die Zukunft; das Faktor-Fenster ist bekannte
 *      Arithmetik. `front_loaded` nur mit der BESTEHENDEN Cash-Wache `cash ≥ requiredReserve + 10`
 *      (dieselbe Schwelle wie die `wageSensitivity ≥ 8`-Regel darunter — bewusst keine zweite
 *      erfundene Zahl); `back_loaded` braucht keine, es entlastet das erste Jahr.
 *   3. Erst danach die vier Profil-Regeln, dann `balanced`.
 *
 * DASS DARAUS KEINE MONOKULTUR WIRD, sichern drei gemessene Dinge: die Schwelle schweigt in rund
 * 60 % der Fenster (Anker 2 an der Konstante oben), die Cash-Wache trennt die Teams nach ihrer
 * echten Kassenlage, und Einjahresvertraege (124/340 bzw. 297/343 am Abbild) haben nie eine Form.
 * GRENZE DER REGEL, offen benannt: sie richtet sich nach dem LIGA-Wetter; der teamindividuelle
 * Rangverlauf (Wertungsanteil Rang 1 = 82,7 gegen Rang 24 = 13,3) bleibt aussen vor — ihn
 * vorherzusagen waere Raterei.
 *
 * Exportiert, weil die Regel sonst nur beim Saisonwechsel liefe und von keinem Test beruehrt wuerde
 * — genau die Fehlerklasse, die im Apron-Horizont schon einmal zugeschlagen hat.
 *
 * NACHGETRAGEN (PR #508): DER MIX-RIEGEL ALS LETZTE INSTANZ — und NUR er.
 * Chris' Vorgabe: „es sollen ja nicht alle top teams dann nur back loaded nehmen […] dann hast du
 * irgendwann nen sehr teuren gehaltspeak das muss auch vermieden werden, der mix machts." Der
 * Kopfkommentar oben argumentiert, dass keine Monokultur ENTSTEHT (Schwelle schweigt in ~60 % der
 * Fenster, Cash-Wache trennt, Einjahresvertraege formlos) — das ist eine Begruendung, kein Riegel.
 * Chris hat ausdruecklich einen Riegel verlangt, also steht hier einer: hat ein Team schon die
 * Haelfte seiner mindestens vier Mehrjahresvertraege back-loaded, wird der naechste ausgeglichen.
 *
 * DIE APRON-REGEL AUS #508 LAEUFT HIER BEWUSST NICHT MIT. Der Kopfkommentar oben entscheidet
 * begruendet und gemessen, dass die Apron in dieser Wahl nichts zu suchen hat; diese Entscheidung
 * ist juenger als #508 und wird hier nicht still ueberstimmt. Auf den KAUFWEGEN greift sie weiter
 * (`contract-negotiation-preview.ts`), dort spricht der Kommentar oben nicht. Ob sie auch bei
 * Verlaengerungen gelten soll, ist eine Entscheidung fuer Chris und in der Triage-Quittung notiert.
 */
export function chooseAiRenewalContractShape(input: {
  team: Team | null;
  entry: RosterEntry;
  recommendedLength: number;
  renewalSalary: number | null;
  cashGate: ReturnType<typeof buildAiRenewalCashGate>;
  profile: TeamStrategyProfile | null;
  /** Faktoren der Saisons, die dieser Vertrag bezahlt (Jahr 1 zuerst). Fehlt/zu kurz = keine Vorausschau. */
  termSalaryFactors?: readonly number[];
  /** Bisheriger Vertragsmix des Teams. Fehlt = kein Riegel, Verhalten unveraendert. */
  shapeContext?: ContractShapeTeamContext | null;
}): ContractShape {
  if (input.recommendedLength <= 1) return "balanced";

  const bias = input.profile?.bias ?? null;
  const cash = input.team?.cash ?? 0;
  const salaryIncrease = Math.max(0, (input.renewalSalary ?? input.entry.salary ?? 0) - (input.entry.salary ?? 0));
  const cashPriority = bias?.cashPriority ?? 5;
  const wageSensitivity = bias?.wageSensitivity ?? 5;
  const longContractPreference =
    bias?.longContractPreference ??
    (input.profile?.longContractsBias === "high" ? 8 : input.profile?.longContractsBias === "low" ? 3 : 5);
  const shortContractPreference =
    bias?.shortContractPreference ??
    (input.profile?.shortContractsBias === "high" ? 8 : input.profile?.shortContractsBias === "low" ? 3 : 5);
  const sellForProfitAggression = bias?.sellForProfitAggression ?? 5;

  const tightNow = cash < input.cashGate.requiredReserve + Math.max(6, salaryIncrease * 2);
  const strongCashBuffer = cash >= input.cashGate.requiredReserve + Math.max(18, (input.cashGate.salaryTotal ?? 0) * 0.35);
  const futureReliefProfile = wageSensitivity >= 7 || longContractPreference >= 7 || sellForProfitAggression >= 7;
  const cashPreservationProfile = cashPriority >= 7 || shortContractPreference >= 7;

  // 1. Kassenklemme — unveraendert die erste Regel.
  if (tightNow && cashPreservationProfile) return "back_loaded";

  // 2. Konjunktur-Vorausschau. Steht VOR den Profil-Regeln und uebersteuert sie (Kopfkommentar,
  //    Rangfolge 2). Ohne nennenswertes Gefaelle schweigt sie und laesst die Profile entscheiden.
  const gefaelle = resolveSalaryFactorGefaelle(input.termSalaryFactors ?? []);
  if (gefaelle >= AI_CONTRACT_SHAPE_FACTOR_GEFAELLE_SCHWELLE) {
    // Auch die Faktor-Regel laeuft durch den Mix-Riegel: die Abnahme von #507 stellte 14 von 216
    // Vertraegen auf back_loaded — genau die Haeufung, die Chris begrenzt sehen wollte.
    return wendeLiquiditaetUndMixAn({
      form: "back_loaded",
      laufzeit: input.recommendedLength,
      // Der Kassen-Riegel greift hier nicht (er bremst nur front_loaded), steht aber der
      // Vollstaendigkeit halber mit dabei: alle drei Formwaehler geben dieselben Angaben.
      kassenstand: cash,
      gehaltsbergQuote: input.shapeContext?.gehaltsbergQuote,
    }).form;
  }
  if (gefaelle <= -AI_CONTRACT_SHAPE_FACTOR_GEFAELLE_SCHWELLE && cash >= input.cashGate.requiredReserve + 10) {
    return "front_loaded";
  }

  // 3. Profil-Neigungen.
  const ausRangfolge: ContractShape =
    strongCashBuffer && futureReliefProfile
      ? "front_loaded"
      : cashPriority >= 8 && !strongCashBuffer
        ? "back_loaded"
        : wageSensitivity >= 8 && cash >= input.cashGate.requiredReserve + 10
          ? "front_loaded"
          : "balanced";

  // 4. Mix-Riegel als letzte Instanz. Er VERSCHIEBT nur nach `balanced` und erzeugt nie
  //    `back_loaded` — die Rangfolge oben bleibt in jeder anderen Hinsicht unangetastet.
  return wendeLiquiditaetUndMixAn({
    form: ausRangfolge,
    laufzeit: input.recommendedLength,
    // NEU mit der Umstellung auf den Kassenstand: die Verlaengerung kannte den Riegel bisher gar
    // nicht (sie uebergab nur den Gehaltsberg) und konnte deshalb front_loaded verlaengern,
    // waehrend das Konto leer war. Der groesste Vertragsstrom ueberhaupt — 121 von 176
    // KI-Verlaengerungen in Saison 2 sind mehrjaehrig.
    kassenstand: cash,
    gehaltsbergQuote: input.shapeContext?.gehaltsbergQuote,
  }).form;
}

function buildToken(input: {
  saveId: string;
  seasonId: string;
  scope: string;
  payload: string;
}) {
  return createHash("sha256")
    .update([input.saveId, input.seasonId, input.scope, input.payload].join(":"))
    .digest("hex");
}

function buildSeasonEndContractToken(save: PersistedSaveGame) {
  const payload = save.gameState.rosters
    .map((entry) => `${entry.id}:${entry.teamId}:${entry.playerId}:${entry.contractLength}:${entry.salary}`)
    .sort()
    .join("|");
  return buildToken({
    saveId: save.saveId,
    seasonId: save.gameState.season.id,
    scope: "season_end_contract_tick",
    payload,
  });
}

function getTeamRosterPlayers(gameState: GameState, teamId: string) {
  const playerIds = new Set(gameState.rosters.filter((entry) => entry.teamId === teamId).map((entry) => entry.playerId));
  return gameState.players.filter((player) => playerIds.has(player.id));
}

/**
 * EIN VERTRAGSENDE IST EIN VERKAUF — und wird deshalb genauso bepreist.
 *
 * CHRIS' ENTSCHEIDUNG: „ja gleicher abschlag wie beim verkauf -> du musst es so sehen dass
 * contract exits im grunde nichts anderes als ein verkauf sind bei uns im spiel."
 *
 * WAS VORHER WAR: diese Funktion nahm den ROHEN Breakdown. Der Verkaufsweg schickt ihn dagegen
 * durch `applySellPricingPolicyToBreakdown` — Saisonstart-Abschlag x Timing x Kaderdruck x
 * Team-Fit. Damit buchte ein auslaufender oder aufgeloester Vertrag dem Team einen Erloes gut, den
 * derselbe Spieler ueber den Transfermarkt nie gebracht haette. Nicht nur eine Anzeige daneben:
 * `buildContractExitValue` speist die tatsaechliche Gutschrift (Aufrufer in dieser Datei) UND den
 * Eintrag in der Transferhistorie.
 *
 * DER BELEG STAMMT AUS DER GEGENRICHTUNG: Lava Golem wurde am Live-Spielstand zwoelf Minuten nach
 * Chris' Meldung ueber den Markt verkauft, die Historie zeigt `fee 28.09` — waehrend der rohe
 * Breakdown 29,48 sagt. Verhaeltnis 0,9528, exakt die Policy. Ueber den ganzen Kader desselben
 * Spielstands gemessen wichen ROH und BEREINIGT bei 336 von 336 Vertraegen voneinander ab, im
 * Mittel 1,78, groesste Differenz 11,52 — durchweg zugunsten des Teams.
 *
 * DIE ANZEIGE WAR DIE ERSTE HAELFTE, das hier ist die zweite. `contract-negotiation-preview.ts`
 * hat die Auslauf-TABELLE bereits auf die Policy gezogen; blieb die BUCHUNG roh, zeigte die
 * Oberflaeche ab sofort die richtige Zahl und schriebe die falsche gut. Beide Seiten rufen jetzt
 * dieselbe Stufe mit derselben Kaderdruck-Regel.
 *
 * `marketValueAtExit` BLEIBT ROH — bewusst, und aus demselben Grund wie in der Anzeige: das ist
 * der Vergleichsmassstab. Verschoebe er sich mit, waere die ausgewiesene Differenz wieder eine
 * andere Zahl als die, die der Spieler sieht.
 */
export function buildContractExitValue(gameState: GameState, player: Player | null, entry: RosterEntry | null): ContractExitValue {
  const economy = resolvePlayerEconomyContract({ player, rosterEntry: entry });
  const rohBreakdown = buildTransfermarktSaleFactorBreakdown(gameState, player, entry);
  const rosterCount = entry
    ? gameState.rosters.filter((kadereintrag) => kadereintrag.teamId === entry.teamId).length
    : 0;
  const saleFactorBreakdown = entry
    ? applySellPricingPolicyToBreakdown({
        gameState,
        teamId: entry.teamId,
        player,
        rosterEntry: entry,
        baseBreakdown: rohBreakdown,
        // Wie im Verkaufsweg: der Kaderdruck-Malus liest die Groesse NACH diesem Abgang, sonst
        // bewertete er einen Kader, den es danach nicht mehr gibt.
        rosterAfter: Math.max(0, rosterCount - 1),
      }).breakdown
    : rohBreakdown;
  // GELD_KREISLAUF (W1): Vertragsende ist abloesefrei, nur der erste Draft-Vertrag bringt noch seinen Wert.
  const exitValue = vertragsendeBringtAbloese(gameState, entry) ? roundMoney(saleFactorBreakdown.salePrice ?? economy.marketValue) : 0;
  // AUSDRUECKLICH vom ROHEN Breakdown: der Vergleichsmassstab darf sich nicht mitverschieben.
  // Die Policy laesst `baseMarketValue` heute ohnehin unberuehrt — hier steht es trotzdem
  // explizit, damit die Absicht im Code steht und nicht in einer Annahme ueber fremden Code.
  const marketValueAtExit = roundMoney(rohBreakdown.baseMarketValue ?? economy.marketValue);
  const purchasePrice = roundMoney(normalizeVisibleRosterMoney(entry?.purchasePrice, economy.purchasePrice));
  const profitLoss =
    exitValue != null && purchasePrice != null
      ? roundMoney(Math.abs(exitValue - purchasePrice) < 0.005 ? 0 : exitValue - purchasePrice)
      : null;
  return {
    exitValue,
    saleFactor: saleFactorBreakdown.saleFactor,
    marketValueAtExit,
    purchasePrice,
    profitLoss,
  };
}

function buildContractExitTransferHistory(input: {
  gameState: GameState;
  entry: RosterEntry;
  player: Player | null;
  exit: ContractExitValue;
  source: ContractEventRecord["source"];
}): TransferHistoryEntry {
  return mitAbgangsGrund(input.gameState, {
    id: `contract-exit:${input.gameState.season.id}:${input.entry.teamId}:${input.entry.playerId}:${randomUUID()}`,
    playerId: input.entry.playerId,
    playerName: input.player?.name,
    seasonId: input.gameState.season.id,
    seasonLabel: getCanonicalSeasonLabel({
      seasonId: input.gameState.season.id,
      seasonName: input.gameState.season.name,
    }),
    matchdayId: input.gameState.matchdayState.matchdayId ?? null,
    phase: "contract_renewal",
    source: input.source,
    transferType: "contract_exit",
    fromTeamId: input.entry.teamId,
    toTeamId: null,
    fee: input.exit.exitValue ?? 0,
    salary: roundMoney(input.entry.salary) ?? 0,
    marketValue: input.exit.marketValueAtExit ?? input.exit.exitValue ?? 0,
    remainingContractLength: 0,
    happenedAt: new Date().toISOString(),
  });
}

function buildNegotiationPreviewForRoster(input: {
  save: PersistedSaveGame;
  team: Team | null;
  player: Player | null;
  rosterEntry: RosterEntry;
  contractLength: number;
  offeredSalary: number | null;
  contractShape?: ContractShape;
  salaryDemandFactor?: number | null;
  fruehBoden?: number | null;
  genannteForderungGehalt?: number | null;
  wuensche?: WunschKontext | null;
}) {
  const gameState = input.save.gameState;
  const teamIdentity = gameState.teamIdentities.find((identity) => identity.teamId === input.rosterEntry.teamId) ?? null;
  const teamStrategyProfile = getTeamStrategyProfile(gameState, input.rosterEntry.teamId);
  const pokerHaltung = gehaltsPokerHaltung(gameState, input.player);
  return buildContractNegotiationPreview({
    gehaltsPoker: pokerHaltung ? { haltung: pokerHaltung } : null,
    // LAUFZEIT-FORDERUNG (28.11.): dasselbe Fenster fuer Mensch und KI (`laufzeitFensterFuer`), `null` ohne Stempel.
    laufzeitFenster: laufzeitFensterFuer(gameState, input.player, { profil: teamStrategyProfile, rosterEntry: input.rosterEntry }),
    // GEHALTSKURVE (L1): eine Verlaengerung ist ein neuer Vertrag und fragt dieselbe Rechenstelle; 1 solange der Stempel alt ist.
    // GEHAELTER MIT MASS (Teil `gehaltsmass`): in mageren Zeiten folgt auch die Verlaengerung der Konjunktur.
    gehaltskurveFaktor: gehaltskurveFaktorFuer(gameState, input.player) * verlaengerungsKonjunkturFuer(gameState),
    // FORDERUNGS-AUFSCHLAEGE (V4) und LEISTUNG (L2, nur Verlaengerung): dieselbe Rechenstelle fuer Mensch und KI; `null` solange alt.
    forderungAufschlag: forderungAufschlagEingabeFuer(gameState, input.player, {
      teamId: input.rosterEntry.teamId,
      marketingTeamId: input.rosterEntry.teamId,
      verlaengerungLeistungsFaktor:
        input.player && verlaengerungLeistungAktivFuer(gameState) ? bracketLeistungsFaktor(gameState, input.player, input.rosterEntry) : undefined,
    }),
    saveId: input.save.saveId,
    seasonId: gameState.season.id,
    teamId: input.rosterEntry.teamId,
    team: input.team,
    teamIdentity,
    teamStrategyProfile,
    player: input.player,
    rosterEntry: input.rosterEntry,
    rosterPlayers: getTeamRosterPlayers(gameState, input.rosterEntry.teamId),
    contractLength: input.contractLength,
    contractShape: input.contractShape ?? "balanced",
    offeredSalary: input.offeredSalary,
    salaryDemandFactor: input.salaryDemandFactor ?? null,
    fruehBoden: input.fruehBoden ?? null,
    genannteForderungGehalt: input.genannteForderungGehalt ?? null,
    laufzeitNachlass: laufzeitNachlassFuer(gameState),
    schmerzgrenze: schmerzgrenzeFuer(gameState, input.player, input.rosterEntry),
    priorBadExperience: freigabeZurueckgenommen(gameState, input.rosterEntry),
    // GEHALTSNACHLASS (24.12.): wer gern bleibt, gibt nach; beim KI-Klub direkt in der Forderung.
    gehaltsNachlass: gehaltsNachlassKontext(gameState, input.rosterEntry.teamId, { verlaengerung: true }),
    wuensche: input.wuensche ?? null,
    ...planBeschriftungsBasis(gameState),
  });
}

function buildPreviewRow(input: {
  save: PersistedSaveGame;
  entry: RosterEntry;
  player: Player | null;
  team: Team | null;
  rating: PlayerRatingContractRow | null;
}): ContractRenewalPreviewRow {
  const { save, entry, player, rating } = input;
  // FINANZEN JE SPIELTAG (22.11.): die Kassenwache urteilt nach der Kasse VOR den Spieltagsbuchungen (wie der Vorstand), damit
  // die niedrigere Zwischenkasse das Verlaengerungsverhalten nicht verzerrt. Gebucht wird weiter von der echten Kasse.
  const team: Team | null = input.team
    ? { ...input.team, cash: kasseVorSpieltagsbuchungen(save.gameState, input.team.teamId, input.team.cash) }
    : input.team;
  const teamSettings = getTeamControlSettings(save.gameState, entry.teamId);
  const grundModus = teamSettings?.controlMode ?? (team?.humanControlled ? "manual" : "ai");
  // VERLÄNGERN ODER FREIGEBEN (Chris 19.11., lib/contracts/vertragsentscheidung.ts): hat ein Mensch „Käufe, Verkäufe und Verträge“
  // an die KI delegiert (Voll KI), entscheidet die KI über seine auslaufenden Verträge — mit derselben Logik wie für KI-Teams.
  // Ohne Delegation bleibt es eine Entscheidung des Menschen (`manual_decision`), die den Saisonwechsel sperrt, bis sie fällt.
  const controlMode = grundModus === "manual" && teamSettings && isBereichDelegiert(teamSettings, "transfers") ? "ai" : grundModus;
  const tick = statusAfterSeasonTick(save.gameState, entry);
  const statusBeforeTick = normalizeRosterContractStatus(entry);
  const teamStrategyProfile = getTeamStrategyProfile(save.gameState, entry.teamId);
  const gmArchetype = getTeamGeneralManager(save.gameState, entry.teamId)?.profile?.archetype ?? null;
  let recommendedLength = getRecommendedLength(entry, player, rating, team, teamStrategyProfile, gmArchetype, mvsRangGrenzeFuer(save.gameState, 40));
  if (tick.nextStatus !== "out_of_contract") {
    const marketValue = player ? resolvePlayerEconomyContract({ player, rosterEntry: entry }).marketValue : null;
    return {
      rowId: entry.id,
      teamId: entry.teamId,
      teamName: team?.name ?? entry.teamId,
      playerId: entry.playerId,
      playerName: player?.name ?? entry.playerId,
      controlMode,
      currentSalary: roundMoney(entry.salary) ?? 0,
      currentLength: normalizeLength(entry.contractLength),
      statusBeforeTick,
      statusAfterTick: tick.nextStatus,
      lengthAfterTick: tick.nextLength,
      renewalSalaryPreview: null,
      renewalSalaryBeforeMorale: null,
      morale: null,
      exitValue: null,
      saleFactor: null,
      marketValueAtExit: null,
      purchasePrice: null,
      profitLoss: null,
      recommendedLength,
      recommendedContractShape: "balanced",
      recommendedAction: "no_action",
      renewalBlockReason: null,
      canRenewEffective: true,
      decisionReason: null,
      marketValue: roundMoney(marketValue),
      ovr: rating?.ovrNormalized ?? null,
      mvs: rating?.mvs ?? null,
      pps: rating?.ppsSeason ?? null,
      xpAvailable: null, // XP-System abgeschafft: kein currentXP-Read mehr (Feld deprecated, immer null).
      teamFit: null,
      warnings: [],
      blockingReasons: [],
    };
  }
  /**
   * VERTRAGSWERT (Stempel `vertragsPlan`, Chris 25.11., lib/contracts/vertragswert.ts): die Laufzeit der Verlaengerung kommt aus W
   * (Laufzeit 1-5 je Form, Jahresgehalt aus der bestehenden Rabatt-/Wunschlogik, Erwartung besser/gleich/schlechter, Formkarte), danach
   * die Moral-Grenze und das Gelaender „Vertragsenden staffeln“. Keine Grenze nach Rang oder Rolle. Diese Zeile entsteht nur fuer
   * auslaufende Vertraege; das vorzeitige Verlaengern der KI steht in `ki-frueh-verlaengerung.ts`.
   */
  let vertragswertKontext: VertragswertSpielerKontext | null = null;
  let vertragswertWahl: LaufzeitWahl | null = null;
  // LAUFZEIT-FORDERUNG (28.11.): die KI bietet nur Laufzeiten an, die der Spieler unterschreibt, und zahlt den Aufschlag fuer eine
  // Abweichung (dieselbe Rechnung wie die Verhandlung des Menschen). `null` ohne Stempel.
  const laufzeitFenster = player ? laufzeitFensterFuer(save.gameState, player, { profil: teamStrategyProfile, rosterEntry: entry }) : null;
  // LAUFZEIT-PLAN (Stempel `laufzeitPlan`, Chris 22.12.): der KI-Klub waehlt die Laenge nach Rolle und Alter und verteilt die Vertragsenden; Kasse, Moral und Forderung bleiben.
  const laufzeitPlan = controlMode === "ai" ? kiLaufzeitPlanFuerVerlaengerung(save.gameState, entry.teamId, entry.playerId) : null;
  if (!vertragsPlanAktiv(save.gameState)) {
    if (laufzeitPlan) {
      const annehmbar = annehmbareLaufzeiten(laufzeitFenster);
      const erlaubt = annehmbar.length > 0 ? annehmbar : [1, 2, 3, 4, 5];
      recommendedLength = waehleStaffelLaufzeit(bandInReichweite(save.gameState, laufzeitPlan.band, erlaubt), laufzeitPlan.enden, erlaubt);
    }
    recommendedLength = naechsteAnnehmbareLaufzeit(laufzeitFenster, recommendedLength) ?? recommendedLength;
  }
  if (player && vertragsPlanAktiv(save.gameState)) {
    // Gelaender „Kasse eng“ (Konzept Abschnitt 7): hoechstens 2 Jahre.
    // VERLAENGERUNG-PLAN: mitten in der Saison zaehlt die laufende mit, darum dort eine Saison mehr (sonst waere „Kasse eng“ nur eine kommende Saison).
    const laufendMit = verlaengerungPlanAktivFuer(save.gameState) && istInSaisonModus(save.gameState) ? 1 : 0;
    const maxVerlaengerung = kasseEngFuerVerlaengerung(save.gameState, entry.teamId, team?.cash ?? null) ? 2 + laufendMit : 5;
    vertragswertKontext = vertragswertSpieler(save.gameState, entry.teamId, player, {
      leistungsFaktor: bracketLeistungsFaktor(save.gameState, player, entry),
      bekannt: true,
    });
    vertragswertWahl = waehleLaufzeit({
      spieler: vertragswertKontext.spieler,
      gehaltFuer: angebotsGehaltFuer({
        player,
        basisGehalt: Math.max(0, player.salaryDemand ?? player.displaySalary ?? entry.salary ?? 0) * gehaltskurveFaktorFuer(save.gameState, player),
        profil: teamStrategyProfile,
        laufzeitFenster,
        laufzeitNachlass: laufzeitNachlassFuer(save.gameState),
      }),
      handel: vertragswertKontext.charakter.handel,
      laufzeiten: (() => {
        const erlaubt = [1, 2, 3, 4, 5].filter((l) => l <= maxVerlaengerung);
        const annehmbar = annehmbareLaufzeiten(laufzeitFenster, erlaubt);
        // Keine erlaubte Laufzeit unterschreibt er (z. B. Kasse eng, er will mindestens 4): W rechnet trotzdem, die Absage folgt unten.
        return annehmbar.length > 0 ? annehmbar : erlaubt;
      })(),
      wunschFenster: wunschFensterVon(buildPlayerContractPreference(player, teamStrategyProfile)),
    });
    const angeboten = vertragswertWahl.angebote.map((a) => a.laufzeit);
    recommendedLength = laufzeitPlan
      ? waehleStaffelLaufzeit(bandInReichweite(save.gameState, laufzeitPlan.band, angeboten), laufzeitPlan.enden, angeboten)
      : staffleVertragsende({
          laufzeit: vertragswertWahl.beste.laufzeit,
          ...staffelKontext(save.gameState, entry.teamId, entry.playerId),
          erlaubt: (l) => l <= maxVerlaengerung && annehmbareLaufzeiten(laufzeitFenster, [l]).length === 1,
        });
  }
  // WÜNSCHE (29.12.): die KI kommt seinem Wunsch nach frühem Geld entgegen, wenn die Kasse es trägt; Laufzeit und Zusagen zählen von selbst.
  const praeferenz = player ? buildPlayerContractPreference(player, teamStrategyProfile) : null;
  const wunschForm =
    controlMode === "ai" && praeferenz
      ? kiWunschForm(save.gameState, entry.teamId, player, entry, { kasse: eigeneKasse(save.gameState, entry.teamId), idealLength: praeferenz.idealLength, shapePreference: praeferenz.shapePreference })
      : null;
  const wunschKontext = player ? wunschKontextFuer(save.gameState, entry.teamId, player, entry, null) : null;
  const vorschauDaten = { save, team, player, rosterEntry: entry, offeredSalary: null, contractShape: wunschForm ?? undefined, wuensche: wunschKontext };
  let negotiationPreview = buildNegotiationPreviewForRoster({ ...vorschauDaten, contractLength: recommendedLength });
  const moraleVorab = vertragswertKontext && player
    ? assessPlayerMorale({ gameState: save.gameState, playerId: player.id, teamId: entry.teamId, renewalSalaryPreview: negotiationPreview.wuensche?.heute ?? negotiationPreview.expectedSalary })
    : null;
  if (vertragswertKontext && moraleVorab?.moraleContractLengthLimit != null && recommendedLength > moraleVorab.moraleContractLengthLimit) {
    // Moral begrenzt die Laufzeit (bestehende Regel): Angebot fuer die erlaubte Laufzeit neu bauen.
    recommendedLength = Math.max(1, moraleVorab.moraleContractLengthLimit);
    negotiationPreview = buildNegotiationPreviewForRoster({ ...vorschauDaten, contractLength: recommendedLength });
  }
  const morale = player
    ? assessPlayerMorale({
        gameState: save.gameState,
        playerId: player.id,
        teamId: entry.teamId,
        renewalSalaryPreview: negotiationPreview.wuensche?.heute ?? negotiationPreview.expectedSalary,
      })
    : null;
  // Phase B: a motivated (high-morale) / loyal player accepts a further discount for the SECURITY of a
  // longer commitment — the longer the offered contract, the more salary they'll give up, scaled by how
  // content they are and the club's loyalty culture. Gives teams a real lever: bind willing players LONG
  // AND cheaper (deine „motivierte Spieler akzeptieren weniger Gehalt für Sicherheit"-Idee). Only kicks in
  // above 2 years and is capped, so it never turns into a fire-sale of wages.
  // GEHALTS_POKER: wer pokert, gibt weder Stimmungs- noch Treue-Nachlass; die KI steigt ab GEHALTS_POKER.kiAusstiegAb aus.
  const pokert = negotiationPreview.gehaltsPoker ?? null;
  const ohneRabatt = morale && morale.moraleSalaryModifier < 1 ? { ...morale, moraleSalaryModifier: 1 } : morale;
  const moraleSalaryBase = applyMoraleToSalary(negotiationPreview.expectedSalary, pokert ? ohneRabatt : morale);
  // LAUFZEIT-PLAN: der Treue-Nachlass bleibt klein, zusammen mit dem Laufzeit-Nachlass hoechstens rund 8 %.
  const treueNachlass = pokert ? 0 : resolveLengthSecurityDiscount(morale, recommendedLength, teamStrategyProfile);
  const lengthSecurityDiscount = laufzeitNachlassFuer(save.gameState) ? Math.min(LAUFZEIT_PLAN.TREUE_NACHLASS_MAX, treueNachlass) : treueNachlass;
  const nachNachlass =
    moraleSalaryBase != null && lengthSecurityDiscount > 0
      ? roundMoney(moraleSalaryBase * (1 - lengthSecurityDiscount)) ?? moraleSalaryBase
      : moraleSalaryBase;
  // SCHMERZGRENZE: Moral und Treue-Nachlass druecken nicht darunter.
  const boden = schmerzgrenzeFuer(save.gameState, player, entry);
  const moraleAdjustedRenewalSalary = boden && nachNachlass != null ? Math.max(nachNachlass, boden.gehalt) : nachNachlass;
  const marketValue = player ? resolvePlayerEconomyContract({ player, rosterEntry: entry }).marketValue : null;
  const exit = buildContractExitValue(save.gameState, player, entry);
  const renewalCashGate = buildAiRenewalCashGate({
    gameState: save.gameState,
    team,
    teamId: entry.teamId,
    currentSalary: entry.salary,
    renewalSalary: moraleAdjustedRenewalSalary,
    profile: teamStrategyProfile,
    playerId: entry.playerId,
  });
  const recommendedContractShape = wunschForm
    ? wunschForm
    : vertragswertWahl && controlMode === "ai"
      ? wendeLiquiditaetUndMixAn({
          form: (vertragswertWahl.angebote.find((a) => a.laufzeit === recommendedLength) ?? vertragswertWahl.beste).form,
          laufzeit: recommendedLength,
          ...getContractShapeTeamContext(save.gameState, entry.teamId),
        }).form
      : controlMode === "ai"
      ? chooseAiRenewalContractShape({
          team,
          entry,
          recommendedLength,
          renewalSalary: moraleAdjustedRenewalSalary,
          cashGate: renewalCashGate,
          profile: teamStrategyProfile,
          termSalaryFactors: resolveContractTermSalaryFactors(save.gameState, recommendedLength),
          shapeContext: getContractShapeTeamContext(save.gameState, entry.teamId),
        })
      : "balanced";
  const marketValueForBad =
    rating?.marketValue ??
    player?.displayMarketValue ??
    player?.marketValue ??
    entry.currentValue ??
    0;
  const ratingValueForBad = resolveContractRatingValue(rating, player);
  const salaryAfterRenewalForBad = moraleAdjustedRenewalSalary ?? entry.salary ?? 0;
  const salaryToMarketRatioForBad = marketValueForBad > 0 ? salaryAfterRenewalForBad / marketValueForBad : 1;
  const badValueContract =
    marketValueForBad > 0 && salaryToMarketRatioForBad > 0.42 && ratingValueForBad < 65;
  const rosterTargets = deriveRosterTargets(team, save.gameState.teamIdentities.find((row) => row.teamId === entry.teamId));
  const rosterAfterRelease = save.gameState.rosters.filter(
    (roster) => roster.teamId === entry.teamId && roster.playerId !== entry.playerId,
  ).length;
  // Stempel `verkaufSchwellen`: fuer die KI haelt die Kadergroesse keinen Spieler (kein Mindestkader-Risiko, keine Halte-Signale).
  const ohneKadergroesse = controlMode === "ai" && ohneKadergroessenBremse(save.gameState);
  // Stempel `vertragsendeOhneGeld`: wer auslaeuft, bringt nichts, egal ob verlaengert wird oder nicht. Der Kaufpreis ist dann kein „Verlust beim Gehenlassen“,
  // den eine Verlaengerung vermeidet (sonst hebelt die Scheinrechnung die Kassen-Sperre aus).
  const verlustBeimGehen = vertragsendeOhneGeldAktivFuer(save.gameState)
    ? { exitProfitLoss: null, exitPurchasePrice: null }
    : { exitProfitLoss: exit.profitLoss, exitPurchasePrice: exit.purchasePrice };
  const renewalTco = resolveContractRenewalTco({
    ...verlustBeimGehen,
    exitValue: exit.exitValue,
    renewalSalary: moraleAdjustedRenewalSalary,
    currentSalary: entry.salary ?? null,
    renewLength: recommendedLength,
    ratingValue: ratingValueForBad,
    badValueContract,
    rosterAfterRelease: ohneKadergroesse ? undefined : rosterAfterRelease,
    playerMin: ohneKadergroesse ? undefined : rosterTargets.playerMin,
  });
  const bridgeRenewalCost = renewalTco.renewalYearCost;
  const exitEconomicsAllowRenew =
    renewalTco.preferRenewOverExit && renewalCashGate.cash >= bridgeRenewalCost && bridgeRenewalCost > 0;
  const canRenewEffective =
    (renewalCashGate.canRenew || exitEconomicsAllowRenew) &&
    !(controlMode === "ai" && kiUeberEinnahmenAmSaisonende(save.gameState, entry.teamId, entry.playerId, moraleAdjustedRenewalSalary ?? entry.salary ?? 0));
  const warnings = [
    ...negotiationPreview.warnings.filter((warning) => warning !== "preview_only_contract_negotiation"),
    statusBeforeTick === "expiring" ? "contract_expiring" : null,
    tick.nextStatus === "out_of_contract" ? "free_agent_return_if_not_renewed" : null,
    moraleAdjustedRenewalSalary != null && moraleAdjustedRenewalSalary > entry.salary * 1.25 ? "salary_expectation_high" : null,
    controlMode === "ai" && !canRenewEffective ? renewalCashGate.warning : null,
    morale?.contractIntent === "refuses_extension" ? "morale_refuses_extension_risk" : null,
    morale?.contractIntent === "considering_exit" && !morale.nurWechselwunsch ? "morale_exit_risk" : null,
    renewalTco.shouldBiasRenew
      ? `contract_exit_loss_renew_bias:${renewalTco.score.toFixed(2)}`
      : null,
    renewalTco.preferRenewOverExit
      ? `contract_exit_tco_prefers_renew:exit=${renewalTco.exitTco.toFixed(1)}:renew=${renewalTco.renewTco.toFixed(1)}`
      : null,
    morale?.moraleContractLengthLimit != null ? "morale_limits_contract_length" : null,
    controlMode === "ai" && recommendedContractShape !== "balanced" ? `ai_contract_shape:${recommendedContractShape}` : null,
    controlMode === "manual" && tick.nextStatus === "out_of_contract" ? "manual_confirm_required" : null,
    ...(morale?.warnings ?? []),
  ].filter((warning): warning is string => Boolean(warning));

  const contractStrategy =
    save.gameState.seasonState.aiManagerContractStrategies?.[`${entry.teamId}:${entry.playerId}`]?.strategy ?? null;
  const wouldRenewHeuristic = shouldAiRenewContract({
    mvsTop40: mvsRangGrenzeFuer(save.gameState, 40),
    mvsTop80: mvsRangGrenzeFuer(save.gameState, 80),
    entry,
    player,
    rating,
    renewalSalaryPreview: moraleAdjustedRenewalSalary,
    morale,
    contractStrategy,
    rosterAfterRelease,
    playerMin: rosterTargets.playerMin,
    playerOpt: rosterTargets.playerOpt,
    ...verlustBeimGehen,
    exitValue: exit.exitValue,
    currentSalary: entry.salary ?? null,
    renewLength: recommendedLength,
    gmArchetype,
    ohneKadergroesse,
  });

  /**
   * VERTRAGSWERT-ENTSCHEIDUNG (Stempel `vertragsPlan`): verlaengern, wenn W des neuen Vertrags (echtes Gehalt nach Moral, Jahresplan der
   * gewaehlten Form) mehr wert ist als „auslaufen lassen“ = Abgangswert jetzt (`buildContractExitValue`, der abloesefreie Verkauf).
   * Moral, die eine Verlaengerung verweigert oder einen Abschied erwaegt, und die Strategie „nicht verlaengern“ bleiben harte Gruende.
   */
  const vertragswertVerlaengerung =
    vertragswertKontext && moraleAdjustedRenewalSalary != null
      ? vertragswert(vertragswertKontext.spieler, jahresplan(moraleAdjustedRenewalSalary, recommendedLength, recommendedContractShape)).erwartet
      : null;
  const vertragswertUrteil =
    vertragswertVerlaengerung != null && vertragswertKontext
      ? contractStrategy !== "do_not_renew" &&
        morale?.contractIntent !== "refuses_extension" &&
        morale?.contractIntent !== "considering_exit" &&
        // Auslaufen lassen = Abgangswert jetzt, abzueglich der Kosten, einen gleichwertigen Spieler nachzukaufen (`ersatzKosten`).
        vertragswertVerlaengerung > (exit.exitValue ?? 0) - ersatzKosten(vertragswertKontext.spieler)
      : null;
  // LAUFZEIT-FORDERUNG: lehnt er die (nach Moral und Kasse) moegliche Laufzeit ab, geht er — wie beim Menschen „zum VK ziehen lassen“.
  const laufzeitAbgelehnt = negotiationPreview.laufzeitForderung?.abgelehnt === true;
  // FREIGEGEBEN: der Klub hat gesagt, er verlaengert nicht (auch der Mensch muss nicht mehr entscheiden).
  const freigegeben = istFreigegeben(save.gameState, entry);
  const pokerAusstieg = controlMode === "ai" && pokert != null && pokert.aufschlag > GEHALTS_POKER.kiAusstiegAb;
  const wouldRenewVorZweiJa = !freigegeben && !laufzeitAbgelehnt && !pokerAusstieg && (vertragswertUrteil ?? wouldRenewHeuristic);
  // ZWEI JA (28.12.): nur fuer auslaufende KI-Vertraege gerechnet, auch ohne Kassendeckung (die Kadersicherung bucht sonst gegen ein Nein).
  const zweiJa =
    !freigegeben && !laufzeitAbgelehnt && tick.nextStatus === "out_of_contract" && controlMode === "ai"
      ? pruefeZweiJa(save.gameState, { playerId: entry.playerId, teamId: entry.teamId, gehaltNeu: moraleAdjustedRenewalSalary, gehaltMarkt: negotiationPreview.expectedSalary, laufzeit: recommendedLength, verlaengerung: true })
      : null;
  const spielerSagtNein = zweiJa != null && !zweiJa.spielerJa;
  const zweiJaNein = wouldRenewVorZweiJa && zweiJa != null && (spielerSagtNein || !zweiJa.klubJa);
  const wouldRenew = wouldRenewVorZweiJa && !zweiJaNein;
  const recommendedAction =
    tick.nextStatus !== "out_of_contract"
      ? "no_action"
      : freigegeben
        ? "release"
      : controlMode === "manual"
        ? "manual_decision"
        : canRenewEffective && wouldRenew
          ? "renew"
          : "release";

  const renewalBlockReason: ContractRenewalPreviewRow["renewalBlockReason"] =
    tick.nextStatus !== "out_of_contract"
      ? null
      : freigegeben
        ? "freigegeben"
      : controlMode === "manual"
        ? "manual"
        : recommendedAction === "renew"
          ? "none"
          : laufzeitAbgelehnt
            ? "laufzeit"
          : zweiJaNein
            ? "morale"
          : !canRenewEffective
            ? "cash_gate"
            : badValueContract
              ? "bad_value"
              : morale?.contractIntent === "refuses_extension" || morale?.contractIntent === "considering_exit"
                ? "morale"
                : "heuristic";

  const decisionReason =
    tick.nextStatus !== "out_of_contract" || controlMode !== "ai"
      ? null
      : laufzeitAbgelehnt
        ? "laufzeit_forderung_release"
      : pokerAusstieg
        ? "gehaltspoker_ausstieg"
      : zweiJaNein
        ? "morale_release"
      : vertragswertUrteil != null
        ? recommendedAction === "renew"
          ? "vertragswert_renew"
          : !canRenewEffective
            ? "cash_gate"
            : morale?.contractIntent === "refuses_extension" || morale?.contractIntent === "considering_exit"
              ? "morale_release"
              : "vertragswert_release"
      : recommendedAction === "renew"
        ? !ohneKadergroesse && rosterAfterRelease < (rosterTargets.playerMin ?? Number.MAX_SAFE_INTEGER)
          ? "hard_min_retention"
          : renewalTco.preferRenewOverExit
            ? "tco_prefers_renew"
            : contractStrategy === "extend_core"
              ? "extend_core_strategy"
              : "heuristic_renew"
        : !canRenewEffective
          ? "cash_gate"
          : badValueContract
            ? "bad_value_contract"
            : renewalTco.exitTco <= renewalTco.renewTco
              ? "exit_cheaper_than_renew"
              : // No economic trigger forced this exit (cash was fine, value/TCO were fine) — the player simply
                // wouldn't stay. Surface morale as the visible reason instead of a generic "heuristic_release",
                // matching what renewalBlockReason already reports. (Cash-gated/bad-value exits keep their
                // economic reason as the proximate cause; the player's morale disposition is still on the row.)
                morale?.contractIntent === "refuses_extension" || morale?.contractIntent === "considering_exit"
                ? "morale_release"
                : "heuristic_release";

  return {
    rowId: entry.id,
    teamId: entry.teamId,
    teamName: team?.name ?? entry.teamId,
    playerId: entry.playerId,
    playerName: player?.name ?? entry.playerId,
    controlMode,
    currentSalary: roundMoney(entry.salary) ?? 0,
    currentLength: normalizeLength(entry.contractLength),
    statusBeforeTick,
    statusAfterTick: tick.nextStatus,
    lengthAfterTick: tick.nextLength,
    renewalSalaryPreview: moraleAdjustedRenewalSalary,
    renewalSalaryBeforeMorale: negotiationPreview.expectedSalary,
    morale: morale
      ? {
          morale: morale.morale,
          visibleMood: morale.visibleMood,
          smiley: morale.smiley,
          contractIntent: morale.contractIntent,
          salaryModifier: morale.moraleSalaryModifier,
          contractLengthLimit: morale.moraleContractLengthLimit,
          renewalRisk: morale.moraleRenewalRisk,
          reasons: morale.reasons.map((reason) => reason.reasonId),
          suggestedActions: morale.suggestedActions,
          warnings: morale.warnings,
        }
      : null,
    exitValue: exit.exitValue,
    saleFactor: exit.saleFactor,
    marketValueAtExit: exit.marketValueAtExit,
    purchasePrice: exit.purchasePrice,
    profitLoss: exit.profitLoss,
    recommendedLength,
    recommendedContractShape,
    recommendedAction,
    renewalBlockReason,
    canRenewEffective,
    willVerlaengern: wouldRenew,
    spielerSagtNein,
    decisionReason,
    marketValue: roundMoney(marketValue),
    ovr: rating?.ovrNormalized ?? null,
    mvs: rating?.mvs ?? null,
    pps: rating?.ppsSeason ?? null,
    xpAvailable: null, // XP-System abgeschafft: kein currentXP-Read mehr (Feld deprecated, immer null).
    teamFit: negotiationPreview.teamFit,
    warnings: Array.from(new Set(warnings)),
    blockingReasons: negotiationPreview.blockingReasons,
  };
}

export function previewSeasonEndContracts(eingang: PersistedSaveGame): ContractSeasonEndPreview {
  const save = mitVerhandlungsBasis(eingang);
  const ratingMap = getSeasonDerivations({ gameState: save.gameState, saveId: save.saveId }).ratingsById;
  const playersById = new Map(save.gameState.players.map((player) => [player.id, player] as const));
  const teamsById = new Map(save.gameState.teams.map((team) => [team.teamId, team] as const));
  const rows = save.gameState.rosters.map((entry) =>
    buildPreviewRow({
      save,
      entry,
      player: playersById.get(entry.playerId) ?? null,
      team: teamsById.get(entry.teamId) ?? null,
      rating: ratingMap.get(entry.playerId) ?? null,
    }),
  );
  const expiringCount = rows.filter((row) => row.statusBeforeTick === "expiring").length;
  const outOfContractAfterTickCount = rows.filter((row) => row.statusAfterTick === "out_of_contract").length;
  const manualDecisionCount = rows.filter((row) => row.controlMode === "manual" && row.statusAfterTick === "out_of_contract").length;
  const aiRenewalCandidates = rows.filter((row) => row.controlMode === "ai" && row.recommendedAction === "renew").length;
  const aiReleaseCandidates = rows.filter((row) => row.controlMode === "ai" && row.recommendedAction === "release").length;
  const warnings = [
    expiringCount > 0 ? "contracts_expiring_this_season_end" : null,
    manualDecisionCount > 0 ? "manual_renewal_decisions_required" : null,
    aiReleaseCandidates > 0 ? "ai_release_candidates_detected" : null,
    ...rows.flatMap((row) => row.warnings.map((warning) => `${row.teamId}:${row.playerName}:${warning}`)),
  ].filter((warning): warning is string => Boolean(warning));
  const blockingReasons = rows.flatMap((row) => row.blockingReasons.map((blocker) => `${row.teamId}:${row.playerName}:${blocker}`));

  return {
    ok: blockingReasons.length === 0,
    saveId: save.saveId,
    seasonId: save.gameState.season.id,
    confirmToken: buildSeasonEndContractToken(save),
    rows,
    expiringCount,
    outOfContractAfterTickCount,
    manualDecisionCount,
    aiRenewalCandidates,
    aiReleaseCandidates,
    warnings: Array.from(new Set(warnings)),
    blockingReasons: Array.from(new Set(blockingReasons)),
  };
}

/**
 * KI-Entscheidung ueber einzelne Vertraege — DIESELBE Zeile wie im Saisonende-Tick (`previewSeasonEndContracts`),
 * nur fuer ausgewaehlte Eintraege. Fuer die Verlaengerung mitten in der Saison (`ki-verlaengerung-in-saison.ts`):
 * keine eigene Heuristik, nur der Zeitpunkt ist ein anderer.
 */
export function bewerteVertraegeFuerKi(save: PersistedSaveGame, entries: RosterEntry[]): ContractRenewalPreviewRow[] {
  if (entries.length === 0) return [];
  const ratingMap = getSeasonDerivations({ gameState: save.gameState, saveId: save.saveId }).ratingsById;
  const playersById = new Map(save.gameState.players.map((player) => [player.id, player] as const));
  const teamsById = new Map(save.gameState.teams.map((team) => [team.teamId, team] as const));
  return entries.map((entry) =>
    buildPreviewRow({
      save,
      entry,
      player: playersById.get(entry.playerId) ?? null,
      team: teamsById.get(entry.teamId) ?? null,
      rating: ratingMap.get(entry.playerId) ?? null,
    }),
  );
}

function buildContractEvent(input: Omit<ContractEventRecord, "eventId" | "timestamp">): ContractEventRecord {
  return {
    ...input,
    eventId: `contract-event:${input.seasonId}:${input.teamId}:${input.playerId}:${input.eventType}:${randomUUID()}`,
    timestamp: new Date().toISOString(),
  };
}

function saveGameStateWithContractEvents(
  save: PersistedSaveGame,
  gameState: GameState,
  persistence: PersistenceService,
) {
  /**
   * Verlängerung, Auflösung und der Saisonende-Vertragstick ändern Gehälter — und damit die GuV,
   * die der Finanzen-Reiter aus dem Spielstand liest. Wie im Transfermarkt zieht die gespeicherte
   * Zeile hier nach, sonst veraltet sie ab der ersten Vertragsentscheidung im Saisonende-Fenster
   * gegenüber dem live rechnenden Saisonstand (Meldung `1rh8lx`).
   *
   * Auch hier am gemeinsamen Schreibpunkt und nicht an den Aufrufern: `applyContractRenewalAction`
   * (Spieler wie KI) und `applySeasonEndContractTick` laufen beide hier durch. Außerhalb des
   * Saisonende-Fensters ist der Aufruf ein Nichtstun.
   */
  persistGameStateWithMaterializedDerivations(
    persistence,
    save.saveId,
    zieheSaisonstandGuvNachImSaisonendfenster({
      ...gameState,
      seasonState: {
        ...gameState.seasonState,
        contractEvents: gameState.seasonState.contractEvents ?? [],
      },
    }),
  );
}

function buildPromisedRoleRelationshipEvents(gameState: GameState): PlayerRelationshipEventRecord[] {
  const timestamp = new Date().toISOString();
  return gameState.rosters.flatMap((entry) => {
    if (!entry.promisedRole) return [];
    // Liest die Einsatzzeit-vs-Rollenerwartung direkt aus (siehe `evaluatePromisedRoleAttendanceOutcome`),
    // statt wie frueher ueber Moral-Reasons ("good_playtime"/"low_playtime") -- die wirken seit der
    // Behebung der Doppelzaehlung (`appearances` trieb zusaetzlich zur "Einsätze"-Forderung noch einen
    // zweiten, direkten Moral-Ausschlag) nicht mehr auf die Moral und tauchen dort nicht mehr auf.
    const outcome = evaluatePromisedRoleAttendanceOutcome(gameState, entry.playerId, entry.promisedRole);
    if (!outcome) return [];
    const result =
      outcome.outcome === "broken"
        ? "promised_role_broken"
        : outcome.outcome === "exceeded"
          ? "promised_role_exceeded"
          : "promised_role_fulfilled";
    return [{
      eventId: `relationship__${gameState.season.id}__${entry.teamId}__${entry.playerId}__${result}`,
      seasonId: gameState.season.id,
      teamId: entry.teamId,
      playerId: entry.playerId,
      reason: `${result}:${entry.promisedRole}`,
      delta: outcome.delta,
      severity: outcome.delta < 0 ? "negative" : outcome.delta > 0 ? "positive" : "neutral",
      createdAt: timestamp,
      source: "promised_role_morale",
    } satisfies PlayerRelationshipEventRecord];
  });
}

// Beide liegen in `saisonende-alterung-marke.ts` — dieses Modul zieht `node:crypto` herein und
// darf deshalb nicht aus dem Client-Bundle importiert werden. Hier weitergereicht, damit die
// bestehenden Importe unveraendert bleiben.
export { SEASON_END_CONTRACT_TICK_STEP_ID, hasSeasonEndContractTickApplied };

function buildSeasonEndContractTickLog(input: {
  save: PersistedSaveGame;
  renewedPlayers: number;
  releasedPlayers: number;
  contractEventsWritten: number;
}): PreSeasonWorkflowLogRecord {
  return {
    logId: `season-end-contract-tick__${input.save.saveId}__${input.save.gameState.season.id}__${randomUUID()}`,
    saveId: input.save.saveId,
    fromSeasonId: input.save.gameState.season.id,
    toSeasonId: input.save.gameState.season.id,
    stepId: SEASON_END_CONTRACT_TICK_STEP_ID,
    status: "applied",
    errors: [],
    warnings: [
      `contract_tick_renewed:${input.renewedPlayers}`,
      `contract_tick_released:${input.releasedPlayers}`,
      `contract_tick_events:${input.contractEventsWritten}`,
    ],
    affectedEntities: [
      "rosters.contractLength",
      "rosters.contractStatus",
      "rosters.yearlySalarySchedule",
      "teams.cash",
      "seasonState.contractEvents",
      "transferHistory",
    ],
    timestamp: new Date().toISOString(),
  };
}

/**
 * VERKAUFSABSICHT DER KI AM SAISONENDE (24.11., docs/design/verkauf-restgehalt-24-11.md): je Team die Spieler, die die
 * organische Verkaufslogik im naechsten Fenster verkaufen wuerde (`lib/contracts/ki-verkaufsabsicht-saisonende.ts`).
 *
 * Gemessen (32 KI, Saat 1): der Tick verlaengerte 339 auslaufende Saison-1-Vertraege um 1 bis 4 Jahre, und die
 * Verkaufsrunde des Fensters vor Saison 2 verkaufte danach 50 genau dieser frisch verlaengerten Spieler — jeder mit
 * dem vollen Restgehalt des NEUEN Vertrags als Buyout (330,73 C bei 704,65 C Erloes). Wer ohnehin verkauft werden
 * soll, wird deshalb nicht verlaengert: sein Vertrag endet, und der Abgang ist ein abloesefreier Verkauf
 * (`buildContractExitValue`) — ohne Restgehalt. Hier steht nur der Typ, damit der Vertragsdienst den Verkaufsplaner
 * nicht importieren muss (der haengt ueber die Transferfenster-Sitzung wieder an diesem Dienst).
 */
export type KiVerkaufsabsicht = ReadonlyMap<string, ReadonlySet<string>>;

export type SeasonEndContractTickOptionen = {
  /** Fehlt sie (oder ist sie leer), entscheidet der Tick wie vor dem 24.11. */
  kiVerkaufsabsicht?: KiVerkaufsabsicht | null;
};

function istVerkaufGeplant(absicht: KiVerkaufsabsicht | null | undefined, teamId: string, playerId: string): boolean {
  return absicht?.get(teamId)?.has(playerId) === true;
}

/**
 * KAUF HALTBAR AM SAISONWECHSEL (Stempel `kaufHaltbar`, 21.12., Messlauf Nacht 21.12.): die KI-Verlaengerungen des Vertrags-Ticks fragten nur Kasse und Vertragswert, nie den Gehaltsrahmen
 * (der Tick laeuft noch in Saison 1, dort ist die Sperre aus). Ergebnis: Gehaelter stiegen beim Verlaengern auf das Dreifache und ein Klub landete bei 240 % seiner festen Einnahmen.
 * Jetzt zaehlt je KI-Team die kuenftige Gehaltssumme (fortlaufende Vertraege plus bereits verlaengerte) gegen den Gehaltstopf des Vorstands (`stand.gehalt.gesamt`, mit Polster-Bonus, kein harter
 * 110-%-Deckel) und das Mehrgehalt ueber den festen Einnahmen gegen den Polster (`gehaltPolsterBedarf`). Wer nicht mehr hineinpasst, laeuft aus (abloesefreier Abgang, die Kaufrunde fuellt
 * auf). Gleiches oder niedrigeres Gehalt geht immer, bis zum Pflichtkader auch eine Erhoehung. Die Wertvollsten kommen zuerst an die Reihe. Rueckweg `OLY_KAUF_HALTBAR=alt`.
 */
function bestimmeNichtHaltbareVerlaengerungen(
  state: GameState,
  rowsByRosterId: Map<string, ContractRenewalPreviewRow>,
  kiVerkaufsabsicht: KiVerkaufsabsicht | null | undefined,
  playersById: Map<string, Player>,
): Set<string> {
  const blockiert = new Set<string>();
  // KADER_SICHERUNG (22.12.): kein Polster entscheidet mehr, ob ein eigener Spieler bleibt.
  if (!kaufHaltbarAktivFuer(state) || kaderSicherungAktivFuer(state)) return blockiert;
  const jeTeam = new Map<string, RosterEntry[]>();
  for (const entry of state.rosters) jeTeam.set(entry.teamId, [...(jeTeam.get(entry.teamId) ?? []), entry]);
  const pflicht = pflichtKaderFuer(state);
  for (const [teamId, eintraege] of jeTeam) {
    const kandidaten = eintraege.filter((entry) => {
      if (statusAfterSeasonTick(state, entry).nextStatus !== "out_of_contract" || vorvertragZugesagt(state, entry.playerId)) return false;
      const row = rowsByRosterId.get(entry.id);
      return row?.controlMode === "ai" && row.recommendedAction === "renew" && row.canRenewEffective && !istVerkaufGeplant(kiVerkaufsabsicht, teamId, entry.playerId);
    });
    if (kandidaten.length === 0) continue;
    const stand = berechneVorstandBudgetStand(state, teamId);
    let rechnung = eintraege
      .filter((entry) => statusAfterSeasonTick(state, entry).nextStatus !== "out_of_contract")
      .reduce((summe, entry) => summe + (entry.salary ?? 0), 0);
    let kader = eintraege.filter((entry) => statusAfterSeasonTick(state, entry).nextStatus !== "out_of_contract").length;
    // VORVERTRAG (22.12.): wer zugesagt hat, kommt dazu und belegt Gehalt und Platz, bevor die eigenen Verlaengerungen gerechnet werden.
    for (const zusage of vorvertraegeDerSaison(state).filter((v) => v.zielTeamId === teamId && v.status === "zugesagt")) {
      rechnung += zusage.gehalt;
      kader += 1;
    }
    const wert = (entry: RosterEntry) => playersById.get(entry.playerId)?.marketValue ?? entry.currentValue ?? 0;
    for (const entry of [...kandidaten].sort((a, b) => wert(b) - wert(a))) {
      const row = rowsByRosterId.get(entry.id)!;
      const neu = roundMoney(row.renewalSalaryPreview ?? entry.salary) ?? entry.salary ?? 0;
      const alt = entry.salary ?? 0;
      const laufzeit = row.recommendedLength;
      const gleichOderBilliger = neu <= alt + 1e-9;
      // GEHALT_AUS_KASSE: verlaengert wird fuer die naechsten Saisons, der Zuschlag aus der Kasse gilt nur fuer diese.
      const ueberRahmen = rechnung + neu > stand.gehalt.gesamt - (stand.gehalt.ausKasse?.zuschlag ?? 0) + 1e-9;
      const polsterFehlt =
        gehaltPolsterBedarf({ gehalt: { ...stand.gehalt, ausgegeben: rechnung } }, neu, laufzeit) > (stand.investition.freiAbloese ?? stand.investition.frei) - (stand.investition.kredit?.frei ?? 0) + 1e-9;
      if (!gleichOderBilliger && kader >= pflicht && (ueberRahmen || polsterFehlt)) {
        blockiert.add(entry.id);
        continue;
      }
      rechnung += neu;
      kader += 1;
    }
  }
  return blockiert;
}

export type SeasonEndContractTickComputation = {
  /** Fortgeschriebener GameState (rosters/teams.cash/contractEvents/transferHistory + Marker) — NICHT persistiert. */
  gameState: GameState;
  preview: ContractSeasonEndPreview;
  /** true, wenn in DIESEM Aufruf tatsächlich gealtert wurde. */
  applied: boolean;
  /** true, wenn die Alterung für diese Saison bereits vorher lief (No-Op, kein Doppel-Tick). */
  alreadyApplied: boolean;
  releasedPlayers: number;
  renewedPlayers: number;
  contractEventsWritten: number;
  /** Entscheidungen der KI ueber Vertragsaufloesungen auf Spielerwunsch (leer, wenn keine anlagen). */
  dissolutions: AiDissolutionDecision[];
};

/**
 * Reine (persistenzfreie) Saison-Vertragsalterung. Schreibt contractLength/Status/Gehaltsplan fort,
 * lässt 0-Jahres-Verträge auslaufen (Free-Agent-Exit-Cash fließt in team.cash), fährt KI-Verlängern/
 * -Freigeben und liefert den fortgeschriebenen GameState zurück — OHNE zu persistieren. Idempotent
 * über hasSeasonEndContractTickApplied: ist der Tick für die auslaufende Saison schon gelaufen, wird
 * der GameState unverändert zurückgegeben (alreadyApplied=true). Diese Funktion wird sowohl vom
 * token-geprüften Apply (applySeasonEndContractTick, Route/Sim) als auch vom echten Saisonübergang
 * (buildNextSeasonGameState) genutzt, damit Verträge im echten Spiel wirklich altern — GENAU EINMAL.
 */
function mitBeendetenLeihen(save: PersistedSaveGame): PersistedSaveGame {
  const gameState = beendeLeihenZumSaisonende(save.gameState);
  return gameState === save.gameState ? save : { ...save, gameState };
}

export function computeSeasonEndContractTick(
  eingang: PersistedSaveGame,
  previewOverride?: ContractSeasonEndPreview,
  optionen?: SeasonEndContractTickOptionen,
): SeasonEndContractTickComputation {
  // LEIHE (KM6): vor den Vertraegen enden alle Leihen (die Gehaelter hat die Abrechnung schon gebucht).
  const save = hasSeasonEndContractTickApplied(eingang.gameState) ? eingang : mitBeendetenLeihen(eingang);
  if (hasSeasonEndContractTickApplied(save.gameState)) {
    return {
      gameState: save.gameState,
      preview: previewOverride ?? previewSeasonEndContracts(save),
      applied: false,
      alreadyApplied: true,
      releasedPlayers: 0,
      renewedPlayers: 0,
      contractEventsWritten: 0,
      dissolutions: [],
    };
  }

  const preview = previewOverride ?? previewSeasonEndContracts(save);
  const rowsByRosterId = new Map(preview.rows.map((row) => [row.rowId, row] as const));
  const kiVerkaufsabsicht = optionen?.kiVerkaufsabsicht ?? null;

  /**
   * VERTRAGSAUFLOESUNGEN DER KI — VOR der Alterung, aus demselben Dienst wie beim Menschen.
   *
   * Der Preis eines Angebots rechnet mit `contractLength - 1` (das laufende Vertragsjahr ist zum
   * Saisonende gespielt). Liefe die Entscheidung NACH der Alterung, waere der Vertrag bereits
   * fortgeschrieben und der Rest-Buyout um ein Jahr zu klein. Sie steht deshalb hier — und nicht
   * in `buildNextSeasonGameState`, wo der Tick im Sim-Pfad schon gelaufen waere.
   *
   * Die Angebote sind an dieser Stelle einmalig: `buildContractDissolutionOffers` sperrt einen
   * Spieler nach der Entscheidung fuer die laufende Saison, und dieser Tick laeuft je Saison genau
   * einmal (`hasSeasonEndContractTickApplied`, oben).
   *
   * Was die KI von der Vertrags-Vorschau uebernimmt, ist die Frage „wollte das Team ihn ueberhaupt
   * behalten?" — bei einem auslaufenden Vertrag ist genau das der Unterschied zwischen Ablehnen
   * (er bleibt und wird verlaengert) und Ablehnen ohne Wirkung (er geht ein paar Zeilen weiter
   * unten mit demselben Erloes durch `buildContractExitValue`).
   */
  const renewalSignals = new Map<string, AiDissolutionRenewalSignal>(
    preview.rows.map((row) => [
      `${row.teamId}:${row.playerId}`,
      {
        // Ein Spieler, den die KI ohnehin verkaufen wuerde, wird nicht verlaengert (siehe unten) — und eine
        // Aufloesung mit Teilverzicht ist fuer ihn billiger als der spaetere Verkauf mit vollem Rest-Buyout.
        wouldRenew:
          row.recommendedAction === "renew" &&
          row.canRenewEffective &&
          !istVerkaufGeplant(kiVerkaufsabsicht, row.teamId, row.playerId),
        renewalSalary: row.renewalSalaryPreview,
        renewalLength: row.recommendedLength,
        verkaufGeplant: istVerkaufGeplant(kiVerkaufsabsicht, row.teamId, row.playerId),
      },
    ]),
  );
  const dissolutionRun = applyAiContractDissolutions({
    gameState: save.gameState,
    saveId: save.saveId,
    seasonId: save.gameState.season.id,
    decidedAt: new Date().toISOString(),
    renewalSignals,
  });
  // ABSCHLUSS_BESTAETIGUNG: ein Vorvertrag ohne „Akzeptieren“ verfaellt spaetestens hier; der Spieler laeuft normal aus.
  const sourceState = ohneUnbestaetigteVorvertraege(dissolutionRun.gameState);
  const playersById = new Map(sourceState.players.map((player) => [player.id, player] as const));
  const nextRosters: RosterEntry[] = [];
  const contractEvents: ContractEventRecord[] = [];
  const transferHistory: TransferHistoryEntry[] = [];
  const cashDeltaByTeamId = new Map<string, number>();
  const teamReleaseCounts = new Map<string, number>();
  /**
   * FREIGABE-BREMSE: ohne Stempel geht je Team und Tick hoechstens drei „heuristic“-Freigaben, der Rest wird fuer ein Jahr
   * brueckenverlaengert. Mit Stempel `verkaufSchwellen` (Chris 24.11., „fuer immer“: „Es ist immer erlaubt, alle moeglichen Spieler
   * zu verkaufen“) gibt es keine Hoechstzahl an Abgaengen mehr: ob ein auslaufender Vertrag endet, entscheidet allein die Bewertung
   * (Wert-Schwellen des Planers, Kosten-Rechnung, schlechter Vertrag, Moral, Kasse). Die Kaufrunde des Fensters fuellt bis Opt.
   * verkauf-restgehalt-24-11.md Abschnitt 8.
   */
  const MAX_RELEASES_PER_TEAM_PER_TICK = ohneKadergroessenBremse(sourceState) ? Number.POSITIVE_INFINITY : 3;

  const nichtHaltbar = bestimmeNichtHaltbareVerlaengerungen(sourceState, rowsByRosterId, kiVerkaufsabsicht, playersById);
  const gescheitert: Array<{ teamId: string; playerId: string; grund: string }> = [];
  // VORVERTRAG (22.12.): wer woanders zugesagt hat, wechselt hier direkt; er wird nie verlaengert, nie freigegeben und ist nie vereinslos.
  const vorvertragVollzogen: VorvertragVollzug[] = [];
  // KADER_SICHERUNG (22.12., Stempel `kaderSicherung`): faellt ein KI-Team durch auslaufende Vertraege unter 11, werden die guenstigsten um ein Jahr verlaengert.
  // Wer woanders zugesagt hat (Vorvertrag), geht: er zaehlt hier weder als Verbleib noch als Kandidat, beim Ziel-Team zaehlt er als Zugang.
  const zugaenge = vorvertraegeDerSaison(sourceState)
    .filter((v) => v.status === "zugesagt" && !v.ausland)
    .map((v) => ({ rosterId: `vorvertrag:${v.id}`, teamId: v.zielTeamId, bleibt: true, gehaltDanach: v.gehalt, verlaengerungsGehalt: null, nurKasseFehlt: false }));
  const sicherung = waehleKaderSicherungVerlaengerungen(sourceState, [
    ...zugaenge,
    ...sourceState.rosters.map((entry) => {
      const row = rowsByRosterId.get(entry.id);
      const laeuftAus = statusAfterSeasonTick(sourceState, entry).nextStatus === "out_of_contract";
      if (laeuftAus && vorvertragZugesagt(sourceState, entry.playerId)?.vonTeamId === entry.teamId) {
        return { rosterId: entry.id, teamId: entry.teamId, bleibt: false, gehaltDanach: 0, verlaengerungsGehalt: null, nurKasseFehlt: false };
      }
      const geplant = row?.controlMode === "ai" && istVerkaufGeplant(kiVerkaufsabsicht, entry.teamId, entry.playerId);
      const verlaengertOhnehin =
        row?.controlMode === "ai" && row.recommendedAction === "renew" && (row.canRenewEffective ?? false) && !geplant && !nichtHaltbar.has(entry.id);
      const will = row?.morale?.contractIntent;
      const verweigert = row?.renewalBlockReason === "freigegeben" || row?.renewalBlockReason === "laufzeit" || row?.spielerSagtNein === true || will === "refuses_extension" || will === "considering_exit";
      const bleibt = !laeuftAus || row?.controlMode === "manual" || Boolean(verlaengertOhnehin);
      const angebot = laeuftAus && row?.controlMode === "ai" && !geplant && !verweigert ? row.renewalSalaryPreview ?? entry.salary : null;
      return {
        rosterId: entry.id,
        teamId: entry.teamId,
        bleibt,
        gehaltDanach: bleibt ? (verlaengertOhnehin ? row?.renewalSalaryPreview ?? entry.salary : entry.salary) : 0,
        verlaengerungsGehalt: angebot,
        nurKasseFehlt: row?.renewalBlockReason === "cash_gate" && row.willVerlaengern === true,
      };
    }),
  ]);
  const sicherungZweiJahre = waehleSicherungMitZweiJahren(
    sourceState,
    sourceState.rosters.map((entry) => {
      const row = rowsByRosterId.get(entry.id);
      const tick = statusAfterSeasonTick(sourceState, entry);
      const neu =
        row?.controlMode === "ai" && row.recommendedAction === "renew" && (row.canRenewEffective ?? false) &&
        !istVerkaufGeplant(kiVerkaufsabsicht, entry.teamId, entry.playerId) && !nichtHaltbar.has(entry.id);
      const unterschrieben = istVorDerAlterungUnterschrieben(sourceState, entry);
      const laeuftAus = !unterschrieben && tick.nextStatus === "out_of_contract";
      return {
        rosterId: entry.id,
        teamId: entry.teamId,
        bleibt: !laeuftAus || neu,
        endetNaechsteSaison: laeuftAus ? row?.recommendedLength === 1 : (unterschrieben ? entry.contractLength : tick.nextLength) === 1,
        gesichert: laeuftAus && sicherung.has(entry.id),
        alter: alterVonSpieler(sourceState, entry.playerId),
      };
    }),
  );
  for (const entry of sourceState.rosters) {
    // UNVERKAEUFLICH (Nula bei P-S): ihr Vertrag altert nicht aus, die Endsaison rueckt mit jeder Saison eine weiter.
    if (istUnverkaeuflich({ rosters: sourceState.rosters }, entry.playerId)) {
      nextRosters.push(entry.contractEndSeasonNumber == null ? entry : { ...entry, contractEndSeasonNumber: entry.contractEndSeasonNumber + 1 });
      continue;
    }
    // Gerade unterschrieben: der Vertrag bleibt, wie er ist — Laufzeit, Gehaltsplan und Status zaehlen schon ab der kommenden Saison.
    if (istVorDerAlterungUnterschrieben(sourceState, entry)) {
      nextRosters.push(entry);
      continue;
    }
    const tick = statusAfterSeasonTick(sourceState, entry);
    if (tick.nextStatus === "out_of_contract") {
      const vollzug = vorvertragVollzug(sourceState, entry, {
        eventId: `contract-event:${randomUUID()}`,
        timestamp: new Date().toISOString(),
        controlMode: rowsByRosterId.get(entry.id)?.controlMode ?? null,
      });
      if (vollzug) {
        vorvertragVollzogen.push(vollzug);
        if (vollzug.eintrag) nextRosters.push(vollzug.eintrag);
        transferHistory.push(...vollzug.history);
        contractEvents.push(vollzug.event);
        const handgeld = vollzug.record.handgeld?.betrag ?? 0;
        if (handgeld > 0) cashDeltaByTeamId.set(vollzug.record.zielTeamId, (cashDeltaByTeamId.get(vollzug.record.zielTeamId) ?? 0) - handgeld);
        continue;
      }
      const row = rowsByRosterId.get(entry.id);
      if (row?.controlMode === "manual" && !istFreigegeben(sourceState, entry)) {
        nextRosters.push({
          ...entry,
          contractLength: 0,
          // Sein Vertrag endet MIT der Saison, die gerade gespielt wurde — deshalb steht die
          // Entscheidung an. Ohne die Endsaison bliebe der Zustand auf den Countdown angewiesen,
          // und genau dessen Doppeldeutigkeit soll hier verschwinden.
          contractEndSeasonNumber:
            getCurrentSeasonNumber(sourceState) ?? entry.contractEndSeasonNumber,
          contractStatus: "renewal_pending",
        });
        continue;
      }

      const canRenewEffective = row?.canRenewEffective ?? false;
      /**
       * VERKAUF GEPLANT → NICHT VERLAENGERN (24.11., verkauf-restgehalt-24-11.md). Die Verkaufsrunde des naechsten
       * Fensters wuerde diesen Spieler abgeben. Verlaengerte der Tick ihn vorher, zahlte das Team beim Verkauf das
       * volle Restgehalt des gerade unterschriebenen Vertrags als Buyout. Sein Vertrag endet stattdessen hier, und
       * der Abgang ist derselbe abloesefreie Verkauf wie jedes Vertragsende (`buildContractExitValue`). Zaehlt nicht
       * gegen `MAX_RELEASES_PER_TEAM_PER_TICK` — die Bruecke dort schuetzt vor einem Kader, den niemand geplant hat.
       */
      const verkaufGeplant =
        row?.controlMode === "ai" && istVerkaufGeplant(kiVerkaufsabsicht, entry.teamId, entry.playerId);
      const gesichert = sicherung.has(entry.id);
      if (row?.controlMode === "ai" && (gesichert || (row.recommendedAction === "renew" && canRenewEffective && !verkaufGeplant && !nichtHaltbar.has(entry.id)))) {
        const newSalary = roundMoney(row.renewalSalaryPreview ?? verhandlungsBasis(sourceState, entry).salary) ?? entry.salary;
        const contractShape = gesichert ? "balanced" : row.recommendedContractShape ?? "balanced";
        const bridgeRenew =
          row.renewalBlockReason === "heuristic" &&
          (teamReleaseCounts.get(entry.teamId) ?? 0) >= MAX_RELEASES_PER_TEAM_PER_TICK;
        const renewLength = gesichert ? (sicherungZweiJahre.has(entry.id) ? 2 : 1) : bridgeRenew ? 1 : row.recommendedLength;
        const nextContractSchedule = buildContractSalarySchedule({
          annualSalary: newSalary,
          contractLength: renewLength,
          shape: contractShape,
          ...planBeschriftungsBasis(sourceState),
        }).yearlySalarySchedule;
        nextRosters.push(mitWechselSperre(sourceState, unterschreibeMitKlausel(sourceState, {
          ...entry,
          salary: gehaltAusJahresplan(nextContractSchedule, newSalary),
          upkeep: gehaltAusJahresplan(nextContractSchedule, newSalary),
          // UNTERSCHRIFTSPFAD: KI-Verlaengerung. Das Verhandlungs-Benchmark ist das JAHRESGEHALT
          // des neuen Vertrags, nicht dessen erste Rate — `newSalary` ist genau die Zahl, aus der
          // `buildContractSalarySchedule` die Raten formt.
          negotiatedAnnualSalary: newSalary,
          // HANDGELD (H1): eine neue Unterschrift ersetzt den Vertrag; das alte Handgeld zaehlt nicht mehr zur Apron-Basis.
          handgeld: null,
          contractLength: renewLength,
          // Dieselbe Wahrheit wie beim Menschen — die Alterung laeuft im Saisonende-Fenster, eine
          // Unterschrift hier deckt also ab der kommenden Saison.
          contractEndSeasonNumber:
            endSaisonFuerNeuenVertrag(sourceState, renewLength) ?? entry.contractEndSeasonNumber,
          contractStatus: renewLength === 1 ? "expiring" : "active",
          contractShape,
          yearlySalarySchedule: nextContractSchedule,
        })));
        contractEvents.push(
          buildContractEvent({
            seasonId: sourceState.season.id,
            teamId: entry.teamId,
            playerId: entry.playerId,
            eventType: "contract_renewed",
            oldSalary: roundMoney(entry.salary),
            newSalary,
            oldLength: normalizeLength(entry.contractLength),
            newLength: renewLength,
            source: "ai_contract_renewal",
            decisionReason: gesichert ? "kader_sicherung" : row.decisionReason,
          }),
        );
        continue;
      }

      const releaseCount = teamReleaseCounts.get(entry.teamId) ?? 0;
      const playerForExit = playersById.get(entry.playerId) ?? null;
      const badValue =
        row?.renewalBlockReason === "bad_value" || row?.renewalBlockReason === "morale";
      if (
        row?.controlMode === "ai" &&
        !verkaufGeplant &&
        releaseCount >= MAX_RELEASES_PER_TEAM_PER_TICK &&
        !badValue &&
        !row.spielerSagtNein &&
        row.recommendedAction === "release"
      ) {
        const bridgeSalary = roundMoney(row.renewalSalaryPreview ?? verhandlungsBasis(sourceState, entry).salary) ?? entry.salary;
        nextRosters.push(mitWechselSperre(sourceState, unterschreibeMitKlausel(sourceState, {
          ...entry,
          salary: bridgeSalary,
          upkeep: bridgeSalary,
          // UNTERSCHRIFTSPFAD: Brueckenverlaengerung ueber ein Jahr. Auch sie ist eine Unterschrift.
          negotiatedAnnualSalary: bridgeSalary,
          // HANDGELD (H1): eine neue Unterschrift ersetzt den Vertrag; das alte Handgeld zaehlt nicht mehr zur Apron-Basis.
          handgeld: null,
          contractLength: 1,
          contractEndSeasonNumber: endSaisonFuerNeuenVertrag(sourceState, 1) ?? entry.contractEndSeasonNumber,
          contractStatus: "expiring",
          contractShape: "balanced",
        })));
        contractEvents.push(
          buildContractEvent({
            seasonId: sourceState.season.id,
            teamId: entry.teamId,
            playerId: entry.playerId,
            eventType: "contract_renewed",
            oldSalary: roundMoney(entry.salary),
            newSalary: bridgeSalary,
            oldLength: normalizeLength(entry.contractLength),
            newLength: 1,
            source: "ai_contract_renewal",
          }),
        );
        continue;
      }

      if (!verkaufGeplant) teamReleaseCounts.set(entry.teamId, releaseCount + 1);
      const scheiterGrund = row?.controlMode === "ai" && !verkaufGeplant ? scheiterGrundDerZeile(row.renewalBlockReason) : null;
      if (scheiterGrund) gescheitert.push({ teamId: entry.teamId, playerId: entry.playerId, grund: scheiterGrund });

      const exit = buildContractExitValue(sourceState, playerForExit, entry);
      const source: ContractEventRecord["source"] = row?.controlMode === "ai" ? "ai_contract_expiry" : "manual_contract_expiry";
      if (exit.exitValue != null) {
        cashDeltaByTeamId.set(entry.teamId, (cashDeltaByTeamId.get(entry.teamId) ?? 0) + exit.exitValue);
      }
      transferHistory.push(
        buildContractExitTransferHistory({
          gameState: sourceState,
          entry,
          player: playerForExit,
          exit,
          source,
        }),
      );
      contractEvents.push(
        buildContractEvent({
          seasonId: sourceState.season.id,
          teamId: entry.teamId,
          playerId: entry.playerId,
          eventType: "contract_expired_exit",
          exitValue: exit.exitValue,
          saleFactor: exit.saleFactor,
          marketValueAtExit: exit.marketValueAtExit,
          purchasePrice: exit.purchasePrice,
          profitLoss: exit.profitLoss,
          oldSalary: roundMoney(entry.salary),
          newSalary: null,
          oldLength: normalizeLength(entry.contractLength),
          newLength: 0,
          source,
          decisionReason: verkaufGeplant ? "ki_verkauf_geplant" : row?.decisionReason ?? "contract_expired_exit",
        }),
      );
      continue;
    }

    const scheduleUpdate = advanceRosterContractSchedule(entry, tick.nextLength);
    nextRosters.push({
      ...entry,
      ...scheduleUpdate,
      contractLength: tick.nextLength,
      contractStatus: tick.nextStatus,
    });
  }

  const releasedPlayers = contractEvents.filter(
    (event) => event.eventType === "contract_expired" || event.eventType === "player_released" || event.eventType === "contract_expired_exit",
  ).length;
  const renewedPlayers = contractEvents.filter((event) => event.eventType === "contract_renewed").length;
  const contractEventsWritten = contractEvents.length;

  // Idempotenz-Marker der auslaufenden Saison in die Workflow-Logs schreiben. Er wandert beim
  // Saisonübergang über den seasonState-Spread in die neue Saison mit und verhindert dort einen
  // zweiten Tick auf denselben (fromSeasonId-)Übergang. Ein SPÄTERER Übergang (neue Saison) hat eine
  // andere fromSeasonId und altert korrekt erneut.
  const tickLog = buildSeasonEndContractTickLog({ save, renewedPlayers, releasedPlayers, contractEventsWritten });

  const gameState: GameState = {
    ...sourceState,
    teams: sourceState.teams.map((team) => {
      const cashDelta = cashDeltaByTeamId.get(team.teamId) ?? 0;
      return cashDelta === 0
        ? team
        : {
            ...team,
            cash: roundMoney(team.cash + cashDelta) ?? team.cash + cashDelta,
          };
    }),
    rosters: nextRosters,
    transferHistory: [...transferHistory, ...sourceState.transferHistory],
    seasonState: {
      ...sourceState.seasonState,
      contractEvents: [...contractEvents, ...(sourceState.seasonState.contractEvents ?? [])],
      preSeasonWorkflowLogs: [tickLog, ...(sourceState.seasonState.preSeasonWorkflowLogs ?? [])],
    },
    logs: [
      {
        id: `contract-season-end:${sourceState.season.id}:${randomUUID()}`,
        type: "season",
        message: `Vertragslaufzeiten fuer ${sourceState.season.name} fortgeschrieben.`,
        createdAt: new Date().toISOString(),
      },
      ...sourceState.logs,
    ],
  };
  // VERLAENGERUNG-PLAN: auch was erst beim Saisonwechsel scheitert, zaehlt (einmal je Saison und Spieler).
  const gezaehlt = verlaengerungPlanAktivFuer(sourceState)
    ? gescheitert.reduce((zustand, f) => mitGescheiterterVerlaengerung(zustand, { ...f, spieltag: null }), gameState)
    : gameState;
  let gameStateMitVorvertraegen = vorvertraegeAbschliessen(gezaehlt, vorvertragVollzogen);
  if (vorvertragVollzogen.some((v) => v.eintrag)) {
    gameStateMitVorvertraegen = applyDefaultTrainingFieldsToRosteredPlayers(gameStateMitVorvertraegen);
    for (const v of vorvertragVollzogen) {
      if (v.eintrag) gameStateMitVorvertraegen = friereKaufErwartungEin(gameStateMitVorvertraegen, v.eintrag.teamId, v.eintrag.playerId);
    }
  }
  // WECHSELSPERRE (23.12.): wer gerade verlaengert wurde, verliert offene Verkaufsplaene und Angebote.
  gameStateMitVorvertraegen = beendeOffeneWechsel(gameStateMitVorvertraegen, contractEvents.filter((e) => e.eventType === "contract_renewed").map((e) => e.playerId));
  const relationshipEvents = buildPromisedRoleRelationshipEvents(sourceState);
  const relationshipEventIds = new Set(relationshipEvents.map((event) => event.eventId));
  const gameStateWithRelationshipEvents: GameState = {
    ...gameStateMitVorvertraegen,
    playerRelationshipEvents: [
      ...relationshipEvents,
      ...(sourceState.playerRelationshipEvents ?? []).filter((event) => !relationshipEventIds.has(event.eventId)),
    ],
  };

  // KLUB-VERHAELTNIS (23.12., lib/klub/klub-buch.ts): Saison-Anlaesse und Abschiede buchen. `vorher` ist der Stand vor dem Tick (volle Kader),
  // ergaenzt um die Verlaengerungen und gescheiterten Versuche dieses Ticks. Ohne Stempel dieselbe Referenz.
  const vorTick: GameState = {
    ...save.gameState,
    seasonState: {
      ...save.gameState.seasonState,
      contractEvents: [...contractEvents, ...(save.gameState.seasonState.contractEvents ?? [])],
      gescheiterteVerlaengerungen: gameStateWithRelationshipEvents.seasonState.gescheiterteVerlaengerungen,
    },
  };
  const gameStateMitKlubBuch = bucheKlubAbschiede(bucheKlubSaisonende(vorTick, gameStateWithRelationshipEvents), save.gameState);

  return {
    gameState: gameStateMitKlubBuch,
    preview,
    applied: true,
    alreadyApplied: false,
    releasedPlayers,
    renewedPlayers,
    contractEventsWritten,
    dissolutions: dissolutionRun.decisions,
  };
}

/**
 * Token-geprüfter, PERSISTIERENDER Season-End-Vertrags-Tick (Route/Sim-Pfad). Prüft den Confirm-Token,
 * ruft die reine computeSeasonEndContractTick und schreibt das Ergebnis über
 * saveGameStateWithContractEvents. Ist die Alterung für diese Saison bereits gelaufen (z. B. schon über
 * den echten Saisonübergang), ist der Aufruf ein idempotenter No-Op (applied=false, kein Doppel-Tick).
 */
export function applySeasonEndContractTick(
  save: PersistedSaveGame,
  confirmToken: string | null | undefined,
  persistence: PersistenceService,
  previewOverride?: ContractSeasonEndPreview,
  optionen?: SeasonEndContractTickOptionen,
): ContractSeasonEndApplyResult {
  const preview = previewOverride ?? previewSeasonEndContracts(save);
  if (!confirmToken || confirmToken !== preview.confirmToken) {
    return {
      ...preview,
      dryRun: false,
      productiveWrites: true,
      applied: false,
      releasedPlayers: 0,
      renewedPlayers: 0,
      contractEventsWritten: 0,
      blockingReasons: [...preview.blockingReasons, confirmToken ? "contract_preview_stale" : "confirm_token_required"],
    };
  }

  const computation = computeSeasonEndContractTick(save, preview, optionen);
  if (computation.alreadyApplied) {
    // Bereits in dieser Saison gealtert (z. B. über den interaktiven Saisonübergang). Kein zweiter
    // Tick, keine doppelte Cash-Buchung — sauberer No-Op mit Hinweis-Warnung.
    return {
      ...preview,
      dryRun: false,
      productiveWrites: true,
      applied: false,
      releasedPlayers: 0,
      renewedPlayers: 0,
      contractEventsWritten: 0,
      warnings: Array.from(new Set([...preview.warnings, "season_end_contract_tick_already_applied"])),
    };
  }

  saveGameStateWithContractEvents(save, computation.gameState, persistence);

  const dissolutionsAccepted = computation.dissolutions.filter((entry) => entry.decision === "accepted").length;
  return {
    ...preview,
    dryRun: false,
    productiveWrites: true,
    applied: true,
    releasedPlayers: computation.releasedPlayers,
    renewedPlayers: computation.renewedPlayers,
    contractEventsWritten: computation.contractEventsWritten,
    warnings:
      computation.dissolutions.length > 0
        ? Array.from(
            new Set([
              ...preview.warnings,
              `ai_contract_dissolutions:${dissolutionsAccepted}/${computation.dissolutions.length}`,
            ]),
          )
        : preview.warnings,
  };
}

function buildContractActionToken(input: {
  save: PersistedSaveGame;
  action: ContractRenewalAction;
  teamId: string;
  playerId: string;
  contractLength?: number | null;
  offeredSalary?: number | null;
  marketingKlausel?: Werbeklausel | null;
  vertragsPunkte?: VertragsPunkteWahl | null;
}) {
  const entry = input.save.gameState.rosters.find((candidate) => candidate.teamId === input.teamId && candidate.playerId === input.playerId);
  return buildToken({
    saveId: input.save.saveId,
    seasonId: input.save.gameState.season.id,
    scope: `contract_action:${input.action}`,
    payload: [
      input.teamId,
      input.playerId,
      entry?.id ?? "missing",
      entry?.contractLength ?? "missing",
      entry?.salary ?? "missing",
      input.contractLength ?? "-",
      input.offeredSalary ?? "-",
      ...(input.marketingKlausel != null ? [`klausel${input.marketingKlausel}`] : []),
      ...(input.vertragsPunkte !== undefined ? [`punkte${input.vertragsPunkte ? vertragsKennung(input.vertragsPunkte) : "-"}`] : []),
    ].join(":"),
  });
}

/**
 * Der Rosterzeile nach der Unterschrift — EINE Stelle fuer Vorschau (Gehalt je Spieltag) und Schreibweg.
 * `inSaison` ist der Vermerk einer Verlaengerung mitten in der Saison (sonst `null`).
 */
function baueErneuertenEintrag(
  gameState: GameState,
  entry: RosterEntry,
  input: {
    newSalary: number | null;
    nextLength: number;
    shape: ContractShape;
    schedule: RosterEntry["yearlySalarySchedule"];
    inSaison: RosterEntry["inSaisonVerlaengerung"];
  },
): RosterEntry {
  const { newSalary, nextLength, shape, schedule, inSaison } = input;
  return unterschreibeMitKlausel(gameState, {
        ...entry,
        // Massgeblich ist der Jahresplan (30.11.): `salary` = Rate der laufenden Saison, das Jahresgehalt steht in `negotiatedAnnualSalary`.
        salary: gehaltAusJahresplan(schedule, newSalary ?? entry.salary),
        upkeep: gehaltAusJahresplan(schedule, newSalary ?? entry.upkeep),
        // UNTERSCHRIFTSPFAD: Verlaengerung ueber die Vertragsaktion (Mensch wie KI).
        negotiatedAnnualSalary: newSalary ?? entry.negotiatedAnnualSalary ?? entry.salary,
        // HANDGELD (H1): eine neue Unterschrift ersetzt den Vertrag; das alte Handgeld zaehlt nicht mehr zur Apron-Basis.
        handgeld: null,
        contractLength: nextLength,
        /**
         * DIE ENDSAISON — ab hier die Wahrheit ueber die Laufzeit.
         *
         * GEMELDET VON CHRIS: „ich will sie ja eine season verlängern bis ende season 2
         * das muss sauber sein." Sein Vertrag war richtig, das Etikett nicht: der
         * Countdown wird am Ende einer Saison gesenkt, waehrend diese noch die laufende
         * ist — danach heisst eine 1 „noch eine volle Saison", die Statusregel las sie
         * aber weiter als „letzte Saison".
         *
         * Die Endsaison kennt dieses Problem nicht: sie ist eine Tatsache und wird nicht
         * fortgeschrieben. `endSaisonFuerNeuenVertrag` weiss dabei, dass eine Unterschrift
         * im Saisonende-Fenster ab der KOMMENDEN Saison deckt.
         */
        contractEndSeasonNumber:
          endSaisonFuerNeuenVertrag(gameState, nextLength) ?? entry.contractEndSeasonNumber,
        contractShape: shape,
        yearlySalarySchedule: schedule,
        inSaisonVerlaengerung: inSaison ?? entry.inSaisonVerlaengerung ?? null,
        /**
         * DAS GESPEICHERTE STATUS-FELD FOLGT DER ENDSAISON, NICHT DEM COUNTDOWN.
         *
         * `nextLength === 1 ? "expiring" : "active"` war die letzte Stelle, an der Chris'
         * Fall noch falsch herauskam: eine Ein-Saison-Verlaengerung AM SAISONENDE deckt die
         * kommende Saison ab, ist also aktiv — der Countdown allein kann das nicht wissen.
         * Gemessen an seinem Spielstand schrieb diese Zeile „expiring", waehrend die
         * Endsaison daneben korrekt auf 2 stand.
         */
        contractStatus: (() => {
          const ende = endSaisonFuerNeuenVertrag(gameState, nextLength);
          const laufend = getCurrentSeasonNumber(gameState);
          if (ende == null || laufend == null) {
            return nextLength === 1 ? ("expiring" as const) : ("active" as const);
          }
          return ende <= laufend ? ("expiring" as const) : ("active" as const);
        })(),
  } as RosterEntry);
}

/** Vorschau-Block „gilt ab Spieltag N, laeuft bis Ende Saison X“ samt altem und neuem Gehalt (Saison gross, Spieltag klein). */
function baueInSaisonVorschau(input: {
  gameState: GameState;
  entry: RosterEntry;
  player: Player | null;
  newSalary: number;
  nextLength: number;
  shape: ContractShape;
}): ContractInSaisonVorschau {
  const { gameState, entry, player } = input;
  const gesamt = Math.max(1, gesamtSpieltage(gameState));
  const gespielt = gespielteSpieltage(gameState);
  const schedule = buildContractSalarySchedule({
    annualSalary: input.newSalary,
    contractLength: input.nextLength,
    shape: input.shape,
    ...planBeschriftungsBasis(gameState),
  }).yearlySalarySchedule;
  const neuerEintrag = baueErneuertenEintrag(gameState, entry, {
    newSalary: input.newSalary,
    nextLength: input.nextLength,
    shape: input.shape,
    schedule,
    inSaison: null,
  });
  const alt = resolvePlayerEconomyContract({ player, rosterEntry: entry }).salary ?? entry.salary ?? 0;
  const neu = resolvePlayerEconomyContract({ player, rosterEntry: neuerEintrag }).salary ?? input.newSalary;
  const ende = neuerEintrag.contractEndSeasonNumber ?? null;
  return {
    abSpieltag: Math.min(gesamt, gespielt + 1),
    gesamtSpieltage: gesamt,
    endSaisonNummer: ende,
    endSaisonLabel: ende != null ? `Saison ${ende}` : null,
    altesGehaltSaison: roundMoney(alt) ?? 0,
    neuesGehaltSaison: roundMoney(neu) ?? 0,
    altesGehaltProSpieltag: roundMoney(alt / gesamt, 3) ?? 0,
    neuesGehaltProSpieltag: roundMoney(neu / gesamt, 3) ?? 0,
  };
}

/** W6: der Satz am Verhandlungstisch, wenn er weg will (nur mit der Regel). */
function wechselWunschSatz(gameState: GameState, teamId: string, playerId: string): string | null {
  const aufschlag = wechselAufschlag(gameState, playerId, teamId);
  return aufschlag ? `Wechselwunsch offen: Zum Bleiben ${Math.round(aufschlag * 100)} % mehr Gehalt (schon in der Forderung). Fällt weg, wenn die Stimmung wieder stimmt, etwa durch Einsätze und passendes Training.` : null;
}

export function previewContractRenewalAction(eingang: {
  save: PersistedSaveGame;
  teamId: string;
  playerId: string;
  action: ContractRenewalAction;
  contractLength?: number | null;
  offeredSalary?: number | null;
  contractShape?: ContractShape;
  /** Werbeklausel (23.11.): Wahl im Dialog; ohne Angabe entscheidet bei KI-Teams die KI-Regel, sonst Standard. */
  marketingKlausel?: Werbeklausel | null;
  /** ROLLE & KLAUSELN (`vertrags-punkte.md`): `null` = Ausgangslage am Tisch, ohne Angabe (KI, Schnellweg) bleibt alles wie es ist. */
  vertragsPunkte?: VertragsPunkteWahl | null;
  /** GENANNTE FORDERUNG (Spieler-Tisch): wozu er schon Ja gesagt hat. Nur setzen, wenn er auch zur vollen Forderung nicht nein sagt. */
  genannteForderungGehalt?: number | null;
  /** Spieler-Tisch: ohne `verhandlungsInfo` (Saisonbilanz und Raenge, rund 150 ms). Aendert keine Zahl der Verhandlung. */
  ohneRueckschau?: boolean;
  /** Gehaltsbeschwerde: was er wert ist, ohne den Boden „nicht unter dem heutigen Gehalt“ der vorzeitigen Verlaengerung. */
  ohneFruehBoden?: boolean;
}): ContractActionPreview {
  // LIGAKLAUSEL: nach dem Auf-/Abstieg wird ueber das unterschriebene Gehalt verhandelt, nicht ueber das umgestellte.
  const input = { ...eingang, save: mitVerhandlungsBasis(eingang.save) };
  const rosterEntry = input.save.gameState.rosters.find((entry) => entry.teamId === input.teamId && entry.playerId === input.playerId) ?? null;
  const team = input.save.gameState.teams.find((candidate) => candidate.teamId === input.teamId) ?? null;
  const player = input.save.gameState.players.find((candidate) => candidate.id === input.playerId) ?? null;
  const currentContractLength = normalizeLength(rosterEntry?.contractLength);
  /**
   * GEMELDET VON CHRIS: „ich kann die verträge im aktuellen save nicht verlängern obwohl wir in
   * der vertrags phase sind!"
   *
   * Die Regel war um genau ein Jahr daneben. Sie verlangte `contractLength <= 0` — einen Vertrag,
   * der bereits abgelaufen IST. `contractLength` zaehlt aber die Saisons EINSCHLIESSLICH der
   * laufenden: eine 1 heisst „das hier ist seine letzte Saison", und genau dieser Spieler ist der,
   * ueber den am Saisonende entschieden wird. Auf 0 faellt er erst durch die Vertragsalterung,
   * und die laeuft im Saisonuebergang — also NACH dem Fenster, in dem verlaengert werden soll.
   *
   * Am gemeldeten Spielstand (Saison 1, Spieltag 10, Phase `season_end_management`) gemessen:
   * 288 von 339 Vertraegen standen auf Laufzeit 1, kein einziger auf 0. Verlaengerbar war damit
   * NIEMAND — nicht ein Spieler in der ganzen Liga.
   *
   * Der Rest des Spiels rechnete laengst mit der richtigen Bedeutung: die Inbox meldet
   * `contractLength <= 1` als auslaufend, das Auslauf-Board schreibt „Letzte Vertragssaison —
   * endet nach MD10. Verlaengern", und der Knopf in der Kaderansicht traegt im Code den Hinweis,
   * dass „LZ > 1 (noch) blockiert" sei — also LZ 1 ausdruecklich nicht. Nur diese eine Zeile
   * hielt dagegen.
   *
   * WANN es trotzdem nicht beliebig geht, bleibt unveraendert: der Phasen-Riegel
   * (`evaluateGamePhaseAction`) laesst `renew_contract` nur im Saisonende-Fenster und im
   * Saisonstart-Setup zu. Diese Zeile sagt WER, nicht WANN.
   */
  // VORZEITIG (Chris 23.12., Stempel `fruehVerlaengern`): laengere Vertraege gehen auch, mit eigenen Regeln weiter unten.
  const frueh =
    input.action === "renew" && rosterEntry != null && istFruehFall(rosterEntry) && fruehVerlaengernAktivFuer(input.save.gameState);
  const renewalEligible =
    input.action !== "renew" ||
    frueh ||
    currentContractLength <= 1 ||
    rosterEntry?.contractStatus === "renewal_pending" ||
    rosterEntry?.contractStatus === "out_of_contract";
  // Audit R2/V3: Release NUR bei ausgelaufenem Vertrag zulässig. Ein laufender Vertrag (contractLength > 0)
  // hat einen offenen Buyout — Release würde den vollen salePrice ohne Buyout-Abzug auszahlen und damit den
  // regulären Verkauf (netProceeds = salePrice − buyoutCost) unterbieten (Buyout-Umgehung). Unter Vertrag
  // stehende Spieler müssen über den Transfermarkt verkauft werden; nur ausgelaufene Verträge sind releasebar
  // (dann ist der Buyout ohnehin 0, keine Lücke).
  const releaseEligible =
    input.action !== "release" ||
    currentContractLength <= 0 ||
    rosterEntry?.contractStatus === "renewal_pending" ||
    rosterEntry?.contractStatus === "out_of_contract" ||
    rosterEntry?.contractStatus === "released";
  const blockingReasons = [
    !team ? "team_not_found" : null,
    !player ? "player_not_found" : null,
    !rosterEntry ? "player_not_on_team_roster" : null,
    !renewalEligible ? "renewal_only_allowed_at_contract_end" : null,
    !releaseEligible ? "release_only_allowed_at_expired_contract" : null,
    input.action === "release" && istUnverkaeuflich(input.save.gameState, input.playerId) ? "unverkaeuflich" : null,
    rosterEntry?.leihe ? "spieler_nur_geliehen" : null,
    input.action === "renew" && istSportinvalide(input.save.gameState, input.playerId) ? "karriereende_verletzung" : null,
    input.action === "renew" && istFreigegeben(input.save.gameState, rosterEntry) ? "vertrag_freigegeben" : null,
  ].filter((blocker): blocker is string => Boolean(blocker));
  // Dieselbe Vorgabe wie im Apply-Pfad — sonst rechnet die Vorschau eine andere Laufzeit vor, als
  // danach unterschrieben wird. Siehe die Begruendung an `nextLength`.
  const contractLength = gewaehlteLaufzeit(input.save.gameState, rosterEntry, input.contractLength, STANDARD_VERTRAGSLAENGE);
  // VORZEITIG: wer auf mehr hofft, verlangt mehr, und unter dem heutigen Gehalt unterschreibt er nie. Wie die Moral steckt das in der FORDERUNG.
  const hoffnungFaktor = frueh && player && hofftAufMehr(input.save.gameState, player) ? 1 + FRUEH_VERLAENGERN.HOFFNUNG_AUFSCHLAG : 1;
  const vertragsPunkte =
    input.action === "renew" && player && rosterEntry && input.vertragsPunkte !== undefined
      ? verlaengerungsPunkte(input.save.gameState, input.teamId, player, rosterEntry, input.vertragsPunkte, contractLength)
      : null;
  // ERFOLGSGEHALT der KI: ehrgeiziger Spieler in starkem Kader bekommt einen Bonus statt Festgehalt.
  const kiErfolg = input.action === "renew" && player && input.vertragsPunkte === undefined ? kiErfolgsAngebot(input.save.gameState, input.teamId, player.id) : null;
  const punkteFaktor = punkteFaktorVon(vertragsPunkte) * (kiErfolg?.faktor ?? 1);
  // W6: der Aufschlag gilt auch auf den Boden (nicht unter dem heutigen Gehalt), sonst verschluckt der Boden ihn.
  // Erfolgsgehalt senkt auch den Boden: ein Teil des heutigen Gehalts wird zum Bonus (sonst wirkte er bei der fruehen Verlaengerung nie).
  const erfolgsFaktor = kiErfolg?.faktor ?? vertragsPunkte?.erfolg?.faktor ?? 1;
  const fruehBoden =
    frueh && rosterEntry && !input.ohneFruehBoden
      ? fruehGehaltsBodenFuer(input.save.gameState, player, rosterEntry, contractLength) * (1 + wechselAufschlag(input.save.gameState, rosterEntry.playerId, input.teamId)) * erfolgsFaktor
      : null;
  const gehaltsBoden =
    input.action === "renew" && rosterEntry
      ? Math.max(fruehBoden ?? 0, (schmerzgrenzeFuer(input.save.gameState, player, rosterEntry)?.gehalt ?? 0) * erfolgsFaktor) || null
      : null;
  // WÜNSCHE (29.12.): Zusagen aus diesem Angebot, Stimmung ohne Blick auf das Geld (einmal gerechnet).
  const wuensche =
    input.action === "renew" && player && rosterEntry && spielerWuenscheAktiv(input.save.gameState)
      ? wunschKontextFuer(input.save.gameState, input.teamId, player, rosterEntry, vertragsPunkte, istUnzufrieden(input.save.gameState, input.teamId, player.id))
      : null;
  const baueVerhandlung = (moralFaktor: number | null) =>
    input.action === "renew" && rosterEntry
      ? buildNegotiationPreviewForRoster({
          save: input.save,
          team,
          player,
          rosterEntry,
          contractLength,
          offeredSalary: input.offeredSalary ?? null,
          contractShape: input.contractShape ?? "balanced",
          salaryDemandFactor: hoffnungFaktor !== 1 || punkteFaktor !== 1 ? (moralFaktor ?? 1) * hoffnungFaktor * punkteFaktor : moralFaktor,
          fruehBoden,
          genannteForderungGehalt: input.genannteForderungGehalt ?? null,
          wuensche,
        })
      : null;
  let negotiationPreview = baueVerhandlung(null);
  const morale =
    input.action === "renew" && player && rosterEntry
      ? assessPlayerMorale({
          gameState: input.save.gameState,
          playerId: player.id,
          teamId: input.teamId,
          // Die Stimmung misst gegen die Forderung ohne die Regel, sonst belohnte sie denselben Nachlass ein zweites Mal.
          renewalSalaryPreview: negotiationPreview?.wuensche?.heute ?? negotiationPreview?.expectedSalary ?? null,
        })
      : null;
  /**
   * GEZEIGT = GEBUCHT (Chris 30.11., Fall Calista: Vorschau 6,72, gebucht 7,19): die Moral wirkt auf die FORDERUNG. Sie steckt deshalb
   * in `negotiationPreview.expectedSalary` selbst (und im Standardangebot, Verdikt inklusive), nicht erst beim Buchen oben drauf.
   * Was der Dialog als Forderung zeigt, ist damit der Wert, den die Route ohne `offeredSalary` bucht.
   */
  const pokert = negotiationPreview?.gehaltsPoker ?? null;
  const moraleFaktor = pokert ? Math.max(1, morale?.moraleSalaryModifier ?? 1) : (morale?.moraleSalaryModifier ?? 1);
  if (negotiationPreview && moraleFaktor !== 1 && Number.isFinite(moraleFaktor) && moraleFaktor > 0) {
    negotiationPreview = baueVerhandlung(moraleFaktor);
  }
  const moraleAdjustedExpectedSalary = negotiationPreview?.expectedSalary != null ? roundMoney(negotiationPreview.expectedSalary) : null;
  const moraleBlockingReasons = [
    morale?.moraleContractLengthLimit != null && contractLength > morale.moraleContractLengthLimit
      ? "morale_contract_length_limited"
      : null,
    morale?.contractIntent === "refuses_extension" ? "morale_refuses_extension" : null,
    // GEHALTS_POKER: die KI zahlt nicht mehr als GEHALTS_POKER.kiAusstiegAb ueber Wert (auch beim vorzeitigen Verlaengern).
    negotiationPreview?.gehaltsPoker && negotiationPreview.gehaltsPoker.aufschlag > GEHALTS_POKER.kiAusstiegAb && kiAntwortetFuer(input.save.gameState, input.teamId)
      ? "gehaltspoker_ki_ausstieg"
      : null,
    // SOELDNER (Stempel `moralAbsage`): unter dem erhoehten Preis unterschreibt er nicht.
    morale?.soeldnerPreis && input.offeredSalary != null && moraleAdjustedExpectedSalary != null && input.offeredSalary < moraleAdjustedExpectedSalary - 0.05
      ? "morale_soeldner_preis"
      : null,
  ].filter((blocker): blocker is string => Boolean(blocker));
  // ZWEI JA (28.12.): die Spielerseite sperrt fuer alle; die Klubseite nur fuer KI-Klubs, Menschen entscheiden selbst (No-Go nur Hinweis).
  const zweiJa =
    input.action === "renew" && player && rosterEntry
      ? zweiJaFuerKauf(input.save.gameState, {
          playerId: player.id,
          teamId: input.teamId,
          gehaltNeu: negotiationPreview?.offeredSalary ?? moraleAdjustedExpectedSalary,
          gehaltMarkt: moraleAdjustedExpectedSalary,
          laufzeit: contractLength,
          verlaengerung: true,
          mensch: !kiAntwortetFuer(input.save.gameState, input.teamId),
        })
      : null;
  // Zur genannten Zahl hat er schon Ja gesagt: dasselbe Geld bringt ihn nicht mehr zum Nein.
  const genanntErreicht = input.genannteForderungGehalt != null && (input.offeredSalary ?? 0) >= input.genannteForderungGehalt - 0.005;
  moraleBlockingReasons.push(...(zweiJa?.sperren ?? []).filter((sperre) => !(genanntErreicht && sperre === ZWEI_JA_SPIELER_NEIN)));
  const warnings = [
    ...(negotiationPreview?.warnings.filter((warning) => warning !== "preview_only_contract_negotiation") ?? []),
    morale?.contractIntent === "refuses_extension" ? "morale_refuses_extension_risk" : null,
    morale?.contractIntent === "considering_exit" && !morale.nurWechselwunsch ? "morale_exit_risk" : null,
    morale?.moraleContractLengthLimit != null ? "morale_limits_contract_length" : null,
    ...(morale?.warnings ?? []),
    input.action === "release" ? "player_returns_to_free_agent_pool" : null,
    "confirm_required_before_contract_write",
  ].filter((warning): warning is string => Boolean(warning));

  /**
   * EIN ABGELEHNTES ANGEBOT WIRD NICHT UNTERSCHRIEBEN.
   *
   * Das Verdikt lag hier immer schon vor — `negotiationPreview.verdict` — und wurde nur nie gegen
   * den Schreibweg gehalten. `applyContractRenewalAction` haengt an `preview.ok`, der Riegel
   * greift damit auch dort, ohne dass der Apply-Pfad die Regel ein zweites Mal kennen muss.
   * Gegenangebote bleiben ausdruecklich erlaubt: sie sind kein Nein.
   */
  const verdiktBlockingReasons = verdiktBlocker(negotiationPreview?.verdict);

  /**
   * VERLAENGERUNG MITTEN IN DER SAISON (Chris 21.11.): Mindestlaufzeit 2, einmal je Spieler und Saison, keine
   * Saison-1-Draft-Picks, nicht nach dem letzten Spieltag, Rueckweg `OLY_VERLAENGERUNG_IN_SAISON=0`. Dieselben Regeln
   * fuer Mensch und KI, weil beide hier durchlaufen.
   */
  // VORVERTRAG (22.12.): liegen fremde Angebote vor, darf auch ein Draft-Pick in Saison 1 dagegen halten (sonst waere er chancenlos).
  const fremdeAngebote = input.action === "renew" ? vorvertragOffeneAngebote(input.save.gameState, input.playerId).length : 0;
  const inSaisonBlockingReasons =
    input.action === "renew" && rosterEntry
      ? pruefeInSaisonVerlaengerung(input.save.gameState, rosterEntry, contractLength).filter((grund) => !(fremdeAngebote > 0 && grund === "in_season_renewal_draft_s1"))
      : [];

  /**
   * FINANZKONZEPT V2: Gehaltserhoehungen bei Verlaengerungen zaehlen gegen den Gehaltstopf des Vorstands. Hart, Mensch und
   * KI gleich; gleiches oder niedrigeres Gehalt geht immer. Gerechnet wird mit dem Gehalt, das unterschrieben wuerde.
   */
  const vorstandBlockingReasons: string[] = [];
  const basisGehalt =
    rosterEntry != null
      ? (roundMoney(input.offeredSalary ?? moraleAdjustedExpectedSalary ?? negotiationPreview?.expectedSalary ?? verhandlungsBasis(input.save.gameState, rosterEntry).salary) ??
        rosterEntry.salary)
      : 0;
  // WERBEKLAUSEL (23.11.): das Gehalt, das unterschrieben wird, ist das verhandelte Gehalt mit dem Klausel-Faktor (eine Rechenstelle).
  const klauselTraits = player ? alleTraitsVon(player) : [];
  const klauselGewaehlt = input.action === "renew" && player ? klauselFuerVertrag(input.save.gameState, input.teamId, player, input.marketingKlausel) : 0;
  const neuesGehalt = rosterEntry != null ? gehaltMitKlausel(basisGehalt, klauselGewaehlt, klauselTraits) : 0;
  const klauselBlockingReasons =
    input.action === "renew" && player && input.marketingKlausel === 1 && werbeklauselAktiv(input.save.gameState) && !klauselErlaubt(1, klauselTraits)
      ? ["werbeklausel_vom_spieler_abgelehnt"]
      : [];
  const fruehBlockingReasons: string[] = [];
  if (frueh) {
    const sperre = fruehSperrGrund(input.save.gameState, rosterEntry);
    if (sperre) fruehBlockingReasons.push(sperre);
    if (contractLength < fruehMindestLaufzeit(rosterEntry) && sperre !== "early_renewal_max_length") fruehBlockingReasons.push("early_renewal_must_extend");
    if (morale?.contractIntent === "considering_exit" && !morale.nurWechselwunsch) fruehBlockingReasons.push("early_renewal_player_unhappy");
    if (basisGehalt < fruehGehaltsBodenFuer(input.save.gameState, player, rosterEntry, contractLength) * erfolgsFaktor - 0.05) fruehBlockingReasons.push("early_renewal_salary_below_current");
  }
  const vorvertragSperre =
    input.action === "renew" && rosterEntry
      ? vorvertragVerlaengerungsSperre(input.save.gameState, input.playerId, { wechselwille: negotiationPreview?.acceptanceScore, gehalt: neuesGehalt })
      : null;
  if (input.action === "renew" && rosterEntry && team) {
    const vorstand = pruefeVerlaengerungGegenVorstandFreigabe(input.save.gameState, input.teamId, {
      altesGehalt: rosterEntry.salary ?? 0,
      neuesGehalt,
      laufzeit: contractLength,
    });
    if (!vorstand.ok && vorstand.reason) vorstandBlockingReasons.push(vorstand.reason);
  }
  if (input.action === "renew" && rosterEntry && kiUeberEinnahmenAmSaisonende(input.save.gameState, input.teamId, input.playerId, neuesGehalt)) {
    vorstandBlockingReasons.push("ai_renewal_over_income");
  }

  return {
    ok:
      blockingReasons.length === 0 &&
      (negotiationPreview?.blockingReasons.length ?? 0) === 0 &&
      moraleBlockingReasons.length === 0 &&
      vorstandBlockingReasons.length === 0 &&
      inSaisonBlockingReasons.length === 0 &&
      fruehBlockingReasons.length === 0 &&
      !vorvertragSperre &&
      verdiktBlockingReasons.length === 0 &&
      klauselBlockingReasons.length === 0,
    saveId: input.save.saveId,
    seasonId: input.save.gameState.season.id,
    teamId: input.teamId,
    playerId: input.playerId,
    action: input.action,
    confirmToken: buildContractActionToken(input),
    negotiationPreview,
    gehaltsBoden,
    vertragsPunkte: vertragsPunkte?.praemie
      ? { ...vertragsPunkte, praemie: { ...vertragsPunkte.praemie, jeEinsatz: praemieJeEinsatz(neuesGehalt, vertragsPunkte.praemie.neu), gehalt: neuesGehalt } }
      : vertragsPunkte,
    ...(input.action === "release" ? { exitValue: buildContractExitValue(input.save.gameState, player, rosterEntry).exitValue } : {}),
    morale: morale
      ? {
          morale: morale.morale,
          visibleMood: morale.visibleMood,
          smiley: morale.smiley,
          contractIntent: morale.contractIntent,
          salaryModifier: morale.moraleSalaryModifier,
          contractLengthLimit: morale.moraleContractLengthLimit,
          renewalRisk: morale.moraleRenewalRisk,
          reasons: morale.reasons.map((reason) => reason.reasonId),
          suggestedActions: morale.suggestedActions,
          warnings: morale.warnings,
        }
      : null,
    moraleAdjustedExpectedSalary,
    zweiJa: zweiJa?.anzeige ?? null,
    vertragswertAnzeige:
      player && rosterEntry && vertragsPlanAktiv(input.save.gameState)
        ? vertragswertAnzeige(input.save.gameState, input.teamId, player, rosterEntry)
        : null,
    ...verhandlungsZusatz({ save: input.save, teamId: input.teamId, action: input.action, player, rosterEntry, neuesGehalt, contractLength, contractShape: input.contractShape ?? "balanced", frueh, ohneRueckschau: input.ohneRueckschau }),
    fruehVerlaengerung: frueh ? { mindestLaufzeit: fruehMindestLaufzeit(rosterEntry), endSaisonNummer: vertragsEndSaison(input.save.gameState, rosterEntry) } : null,
    // WECHSELSPERRE (23.12.): der Hinweis vor der Unterschrift.
    wechselSperreHinweis: input.action === "renew" && rosterEntry ? verlaengernHinweis(input.save.gameState, input.playerId) : null,
    wechselWunschHinweis: input.action === "renew" && rosterEntry && !fruehBlockingReasons.includes("early_renewal_player_unhappy") ? wechselWunschSatz(input.save.gameState, input.teamId, input.playerId) : null,
    inSaison:
      input.action === "renew" && rosterEntry && istInSaisonModus(input.save.gameState)
        ? baueInSaisonVorschau({ gameState: input.save.gameState, entry: rosterEntry, player, newSalary: neuesGehalt, nextLength: contractLength, shape: input.contractShape ?? "balanced" })
        : null,
    warnings: Array.from(new Set(warnings)),
    blockingReasons: Array.from(
      new Set([
        ...blockingReasons,
        ...(negotiationPreview?.blockingReasons ?? []),
        ...moraleBlockingReasons,
        ...verdiktBlockingReasons,
        ...vorstandBlockingReasons,
        ...inSaisonBlockingReasons,
        ...fruehBlockingReasons,
        ...(vorvertragSperre ? [vorvertragSperre] : []),
        ...klauselBlockingReasons,
      ]),
    ),
    klausel:
      input.action === "renew" && player && rosterEntry && werbeklauselAktiv(input.save.gameState)
        ? {
            gewaehlt: werbeKurveFuer(input.save.gameState) ? werbesatzFuer(input.save.gameState, input.teamId) : klauselGewaehlt,
            ...(werbeKurveFuer(input.save.gameState) ? { teamSatz: true as const } : {}),
            basisGehalt,
            gehalt: neuesGehalt,
            zeilen: klauselZeilen(input.save.gameState, input.teamId, player, basisGehalt, contractLength, moralOhneWerbung(input.save.gameState, player.id, input.teamId), false),
            ...klauselTraitInfo(player),
          }
        : null,
  };
}

/**
 * VERHANDLUNGSFENSTER (28.11.): was das eine Fenster bei der Verlaengerung zusaetzlich zeigt — Leistung und Entwicklung
 * (`baueVerhandlungsInfo`), den Abgang zum Verkaufswert (dieselbe Zahl, die am Vertragsende gebucht wird, `buildContractExitValue`) und die
 * Vertragswert-Einschaetzung des Angebots (W nach Jahresplan gegen Abgang minus Ersatzkosten, wie die KI-Verlaengerung).
 */
function verhandlungsZusatz(input: {
  save: PersistedSaveGame;
  teamId: string;
  action: ContractRenewalAction;
  player: Player | null;
  rosterEntry: RosterEntry | null;
  neuesGehalt: number;
  contractLength: number;
  contractShape: ContractShape;
  frueh: boolean;
  ohneRueckschau?: boolean;
}): Pick<ContractActionPreview, "verhandlungsInfo" | "abgang" | "vertragswertUrteil"> {
  if (input.action !== "renew" || !input.player || !input.rosterEntry) return {};
  const gameState = input.save.gameState;
  // VORZEITIG: ohne Unterschrift laeuft sein Vertrag einfach weiter — es gibt keinen Abgang, gegen den man rechnet.
  const rueckschau = () =>
    input.ohneRueckschau ? null : baueVerhandlungsInfo({ gameState, viewerTeamId: input.teamId, player: input.player!, rosterEntry: input.rosterEntry! });
  if (input.frueh) return { verhandlungsInfo: rueckschau() };
  const exit = buildContractExitValue(gameState, input.player, input.rosterEntry);
  let vertragswertUrteil: ContractActionPreview["vertragswertUrteil"] = null;
  if (vertragsPlanAktiv(gameState) && input.neuesGehalt > 0) {
    const kontext = vertragswertSpieler(gameState, input.teamId, input.player, {
      leistungsFaktor: bracketLeistungsFaktor(gameState, input.player, input.rosterEntry),
      bekannt: true,
    });
    const wert = vertragswert(kontext.spieler, jahresplan(input.neuesGehalt, input.contractLength, input.contractShape)).erwartet;
    const abgang = (exit.exitValue ?? 0) - ersatzKosten(kontext.spieler);
    vertragswertUrteil = { wert: roundMoney(wert) ?? 0, abgang: roundMoney(abgang) ?? 0, lohnt: wert > abgang };
  }
  const verhandlungsInfo = rueckschau();
  return {
    verhandlungsInfo,
    abgang: {
      verkaufswert: exit.exitValue ?? null,
      marktwert: (marktwertModellAktivFuer(gameState) ? marktwertFuer(gameState, input.player) : exit.marketValueAtExit) ?? null,
      // Freigeben (sofort zum Verkaufswert) geht nur bei einem ausgelaufenen Vertrag; sonst laeuft er zum Saisonende aus (Verkauf am Vertragsende).
      freigabeMoeglich:
        (input.rosterEntry.contractLength ?? 1) <= 0 ||
        input.rosterEntry.contractStatus === "renewal_pending" ||
        input.rosterEntry.contractStatus === "out_of_contract",
    },
    vertragswertUrteil,
  };
}

export function applyContractRenewalAction(input: {
  save: PersistedSaveGame;
  teamId: string;
  playerId: string;
  action: ContractRenewalAction;
  confirmToken: string | null | undefined;
  persistence: PersistenceService;
  contractLength?: number | null;
  offeredSalary?: number | null;
  contractShape?: ContractShape;
  marketingKlausel?: Werbeklausel | null;
  vertragsPunkte?: VertragsPunkteWahl | null;
  genannteForderungGehalt?: number | null;
  ohneRueckschau?: boolean;
  source: "manual_contract_renewal" | "ai_contract_renewal" | "manual_player_release" | "ai_player_release";
}) {
  const preview = previewContractRenewalAction(input);
  if (!input.confirmToken || input.confirmToken !== preview.confirmToken) {
    return {
      ...preview,
      applied: false,
      blockingReasons: [...preview.blockingReasons, input.confirmToken ? "contract_action_preview_stale" : "confirm_token_required"],
    };
  }
  if (!preview.ok) {
    return {
      ...preview,
      applied: false,
    };
  }

  // SPIELER-TISCH: hat er am Tisch abgewinkt, unterschreibt er auf keinem anderen Weg (Assistentin, Vormerkung, Winterpause, KI-Uebernahme).
  if (input.action === "renew" && spielerTischGeschlossen(input.save.gameState, input.teamId, input.playerId)) {
    return { ...preview, applied: false, blockingReasons: [...preview.blockingReasons, "spieler_tisch_beendet"] };
  }

  const rosterEntry = input.save.gameState.rosters.find((entry) => entry.teamId === input.teamId && entry.playerId === input.playerId);
  if (!rosterEntry) {
    return {
      ...preview,
      applied: false,
      blockingReasons: [...preview.blockingReasons, "player_not_on_team_roster"],
    };
  }

  /**
   * OHNE ANGABE WIRD NEU VERHANDELT — NICHT DIE ALTE LAUFZEIT FORTGESCHRIEBEN.
   *
   * GEMELDET VON CHRIS: „so jetzt wollte ich xelara verlängern, verhandeln ging sie hat
   * angenommen aber die verlängerung hat nicht funktioniert - oder man sieht es nicht."
   *
   * Sie hat funktioniert — sie schrieb nur `LZ 0 -> 1`, und 1 heisst „auslaufend". Aus seiner
   * Sicht passierte damit nichts. Aus den Vertragsereignissen des Spielstands, 19:27:20 Uhr:
   *
   *     LZ 0 -> 1 · Gehalt 5,00 -> 5,50 · manual_contract_renewal
   *
   * Hier stand `?? rosterEntry.contractLength`. Bei einem Spieler, ueber den gerade entschieden
   * wird, ist das 0 — die Klemme `Math.max(1, ...)` macht daraus 1, also die kuerzestmoegliche
   * Bruecke. Der Fallback schrieb damit ausgerechnet dort das Gegenteil einer Verlaengerung, wo
   * verlaengert werden sollte. Erlaubt gewesen waeren 2 Saisons (Moral-Limit 2, Verdikt `accept`).
   *
   * Die alte Laufzeit ist fuer eine NEUE Unterschrift ohnehin die falsche Auskunft: sie sagt, wie
   * lange der ALTE Vertrag noch lief, nicht wie lange der neue laufen soll. Ohne Angabe gilt
   * deshalb dieselbe Vorgabe wie im Verhandlungsfenster — zwei Saisons.
   */
  const nextLength = gewaehlteLaufzeit(input.save.gameState, rosterEntry, input.contractLength, STANDARD_VERTRAGSLAENGE);
  const basisSalary =
    input.action === "renew"
      ? roundMoney(input.offeredSalary ?? preview.moraleAdjustedExpectedSalary ?? preview.negotiationPreview?.expectedSalary ?? rosterEntry.salary) ?? rosterEntry.salary
      : null;
  // WERBEKLAUSEL (23.11.): dieselbe Stufe und derselbe Faktor wie in der Vorschau (`previewContractRenewalAction`).
  const klauselSpieler = input.save.gameState.players.find((candidate) => candidate.id === input.playerId) ?? null;
  const klauselNeu: Werbeklausel =
    input.action === "renew" && klauselSpieler ? klauselFuerVertrag(input.save.gameState, input.teamId, klauselSpieler, input.marketingKlausel) : 0;
  const newSalary =
    basisSalary != null && klauselSpieler && werbeklauselAktiv(input.save.gameState) ? gehaltMitKlausel(basisSalary, klauselNeu, alleTraitsVon(klauselSpieler)) : basisSalary;
  const nextContractShape = input.contractShape ?? "balanced";
  const nextContractSchedule =
    input.action === "renew"
      ? buildContractSalarySchedule({
          annualSalary: newSalary,
          contractLength: nextLength,
          shape: nextContractShape,
          ...planBeschriftungsBasis(input.save.gameState),
        }).yearlySalarySchedule
      : [];
  const player = input.save.gameState.players.find((candidate) => candidate.id === input.playerId) ?? null;
  /**
   * VERLAENGERUNG MITTEN IN DER SAISON: das neue Gehalt gilt ab dem naechsten Spieltag. Gebucht wird die Saison am
   * Ende in einer Summe — der Vermerk haelt fest, wie viele Spieltage noch zum alten Gehalt liefen, damit nichts
   * rueckwirkend und nichts doppelt gebucht wird (`mischeSaisongehalt` in `getTeamActualSalaryTotal`).
   */
  const inSaisonVermerk: RosterEntry["inSaisonVerlaengerung"] =
    input.action === "renew" && istInSaisonModus(input.save.gameState)
      ? (() => {
          const vorschau = baueInSaisonVorschau({
            gameState: input.save.gameState,
            entry: rosterEntry,
            player,
            newSalary: newSalary ?? rosterEntry.salary,
            nextLength,
            shape: nextContractShape,
          });
          return {
            seasonId: input.save.gameState.season.id,
            spieltageAlt: gespielteSpieltage(input.save.gameState),
            spieltageGesamt: vorschau.gesamtSpieltage,
            altesGehalt: vorschau.altesGehaltSaison,
            neuesGehalt: vorschau.neuesGehaltSaison,
            endSaisonNummer: vorschau.endSaisonNummer,
          };
        })()
      : null;
  const exit = input.action === "release" ? buildContractExitValue(input.save.gameState, player, rosterEntry) : null;
  const event = buildContractEvent({
    seasonId: input.save.gameState.season.id,
    teamId: input.teamId,
    playerId: input.playerId,
    eventType: input.action === "renew" ? "contract_renewed" : "player_released",
    exitValue: exit?.exitValue,
    saleFactor: exit?.saleFactor,
    marketValueAtExit: exit?.marketValueAtExit,
    purchasePrice: exit?.purchasePrice,
    profitLoss: exit?.profitLoss,
    oldSalary: roundMoney(rosterEntry.salary),
    newSalary,
    oldLength: normalizeLength(rosterEntry.contractLength),
    newLength: input.action === "renew" ? nextLength : 0,
    decisionReason: inSaisonVermerk ? `in_season_renewal:ab_spieltag_${inSaisonVermerk.spieltageAlt + 1}` : undefined,
    source: input.source,
  });
  const nextRosters: RosterEntry[] =
    input.action === "renew"
      ? input.save.gameState.rosters.map((entry) =>
          entry.id === rosterEntry.id
            ? mitWechselSperre(input.save.gameState, {
                ...baueErneuertenEintrag(input.save.gameState, entry, {
                  newSalary,
                  nextLength,
                  shape: nextContractShape,
                  schedule: nextContractSchedule,
                  inSaison: inSaisonVermerk,
                }),
                ...(werbeklauselAktiv(input.save.gameState) ? { marketingKlausel: klauselNeu } : {}),
              })
            : entry,
        )
      : input.save.gameState.rosters.filter((entry) => entry.id !== rosterEntry.id);
  const gameState: GameState = {
    ...input.save.gameState,
    teams:
      input.action === "release" && exit?.exitValue != null
        ? input.save.gameState.teams.map((team) =>
            team.teamId === input.teamId
              ? {
                  ...team,
                  cash: roundMoney(team.cash + exit.exitValue!) ?? team.cash + exit.exitValue!,
                }
              : team,
          )
        : input.save.gameState.teams,
    rosters: nextRosters,
    transferHistory:
      input.action === "release" && exit
        ? [
            buildContractExitTransferHistory({
              gameState: input.save.gameState,
              entry: rosterEntry,
              player,
              exit,
              source: input.source,
            }),
            ...input.save.gameState.transferHistory,
          ]
        : input.save.gameState.transferHistory,
    seasonState: {
      ...input.save.gameState.seasonState,
      contractEvents: [event, ...(input.save.gameState.seasonState.contractEvents ?? [])],
    },
  };

  /**
   * Mit der Unterschrift ist die Verhandlung vorbei — ihr Entwurf auch.
   *
   * Auch bei der Freigabe: dann gibt es keinen Vertrag mehr, ueber den zu verhandeln waere. Was
   * der Entwurf sonst anrichtet, steht in `verhandlungs-entwuerfe.ts` — kurz: er redet in die
   * naechste Verhandlung hinein und steht als Vorschauzeile in der Vertraege-Tabelle.
   */
  const ohneEntwurf = entferneEntwurfNachUnterschrift(gameState, {
    teamId: input.teamId,
    playerId: input.playerId,
  });
  // ROLLE & KLAUSELN: die neue Vereinbarung ersetzt die alte (gezeigt = gebucht, dieselbe Ansicht wie in der Vorschau).
  const neuerKaderEintrag = nextRosters.find((entry) => entry.id === rosterEntry.id);
  const standOhneEntwurf =
    input.action === "renew" && preview.vertragsPunkte && newSalary != null
      ? wendeVertragsPunkteAn(ohneEntwurf, {
          playerId: input.playerId,
          teamId: input.teamId,
          ansicht: preview.vertragsPunkte,
          gehalt: newSalary,
          bisSaisonNr: neuerKaderEintrag?.contractEndSeasonNumber ?? abloeseSaisonNr(input.save.gameState.season.id) + nextLength - 1,
          praemieId: `praemie:${event.eventId}`,
          ersetzen: true,
        })
      : ohneEntwurf;
  const kiBoni = input.action === "renew" && !preview.vertragsPunkte && newSalary != null ? kiErfolgsAngebot(input.save.gameState, input.teamId, input.playerId) : null;
  const standMitErfolg = kiBoni
    ? setzeErfolgsBoni(standOhneEntwurf, { id: event.eventId, playerId: input.playerId, teamId: input.teamId, boni: kiBoni.boni, bisSaisonNr: neuerKaderEintrag?.contractEndSeasonNumber ?? abloeseSaisonNr(input.save.gameState.season.id) + nextLength - 1 })
    : standOhneEntwurf;
  // Wechselsperre: mit der Verlaengerung enden auch die offenen Wechsel des Spielers.
  const gameStateOhneEntwurf0 = input.action === "renew" ? beendeOffeneWechsel(standMitErfolg, [input.playerId]) : standMitErfolg;
  // Treueprämie (Office 21.11): bei einer Verlängerung durch den Menschen ODER in seinem Auftrag durch die KI (Halbautomatik/Voll KI:
  // der Mensch hat den Plan gesetzt), aus dem Gehaltstopf. Reine KI-Teams haben keinen Plan, ohne Plan passiert nichts.
  const gameStateOhneEntwurf =
    input.action === "renew" && (input.source === "manual_contract_renewal" || input.source === "ai_contract_renewal")
      ? bucheTreuepraemie(gameStateOhneEntwurf0, input.teamId, input.playerId, newSalary, event.eventId)
      : gameStateOhneEntwurf0;

  saveGameStateWithContractEvents(input.save, gameStateOhneEntwurf, input.persistence);
  return {
    ...preview,
    applied: true,
    contractEvent: event,
  };
}
import { schmerzgrenzeFuer } from "@/lib/contracts/gehalts-schmerzgrenze";
import { freigabeZurueckgenommen, istFreigegeben } from "@/lib/contracts/vertrag-freigeben";
