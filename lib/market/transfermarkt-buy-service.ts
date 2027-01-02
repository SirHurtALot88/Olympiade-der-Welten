import type { GehaltsNachlass } from "@/lib/contracts/gehalts-nachlass";
import type { ZweiJaAnzeige } from "@/lib/wechsel/zwei-ja-spielstand";
import type { KaufZusageKonditionen } from "@/lib/data/olyDataTypes";
import type { ForderungAufschlagAnzeige } from "@/lib/contracts/forderung-aufschlag";
import type { VertragswertAnzeige } from "@/lib/contracts/vertragswert-spielstand";
import type { VerhandlungsInfo } from "@/lib/contracts/verhandlungs-info";
import type { LaufzeitBewertung } from "@/lib/contracts/laufzeit-forderung";
import type { HandgeldInfo } from "@/lib/contracts/handgeld";
import { ActivePlayerStatus, TransferType, type PrismaClient } from "@prisma/client";
import { randomUUID } from "node:crypto";

import { buildActivePlayerId } from "@/lib/db/seed/mappers";
import { db } from "@/src/server/db";
import { resolveSeasonOneMarketBuyBlocker } from "@/lib/season/transfer-season-policy";
import type { ContractShape, ContractYearSalary, GameState, RosterPromisedRole } from "@/lib/data/olyDataTypes";
import type {
  NegotiationDemandBreakdownEntry,
  NegotiationScoreBreakdownEntry,
  NegotiationVerdict,
  PlayerContractPreference,
} from "@/lib/market/contract-negotiation-preview";
import type { KlauselZeile } from "@/lib/marketing/marketing-klausel";
import type { Werbeklausel } from "@/lib/marketing/marketing-modell";
import type { VertragsPunkteAnsicht, VertragsPunkteWahl } from "@/lib/contracts/vertrags-punkte";

type PrismaLike = Pick<
  PrismaClient,
  "save" | "season" | "team" | "teamSeasonState" | "player" | "activePlayer" | "transfer" | "$transaction"
>;

export type TransfermarktBuyParams = {
  saveId: string;
  seasonId: string;
  teamId: string;
  playerId: string;
  /**
   * Optionaler Idempotenz-Schlüssel pro Benutzer-Aktion (z. B. ein Doppelklick oder ein
   * Netzwerk-Retry sendet denselben Schlüssel erneut). Ist er gesetzt, bekommt der
   * Transfer-History-Eintrag eine daraus abgeleitete, deterministische ID; ein zweiter
   * Aufruf mit demselben Schlüssel bucht NICHT erneut (kein doppelter Kaufpreis), sondern
   * meldet den bereits ausgeführten Transfer zurück. Ohne Schlüssel bleibt alles wie bisher.
   */
  idempotencyKey?: string;
  contractLength?: number;
  contractShape?: ContractShape;
  offeredSalary?: number;
  /** Werbeklausel (23.11.): Wahl am Verhandlungstisch; ohne Angabe entscheidet bei KI-Teams die KI-Regel, sonst Standard. */
  marketingKlausel?: Werbeklausel | null;
  promisedRole?: RosterPromisedRole;
  /**
   * VERHANDLUNG-SPIELER (S5, 21.12.): Faktor auf seine Gehaltsforderung aus dem Rollen-Versprechen (`rollenFaktor` in `lib/market/kaderrolle.ts`): mehr Rolle als erwartet = unter 1
   * (er ist billiger), weniger = ueber 1. Nur der Angebotsweg nach dem Spielergespraech setzt ihn; die Forderung wird skaliert, nie das gebotene Gehalt.
   */
  rollenFaktor?: number;
  /**
   * VERTRAGS_PUNKTE (24.12., nur Draft-Tisch): Rolle, Ausstiegsklausel, Einsatzpraemie. `undefined` = nicht beteiligt (Kauf, KI,
   * Wunschliste), `null` = seine Forderung.
   */
  vertragsPunkte?: VertragsPunkteWahl | null;
  transferSource?: string;
  /**
   * Regel `vereinslosSofort`: der Mensch hat „Sofort verpflichten“ gewählt. Nur dann lässt der Kaufweg einen VERTRAGSLOSEN auch bei geschlossenem Fenster durch
   * (`vereinslosSofortLage`); alle anderen Prüfungen bleiben. KI-Wege tragen `transferSource` und brauchen das nicht.
   */
  sofort?: boolean;
  /**
   * KAUF_ZUSAGE (22.12.): NUR VORSCHAU. Rechnet die Verhandlung mit einem Vertragslosen, der erst im nächsten Fenster kommt: das geschlossene
   * Fenster sperrt nicht, andere Zusagen des Teams zählen mit. Der Kaufweg selbst bucht damit nie.
   */
  fuerFenster?: boolean;
  /** KAUF_ZUSAGE: die Einigung, zu deren Konditionen gebucht wird (nur die Ausführung im Fenster, `fuehreKaufVormerkungenAus`). */
  zusage?: KaufZusageKonditionen;
  /** Grund fuer den Transferverlauf (nur Anzeige und Messung, kein Einfluss auf Preis oder Wertung). */
  transferGrund?: string;
  purchasePriceOverride?: number;
  purchasePriceOverrideReason?: string;
  /**
   * Kauf von einem anderen Klub gegen Ablöse (Angebot, Tausch, Spielervermittler). Der Verkauf ist beim Kauf schon gebucht, der Spieler steht also in keinem Kader mehr;
   * ohne diese Angabe hielte `handgeldNurFrei` ihn für vertragslos und legte Handgeld auf die Ablöse.
   */
  klubAbloese?: boolean;
  /** EXTRA-HANDGELD (22.12., Stempel `handgeldAufschlag`): freiwillig mehr Handgeld in C. Ohne Regel oder mit Ablöse wird der Wert ignoriert. */
  handgeldAufschlag?: number;
  /**
   * DIREKTKAUF BEIM AUSLANDSKLUB (22.12., `lib/market/ausland-direktkauf.ts`): der Spieler steht bei diesem Klub unter Vertrag. Der Kauf loest den Vertrag in EINEM Schreibvorgang
   * (Klubkasse + bar gezahlte Abloese, Spieler raus, neuer Vertrag bei uns). Nur der Angebotsweg setzt das.
   */
  auslandKlubId?: string;
  /**
   * ABLOESE-RATEN (21.12., lib/finance/abloese-raten.ts): Kauf mit Anzahlung und Raten. `sofort` wird bei der Unterschrift bar gezahlt (Kasse, Transferverlauf `abloeseSofort`),
   * `saisonAnteil` ist der Teil, der in dieser Saison vom Topf abgeht (Anzahlung plus Rate dieser Saison) und gegen die Vorstandsfreigabe geprueft wird.
   * Der volle Preis bleibt `purchasePriceOverride`. Nur der Angebotsweg setzt das.
   */
  abloeseRaten?: { sofort: number; saisonAnteil: number };
  /** TRANSFER_GELD_SOFORT: der Wechsel ist vereinbart und schon bezahlt; Geld, Vorstand, Kaderplatz und Gespraech sperren ihn nicht mehr. Nie aus dem Client. */
  vereinbart?: boolean;
  allowRecentlySoldRebuyOverride?: boolean;
  /**
   * Root-cause fix (2026-07-04, W-W chronically stuck below hardMin — see
   * outputs/real-engine-s1s5-final/progress-log.md): SOLD_PLAYER_SEASON_COOLDOWN_BLOCKER (any team
   * sold this player already this season) has no override anywhere, unlike the same-team-specific
   * `allowRecentlySoldRebuyOverride`. That cooldown exists to stop healthy teams from speculative
   * sell-then-immediately-rebuy churn — a reasonable rule for the normal buy/sell pipeline. But the
   * emergency-roster-repair fallback (chunked-redraft-topup-service.ts, mode
   * "preseason_roster_repair") is a last-resort mechanism that only ever runs for a team still below
   * hardMin after every earlier tier (unified engine, regular repair) has failed. On a late-season
   * save the free-agent pool's cheap tier can be thin enough that a below-hardMin team's entire
   * legal candidate shortlist is a single player — and losing that one candidate to an unrelated
   * team's independent sale in the same session permanently strands the repair with no fallback of
   * its own, since retrying doesn't change the (correct, by design) cooldown. This flag lets a
   * caller explicitly accept that trade-off for a specific, narrowly-scoped case (a team still below
   * its absolute roster minimum), without weakening the cooldown for any regular buy.
   */
  bypassSoldThisSeasonCooldown?: boolean;
  /** KI-TAUSCH (lib/ai/ki-tausch.ts): Gehalt des Spielers, den dieses Team im selben Wechsel schon abgegeben hat; der Vorstand rechnet das Gehalt netto (Zuwachs statt Brutto). */
  tauschGehalt?: number;
  /**
   * NUR der Liga-Draft (`lib/draft/liga-draft-dienst.ts`) setzt das (19.11., Chris: „direkt gepickt zu den Konditionen die
   * angegeben sind, also gehalt und marktwert“): gebucht wird GENAU das angezeigte Gehalt (`salaryDemand`), ohne Verhandlungs-
   * Verdikt und ohne Laufzeit-Zuschlag. Ablöse, Kasse, Kadergrenzen, Vorstand und alle anderen Prüfungen bleiben. Jeder andere
   * Kaufweg lässt es weg und rechnet wie bisher.
   */
  draftFestkonditionen?: boolean;
  /**
   * DRAFT_LAUFZEIT (23.12.): die Länge hat ein Mensch beim Draft-Pick gewählt, also gilt ihr Preis (`draftLaufzeitFaktor`) und ein gleichmäßiger
   * Jahresplan. KI und Auto-Pick picken ohne diese Marke mit 1 Saison; ihre Länge kommt im Nachlauf am Draft-Ende.
   */
  draftLaufzeitPreis?: boolean;
  /**
   * DRAFT_VERHANDLUNG (24.12.): Draft-Pick ueber den Verhandlungstisch (zusammen mit `draftFestkonditionen`: die Abloese bleibt der
   * Draft-Preis ohne Handgeld, Gehalt und Vertrag werden verhandelt und das Verdikt gilt).
   */
  draftVerhandlung?: boolean;
  fastLocalBatch?: boolean;
  localRunContext?: unknown;
  deferPersist?: boolean;
};

export type DraftSteckbrief = {
  alter: number | null;
  /** Nur bei voller Aufdeckung, z. B. „Im Abbau“. */
  alterWort: string | null;
  /** Stärke und Potenzial wie in der Scout-Mappe (dieselbe Zahl, dieselbe Skala). */
  staerke: { von: number; bis: number; exakt: boolean } | null;
  potenzial: { von: number; bis: number; exakt: boolean } | null;
  /** Farbgrenzen der Mappe (sieben Stufen). */
  grenzen: { staerke: number[] | null; potenzial: number[] | null; disziplin: number[] | null };
};

export type TransfermarktBuyPreview = {
  /** FESTE VERKÄUFE (22.12.): sichere Verkäufe, mit denen die Einigung gerechnet ist; `noetig` = ohne sie ginge sie nicht. */
  festeVerkaeufe?: { namen: string[]; erloes: number; gehalt: number; noetig: boolean } | null;
  canBuy: boolean;
  /** ZWEI JA (28.12.): was Spieler und Klub sagen; `null`, wenn die Regel nicht gilt. */
  zweiJa?: ZweiJaAnzeige | null;
  blockingReasons: string[];
  warnings: string[];
  player: {
    id: string;
    name: string;
    className: string;
    race: string;
  } | null;
  team: {
    id: string;
    name: string;
    shortCode: string;
  } | null;
  cashBefore: number | null;
  cashAfter: number | null;
  salaryBefore: number | null;
  salaryAfter: number | null;
  marketValueBefore: number | null;
  marketValueAfter: number | null;
  rosterBefore: number | null;
  rosterAfter: number | null;
  purchasePrice: number | null;
  salary: number | null;
  contractLength: number;
  contractShape?: ContractShape;
  promisedRole?: RosterPromisedRole | null;
  currentValue: number | null;
  joinedSeasonId: string;
  expectedSalary?: number | null;
  baseExpectedSalary?: number | null;
  demandMultiplier?: number | null;
  offeredSalary?: number | null;
  /** Werbeklausel (23.11.): Gehalt, das unterschrieben wird (verhandeltes Gehalt mit Klausel-Faktor); fehlt ohne Regel `klausel-v2`. */
  gehaltMitKlausel?: number | null;
  /** VERTRAGS_PUNKTE: Rolle und Klauseln am Draft-Tisch; fehlt an allen anderen Wegen. */
  vertragsPunkte?: VertragsPunkteAnsicht | null;
  /**
   * Vertragswert-Anzeige (Stempel `vertragsPlan`, Chris 25.11.): Erwartung besser/gleich/schlechter im Scouting-Nebel gestuft und
   * Formkarten-Beitrag, aus derselben Rechenstelle wie die KI. Nur fuer Kaeufe, die ein Mensch anstoesst.
   */
  vertragswertAnzeige?: VertragswertAnzeige | null;
  /** Verhandlungsfenster (28.11.): Leistung, Entwicklung, Kaderrang im Nebel (`baueVerhandlungsInfo`); nur fuer Kaeufe eines Menschen. */
  verhandlungsInfo?: VerhandlungsInfo | null;
  /** Laufzeit-Forderung (28.11.): Fenster, Aufschlag und Absage fuer die angebotene Laufzeit; `null` ohne Regel. */
  laufzeitForderung?: LaufzeitBewertung | null;
  /** Nur Vorschau am Draft-Tisch (02.01.): seine Gehaltsforderung fuer 1 bis 5 Saisons. */
  forderungJeLaufzeit?: (number | null)[];
  /** HANDGELD (H1, Stempel `handgeldRegel`): einmalig bei Unterschrift aus der Kasse, nie Teil der Ablöse; `null` ohne Regel. */
  handgeld?: HandgeldInfo | null;
  /** EXTRA-HANDGELD (22.12.): darf der Mensch hier freiwillig drauflegen, und wie viel mehr Gehalt zählt es für die Zusage (Anteil)? */
  handgeldAufschlagMoeglich?: boolean;
  /** DRAFT_VERHANDLUNG: was das Team über den Spieler weiß (Alter, Stärke, Potenzial), statt der im Startdraft leeren Vorsaisons. */
  draftSteckbrief?: DraftSteckbrief | null;
  handgeldBonus?: number;
  /** Aufschlaege auf die Forderung (V4): Ego, Talent (nur als Wort), Interessenten; `null` ohne Aufschlag. */
  forderungAufschlaege?: ForderungAufschlagAnzeige | null;
  /** GEHALTSNACHLASS (24.12.): warum er beim Gehalt nachgibt. */
  gehaltsNachlass?: { titel: string; gruende: string[]; stufe: GehaltsNachlass["stufe"] } | null;
  /** Werbeklausel (23.11.): gewaehlte Stufe und die drei Zeilen der Verhandlung (Gehalt, Team-Anteil, Werbegeld, Saldo); `null` ohne Regel. */
  /** `teamSatz`: Star-Kurve, die eine Zeile zeigt den Werbesatz des Teams (nur Anzeige). */
  klausel?: { gewaehlt: Werbeklausel; teamSatz?: boolean; zeilen: KlauselZeile[]; ablehnung: string | null; loyal: boolean } | null;
  offerRatio?: number | null;
  yearlySalarySchedule?: ContractYearSalary[];
  totalSalary?: number | null;
  roundingAdjustment?: number | null;
  buyoutCost?: number | null;
  bracket?: number | null;
  teamFit?: number | null;
  acceptanceScore?: number | null;
  acceptChance?: number | null;
  counterChance?: number | null;
  rejectChance?: number | null;
  /** K (verhandlung-rework.md Abschnitt 1, Achse C) — Konditionen-Aufschlag in Gehaltsprozent. */
  conditionsAdjustmentPct?: number | null;
  /** D * R_rej — unter diesem Gehalt bricht die Verhandlung ohne Gegenangebot ab. */
  rejectThresholdSalary?: number | null;
  /** D * R_money — reine Geld-Schwelle. */
  moneyThresholdSalary?: number | null;
  /** D * R_full — "Zusage ab X", die feste Schwelle fuer den Tooltip. */
  acceptThresholdSalary?: number | null;
  /** D * P (Stolz-Kappe) — mehr fordert der Spieler nie selbst. */
  prideCapSalary?: number | null;
  /** Deterministisches Verdikt; steuert negotiateBuy() im Client statt eines argmax ueber die
   *  drei Anzeige-Prozente. */
  verdict?: NegotiationVerdict | null;
  /** Geld-Gegenangebot (nur bei verdict === "counter_money"); wird angezeigt, NICHT ins eigene
   *  Angebot zurueckgeschrieben (das war die Ratsche, Abschnitt 4.1). */
  counterSalary?: number | null;
  /** Konditionen-Gegenangebot (nur bei verdict === "counter_conditions"). */
  counterConditions?: { contractLength: number; contractShape: ContractShape } | null;
  /**
   * Trotz und Erwiderung (verhandlung-rework.md Abschnitt 9.1/9.3).
   * `baseDemandSalary` ist die Forderung OHNE Aufschlag — der Dialog zeigt beide Zahlen
   * ("Forderung: 10,00 → 10,30"), sonst waere der Aufschlag unsichtbar und damit Willkuer.
   */
  baseDemandSalary?: number | null;
  defianceSurchargePct?: number;
  pendingDefianceSurchargePct?: number;
  concededFromLastCounter?: boolean;
  contractPreference?: PlayerContractPreference | null;
  demandBreakdown?: NegotiationDemandBreakdownEntry[];
  negotiationScoreBreakdown?: NegotiationScoreBreakdownEntry[];
  negotiationReasons?: string[];
  negotiationWarnings?: string[];
  negotiationBlockingReasons?: string[];
  dealPressure?: {
    happinessPressure: number | null;
    trustRisk: number | null;
    pushPressure: number | null;
    signals: string[];
  } | null;
};

export type TransfermarktBuyExecuteResult = TransfermarktBuyPreview & {
  activePlayerCreated: boolean;
  transferCreated: boolean;
  teamSeasonStateUpdated: boolean;
  activePlayerId: string | null;
  transferId: string | null;
  /**
   * Nur beim erfolgreichen LOKALEN Kauf (nicht Prisma, nicht der Fast-Batch-Pfad für AI-Massenkäufe)
   * gesetzt: der volle, bereits persistierte Spielstand direkt nach dem Kauf — inkl. der vom
   * Persistenz-Layer vergebenen neuen `saveVersion` und materialisierten Ableitungen (siehe
   * `persistTransfermarktGameState` in transfermarkt-local-service.ts). Der Buy-Endpunkt kompaktiert
   * ihn (dieselbe `compactFoundationInitialGameState`-Funktion wie der State-Endpunkt) und hängt ihn
   * der Antwort an, damit der Client danach nicht den gesamten Spielstand neu über das Netz holen muss.
   * Bleibt es undefined, fällt der Client auf den bisherigen vollen Reload zurück.
   */
  gameStateAfter?: GameState;
};

type ResolvedBuyContext = {
  preview: TransfermarktBuyPreview;
  teamSeasonState: {
    id: string;
    saveId: string;
    seasonId: string;
    teamId: string;
    cash: number;
  } | null;
  playerAttributes: {
    marketValue: number;
    salaryDemand: number;
  } | null;
};

function normalizeContractLength(value: number | undefined) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return 1;
  }

  return Math.max(1, Math.round(value));
}

async function resolveBuyContext(
  database: PrismaLike,
  params: TransfermarktBuyParams,
): Promise<ResolvedBuyContext> {
  const contractLength = normalizeContractLength(params.contractLength);
  const [save, season, team, teamSeasonState, player, activePlayerScopeRows, currentRosterRows] = await Promise.all([
    database.save.findUnique({
      where: { id: params.saveId },
    }),
    database.season.findUnique({
      where: { id: params.seasonId },
    }),
    database.team.findUnique({
      where: { id: params.teamId },
    }),
    database.teamSeasonState.findUnique({
      where: {
        saveId_seasonId_teamId: {
          saveId: params.saveId,
          seasonId: params.seasonId,
          teamId: params.teamId,
        },
      },
    }),
    database.player.findUnique({
      where: { id: params.playerId },
      select: {
        id: true,
        name: true,
        className: true,
        race: true,
        attributes: {
          select: {
            marketValue: true,
            salaryDemand: true,
          },
        },
      },
    }),
    database.activePlayer.findMany({
      where: {
        saveId: params.saveId,
        seasonId: params.seasonId,
        OR: [{ playerId: params.playerId }],
      },
      select: {
        id: true,
        playerId: true,
        teamId: true,
      },
    }),
    database.activePlayer.findMany({
      where: {
        saveId: params.saveId,
        seasonId: params.seasonId,
        teamId: params.teamId,
      },
      select: {
        id: true,
        salary: true,
        currentValue: true,
        purchasePrice: true,
      },
    }),
  ]);

  const blockingReasons: string[] = [];
  const warnings: string[] = [];

  if (!save) {
    blockingReasons.push("save_not_found");
  }
  if (!season) {
    blockingReasons.push("season_not_found");
  }
  if (save && season && season.saveId !== save.id) {
    blockingReasons.push("season_not_in_save");
  }
  if (!team) {
    blockingReasons.push("team_not_found");
  }
  if (!teamSeasonState) {
    blockingReasons.push("team_season_state_not_found");
  }
  if (!player) {
    blockingReasons.push("player_not_found");
  }
  if (player && !player.attributes) {
    blockingReasons.push("player_attribute_missing");
  }
  if (activePlayerScopeRows.some((row) => row.playerId === params.playerId)) {
    blockingReasons.push("player_not_free_agent_in_scope");
    blockingReasons.push("active_player_duplicate");
  }

  const purchasePrice = player?.attributes?.marketValue ?? null;
  const salary = player?.attributes?.salaryDemand ?? null;
  const rosterBefore = currentRosterRows.length;
  const salaryBefore = currentRosterRows.reduce((sum, row) => sum + row.salary, 0);
  const marketValueBefore = currentRosterRows.reduce(
    (sum, row) => sum + (row.currentValue ?? row.purchasePrice ?? 0),
    0,
  );
  const cashBefore = teamSeasonState?.cash ?? null;
  const rosterLimit = teamSeasonState?.rosterLimit ?? null;

  if (purchasePrice == null || purchasePrice <= 0) {
    blockingReasons.push("market_value_missing");
  }
  if (salary == null || salary <= 0) {
    blockingReasons.push("salary_demand_missing");
  }
  if (rosterLimit != null && rosterBefore >= rosterLimit) {
    blockingReasons.push("roster_limit_reached");
  }
  if (cashBefore != null && purchasePrice != null && cashBefore < purchasePrice) {
    blockingReasons.push("insufficient_cash");
  }
  if (contractLength !== 1) {
    warnings.push("contract_length_override_in_effect");
  }
  const seasonOneMarketBlocker = resolveSeasonOneMarketBuyBlocker(params.seasonId, params.transferSource);
  if (seasonOneMarketBlocker) {
    blockingReasons.push(seasonOneMarketBlocker);
  }

  const canBuy = blockingReasons.length === 0;

  return {
    teamSeasonState: teamSeasonState
      ? {
          id: teamSeasonState.id,
          saveId: teamSeasonState.saveId,
          seasonId: teamSeasonState.seasonId,
          teamId: teamSeasonState.teamId,
          cash: teamSeasonState.cash,
        }
      : null,
    playerAttributes: player?.attributes
      ? {
          marketValue: player.attributes.marketValue,
          salaryDemand: player.attributes.salaryDemand,
        }
      : null,
    preview: {
      canBuy,
      blockingReasons,
      warnings,
      player: player
        ? {
            id: player.id,
            name: player.name,
            className: player.className,
            race: player.race,
          }
        : null,
      team: team
        ? {
            id: team.id,
            name: team.name,
            shortCode: team.shortCode,
          }
        : null,
      cashBefore,
      cashAfter: canBuy && cashBefore != null && purchasePrice != null ? cashBefore - purchasePrice : cashBefore,
      salaryBefore,
      salaryAfter: canBuy && salary != null ? salaryBefore + salary : salaryBefore,
      marketValueBefore,
      marketValueAfter:
        canBuy && purchasePrice != null ? marketValueBefore + purchasePrice : marketValueBefore,
      rosterBefore,
      rosterAfter: canBuy ? rosterBefore + 1 : rosterBefore,
      purchasePrice,
      salary,
      contractLength,
      currentValue: purchasePrice,
      joinedSeasonId: params.seasonId,
    },
  };
}

export async function previewTransfermarktBuy(
  params: TransfermarktBuyParams,
  database: PrismaLike = db as PrismaLike,
): Promise<TransfermarktBuyPreview> {
  const context = await resolveBuyContext(database, params);
  return context.preview;
}

export async function executeTransfermarktBuy(
  params: TransfermarktBuyParams,
  database: PrismaLike = db as PrismaLike,
): Promise<TransfermarktBuyExecuteResult> {
  const context = await resolveBuyContext(database, params);
  if (!context.preview.canBuy || !context.teamSeasonState || !context.playerAttributes) {
    return {
      ...context.preview,
      activePlayerCreated: false,
      transferCreated: false,
      teamSeasonStateUpdated: false,
      activePlayerId: null,
      transferId: null,
    };
  }

  const playerAttributes = context.playerAttributes;
  const activePlayerId = buildActivePlayerId(params.saveId, params.seasonId, params.playerId);
  const transferId = `transfer-buy:${randomUUID()}`;

  await database.$transaction(async (tx) => {
    await tx.activePlayer.create({
      data: {
        id: activePlayerId,
        saveId: params.saveId,
        seasonId: params.seasonId,
        teamId: params.teamId,
        playerId: params.playerId,
        status: ActivePlayerStatus.active,
        contractLength: context.preview.contractLength,
        salary: playerAttributes.salaryDemand,
        upkeep: playerAttributes.salaryDemand,
        purchasePrice: playerAttributes.marketValue,
        currentValue: playerAttributes.marketValue,
        joinedSeasonId: params.seasonId,
      },
    });

    await tx.transfer.create({
      data: {
        id: transferId,
        saveId: params.saveId,
        seasonId: params.seasonId,
        playerId: params.playerId,
        fromTeamId: null,
        toTeamId: params.teamId,
        type: TransferType.buy,
        fee: playerAttributes.marketValue,
        salary: playerAttributes.salaryDemand,
        marketValue: playerAttributes.marketValue,
        remainingContractLength: context.preview.contractLength,
        happenedAt: new Date(),
      },
    });

    await tx.teamSeasonState.update({
      where: {
        saveId_seasonId_teamId: {
          saveId: params.saveId,
          seasonId: params.seasonId,
          teamId: params.teamId,
        },
      },
      data: {
        cash: {
          decrement: playerAttributes.marketValue,
        },
      },
    });
  });

  return {
    ...context.preview,
    activePlayerCreated: true,
    transferCreated: true,
    teamSeasonStateUpdated: true,
    activePlayerId,
    transferId,
  };
}
