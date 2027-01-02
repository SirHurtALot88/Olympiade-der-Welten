import { arenaRegelFuerNeueSaison } from "@/lib/arena/arena-regel";
import { kaderUeberhangSperrgruende, raeumeKaderUeberhang } from "@/lib/market/fenster-ueberhang-schluss";
import { buchePraegungSaisonende } from "@/lib/persoenlichkeit/praegung";
import { stemplePotenzialUnsicher } from "@/lib/resolve/potenzial-unsicher";
import { stempleGeldLuecken } from "@/lib/resolve/geld-luecken";
import { stempleKaufMitAbfindung } from "@/lib/resolve/kauf-mit-abfindung";
import { zahleAuslandRueckfluss } from "@/lib/schatten/schatten-spielstand";
import { vorstandAusgleichDerSaison } from "@/lib/sponsors/geld-luecken-vorstand";
import { ensureNulaOnProjectSuicide } from "@/lib/foundation/ensure-nula-on-project-suicide";
import { mitAktuellerPotenzialObergrenze } from "@/lib/training/matchday-training-accumulator";
import { rechneSpielerWirtschaftNeu } from "@/lib/player-formulas/market-value-apply";
import { geldNebenkostenDerSaison } from "@/lib/sponsors/geld-plan-nebenkosten";
import { stempleGeldRestStandVorab } from "@/lib/sponsors/geld-rest-spielstand";
import { stempleGeldPlanKosten } from "@/lib/resolve/geld-plan-kosten";
import { stempleGeldRestSaisonwechsel } from "@/lib/resolve/geld-rest";
import { stelleSommerUrteile } from "@/lib/finance/sommer-urteil";
import { stempleTopstarFans } from "@/lib/resolve/topstar-fans";
import { stempleMarketingWachstum } from "@/lib/resolve/marketing-wachstum";
import { stempleLohnWachstumSaisonwechsel } from "@/lib/resolve/lohn-wachstum";
import { ereignisBuchNachSaisonwechsel } from "@/lib/ereignisse/buch";
import { ausblickVon } from "@/lib/ereignisse/katalog-liga-welt";
import { ereignisseAktivFuer } from "@/lib/resolve/ereignisse";
import { bucheKaderRegelZumSaisonwechsel, kaderRegelFuerNeueSaison } from "@/lib/resolve/kader-regel";
import { arenaStaendeFuerSaisonwechsel } from "@/lib/arena/arena-stand";
import { kapitaenRegelFuerNeueSaison } from "@/lib/resolve/kapitaen-regel";
import { kapitaenFaktorenSchalter } from "@/lib/resolve/kapitaen-faktoren";
import { kapitaensProfilFuerNeueSaison } from "@/lib/resolve/kapitaens-profil";
import { feierRegelFuerNeueSaison } from "@/lib/feier/feier-regel";
import { medaillenRegelFuerNeueSaison } from "@/lib/medaillen/medaillen-regel";
import { moralFuerSaisonwechsel } from "@/lib/medaillen/medaillen-modell";
import { awardsRegelFuerNeueSaison } from "@/lib/awards/awards-regel";
import { awardsWirkungFuerSaisonwechsel } from "@/lib/awards/awards-vergabe";
import { baueLeistungsErwartung } from "@/lib/training/entwicklung-tag";
import { marketingStempelFuerSaisonwechsel } from "@/lib/marketing/marketing-team";
import { kreditRegelFuerNeueSaison, kreditSaisonwechsel } from "@/lib/finance/kredit-raten";
import { WECHSEL_FENSTER_NICHT_GEOEFFNET, wechselFensterNochZuOeffnen } from "@/lib/market/transfer-wechsel-fenster";
import { createHash, randomUUID } from "node:crypto";

import { vertragsentscheidungSperrgruende } from "@/lib/contracts/vertragsentscheidung";
import { aufAbsteigerPlaetzeAusSaisonwechsel, vorjahrAnteileFuerSaisonwechsel, wirtschaftsRegelnFuerNeueSaison } from "@/lib/resolve/wirtschafts-regeln";
import { wertungsSkalenFuerSpielmodus } from "@/lib/resolve/wertungs-skalen";
import { formkartenRegelFuerSpielmodus } from "@/lib/resolve/formkarten-regel";
import { entwicklungsRegelFuerSpielmodus } from "@/lib/resolve/entwicklung-regel";
import { verblasseSpielerBeziehungen } from "@/lib/beziehungen/spieler-beziehungen";
import { imSelbenKader } from "@/lib/beziehungen/zusammenwachsen";
import { schreibeLigaAnsehenFort } from "@/lib/liga/liga-ansehen";
import { menschenTeilAktiv, ruesteMenschenTeileNach } from "@/lib/resolve/menschen-regel";
import { kiStufenNachSaisonwechsel } from "@/lib/resolve/ki-stufen";
import { trainingsVorliebenFuerSpielmodus } from "@/lib/resolve/trainings-vorlieben";
import { formRegelFuerNeueSaison } from "@/lib/resolve/form-regel";
import { ausruestungRegelFuerNeueSaison } from "@/lib/ausruestung/ausruestung-regel";
import { raeumeAusruestungAuf } from "@/lib/ausruestung/ausruestung-ausruesten";
import { belastungsRegelFuerNeueSaison } from "@/lib/fatigue/belastung-regel-stempel";
import { finanzenJeSpieltagFuerNeueSaison } from "@/lib/finance/finanzen-je-spieltag";
import { resetPlayerFormForNewSeason } from "@/lib/morale/form-moral-modifikator";
import { previewSeasonEndContracts } from "@/lib/contracts/contract-renewal-service";
import { computeSeasonEndContractTickMitVerkaufsabsicht } from "@/lib/contracts/ki-verkaufsabsicht-saisonende";
import { buildFormCardSeasonUsageAudit, buildGeneratedFormCardRecordsForSeason } from "@/lib/lineups/legacy-lineup-modifiers";
import type { Fixture, GameState, PreSeasonWorkflowLogRecord, SeasonSnapshotTeamRecord, SeasonState, StandingRecord, TeamCaptainRecord } from "@/lib/data/olyDataTypes";
import { previewFacilitySeasonEndFinance } from "@/lib/facilities/facility-season-end-service";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import type { PersistedSaveGame, PersistenceService } from "@/lib/persistence/types";
import { normalizePlayerBaselineRecord } from "@/lib/players/player-baseline-service";
import {
  previewSeasonEndProgressionBatch,
  runSeasonEndProgressionBatch,
  type SeasonEndProgressionBatchResult,
} from "@/lib/progression/season-end-progression-batch";
import {
  buildSeasonSeededDisciplineSchedule,
  getActiveSeasonDisciplineRepeatCount,
} from "@/lib/season/season-discipline-schedule";
import { buildSeasonFixtureSchedule } from "@/lib/season/season-fixture-schedule";
import { getLeagueTeamIds, isLeagueSplitActive, type LeagueTier } from "@/lib/season/league-split";
import { applyLeagueMovementOnce } from "@/lib/season/league-movement-service";
import { plaetzeNachLigawechsel } from "@/lib/season/startplatz-ligawechsel";
import { startplatzLigaAktivFuer } from "@/lib/resolve/startplatz-liga";
import { playoffVorSaisonwechsel } from "@/lib/season/playoff-arena";
import { buildCoreStatsFromDisciplineRatings } from "@/lib/training/season-end-progression-preview";
import { buildLeagueDisciplineRatingsWithAttributeOverrides } from "@/lib/player-formulas/discipline-rating-engine";
import { buildPrizeMoneyPreview } from "@/lib/season/prize-money-preview";
import {
  buildSeasonSnapshotDryRun,
  patchSeasonSnapshotCashCarryOver,
  upsertSeasonSnapshotRecord,
} from "@/lib/season/season-snapshot-service";
import { advanceSeasonEconomyFactorWindow, parseSalaryFactorPatternEnv } from "@/lib/season/season-economy-factors";
import { weltBoerseUebergangAktiv } from "@/lib/resolve/welt-boerse";
import { refreshTeamObjectiveState } from "@/lib/board/team-season-objectives-service";
import { buildCaptainRecordForPlayer } from "@/lib/morale/team-captain-service";
import { advanceScoutIntelTick } from "@/lib/scouting/facility-scout-pipeline-service";
import { advanceSponsorContractsForNewSeason } from "@/lib/sponsor/sponsor-contract-lifecycle";
import { stempleSponsorLos } from "@/lib/resolve/sponsor-los";
import { sponsorRegelFuerSpielmodus } from "@/lib/resolve/sponsor-regel";
import { stempleVorlaeufig } from "@/lib/sponsors/sponsor-topf-stichtag";
import { kaderGroessen } from "@/lib/sponsors/geld-rest-spielstand";
import { stempleAlterRegel } from "@/lib/resolve/alter-regel";
import { ergaenzeLebenslaeufe } from "@/lib/alter/lebenslauf";
import { gebeWiedergeburtenMitNeuberechnung } from "@/lib/alter/karriere-ende-saisonwechsel";
import { fuehreKarriereEndenAus } from "@/lib/alter/karriere-ende";
import { uebertragFuerSaisonwechsel } from "@/lib/sponsors/sponsor-topf-uebertrag";
import { ueberfuehreAltvertraege } from "@/lib/sponsors/sponsor-topf-wahl";

import { advanceTeamBeliebtheitForSeasonTransition } from "@/lib/economy/team-beliebtheit";
import {
  buildSponsorChoiceSummary,
  chooseSponsorOfferForAiTeams,
  ensureSeasonSponsorOffers,
  regenerateSponsorOffersForSeason,
} from "@/lib/sponsor/sponsor-offer-service";
import { getSeasonSponsorCashTotal, previewSponsorSettlement } from "@/lib/sponsor/sponsor-settlement-service";
import type { PlayerGeneratorAttributeName, PlayerGeneratorAttributes } from "@/lib/data/olyDataTypes";
import { resolvePlayerEconomyContract } from "@/lib/foundation/player-economy-contract";
import { matrixStandFuer } from "@/lib/player-generator/matrix-stand";

export const PRESEASON_NEXT_SEASON_SETUP_CONFIRM_TOKEN = "APPLY_PRESEASON_NEXT_SEASON_SETUP";

/** Neutral felt-pressure the board's carried record is reset to at a season boundary (5/10 = neutral). */
const NEUTRAL_BOARD_PERCEIVED_PRESSURE = 5;

export type PreSeasonWorkflowStepId =
  | "season_review"
  | "season_rewards"
  | "sponsor_choice"
  | "facilities"
  | "player_development"
  | "preseason_management"
  | "transfer_window_session"
  | "transfer_sell_phase"
  | "contract_renewal"
  | "transfer_buy_phase"
  | "next_season_setup"
  | "next_season_ready";

export type PreSeasonWorkflowStep = {
  stepId: PreSeasonWorkflowStepId;
  label: string;
  status: "ready" | "warning" | "blocked" | "preview_only" | "applied";
  productive: boolean;
  summary: Record<string, number | string | boolean | null>;
  warnings: string[];
  blockingReasons: string[];
  confirmToken: string | null;
};

export type PreSeasonWorkflowPreview = {
  ok: boolean;
  dryRun: true;
  productiveWrites: false;
  saveContext: {
    saveId: string;
    seasonId: string;
    nextSeasonId: string;
    nextSeasonLabel: string;
    gamePhase: string;
  };
  controlSummary: {
    manualTeams: number;
    aiTeams: number;
    passiveTeams: number;
  };
  steps: PreSeasonWorkflowStep[];
  warnings: string[];
  blockingReasons: string[];
};

export type PreSeasonWorkflowApplyResult = Omit<PreSeasonWorkflowPreview, "dryRun" | "productiveWrites"> & {
  dryRun: false;
  productiveWrites: true;
  applied: boolean;
  appliedStepId: PreSeasonWorkflowStepId | null;
  auditLogId: string | null;
};

export type PreSeasonProgressionMaterializationResult = SeasonEndProgressionBatchResult;

function roundValue(value: number, digits = 2) {
  return Number(value.toFixed(digits));
}

function toFiniteNumber(value: number | null | undefined) {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

const ATTRIBUTE_KEYS: PlayerGeneratorAttributeName[] = [
  "power",
  "health",
  "stamina",
  "intelligence",
  "awareness",
  "determination",
  "speed",
  "dexterity",
  "charisma",
  "will",
  "spirit",
  "torment",
];

function normalizePlayerAttributes(
  attributes: Partial<Record<PlayerGeneratorAttributeName, number | null>> | undefined,
): PlayerGeneratorAttributes | null {
  if (!attributes) return null;
  const values = Object.fromEntries(ATTRIBUTE_KEYS.map((key) => [key, attributes[key]])) as Partial<
    Record<PlayerGeneratorAttributeName, number | null>
  >;
  if (!ATTRIBUTE_KEYS.every((key) => toFiniteNumber(values[key]) != null)) {
    return null;
  }
  return values as PlayerGeneratorAttributes;
}

function coolOffFreeAgentXp(value: number | null | undefined) {
  const current = toFiniteNumber(value);
  if (current == null || current <= 0) return 0;
  return Math.max(0, Math.round(current * 0.72) - 2);
}

function advancePlayerMoraleCarryState(gameState: GameState) {
  const rosterByPlayerId = new Map(gameState.rosters.map((entry) => [entry.playerId, entry] as const));
  return (gameState.playerMoraleState ?? []).map((entry) => {
    const activeRoster = rosterByPlayerId.get(entry.playerId) ?? null;
    if (activeRoster) {
      return {
        ...entry,
        teamId: activeRoster.teamId,
        inactiveSeasons: 0,
      };
    }

    return {
      ...entry,
      inactiveSeasons: (entry.inactiveSeasons ?? 0) + 1,
    };
  });
}

export function applySeasonBaselineProgression(
  gameState: GameState,
  // `completedSeasonId` bleibt in der Signatur (Aufrufer/Tests übergeben ihn), wird hier aber nicht
  // mehr ausgewertet: Die Season-End-Progression rostered Spieler ist zu diesem Zeitpunkt bereits über
  // runSeasonEndProgressionBatch (materializeSeasonEndProgressionBeforeNextSeason) auf die Attribute
  // angewandt. Es gibt daher keinen "progressiert / nicht progressiert"-Fall mehr, der hier verzweigen
  // müsste — ALLE Spieler (rostered wie Free Agents) behalten schlicht ihren aktuellen Wert. Die frühere
  // Multi-Season-Free-Agent-Abwertung (Drift Richtung playerBaselines) ist entfernt (siehe unten).
  _options: { completedSeasonId?: string } = {},
) {
  const rosterPlayerIds = new Set(gameState.rosters.map((entry) => entry.playerId));
  const baselineByPlayerId = new Map(
    (gameState.playerBaselines ?? []).map((baseline) => {
      const normalized = normalizePlayerBaselineRecord(baseline);
      return [normalized.playerId, normalized] as const;
    }),
  );
  const nextMarketValueByPlayerId = new Map<string, number | null>();

  // Discipline ratings are league-relative (computed by ranking every player against the whole
  // league per discipline, see buildLeagueDisciplineRatingsWithAttributeOverrides). The previous
  // implementation called buildPreviewDisciplineRatingsFromAttributes — which re-ranks the ENTIRE
  // league from scratch for every discipline — once per player inside this .map(), making the
  // whole function O(players^2 * disciplines). With ~3000 players and 20 disciplines that is on
  // the order of hundreds of millions of allocations (each ranking pass allocates fresh arrays/
  // Maps and calls Object.entries per player) and manifests as a many-minutes-long hang — easily
  // mistaken for an infinite loop — during the S1->S2 season transition (full pipeline only; the
  // lightweight/fast transfer-pipeline path skips this function entirely).
  //
  // Fix: compute every changed player's post-drift attributes first (pass 1, O(players)), batch
  // the league-wide discipline ranking into a SINGLE call across all changed players at once
  // (O(players * disciplines * log players)), then apply the looked-up ratings per player
  // (pass 2, O(players)).
  type PendingPlayerUpdate = {
    baseline: ReturnType<typeof normalizePlayerBaselineRecord>;
    isRostered: boolean;
    nextAttributePatch: PlayerGeneratorAttributes;
    /** null mirrors the old short-circuit in buildPreviewDisciplineRatingsFromAttributes: skip
     * the league ranking lookup entirely and keep the player's existing disciplineRatings. */
    attributesAfter: PlayerGeneratorAttributes | null;
    nextMarketValue: number;
    nextDisplayMarketValue: number;
    nextSalaryDemand: number;
    nextDisplaySalary: number;
  };
  const attributesAfterByPlayerId = new Map<string, PlayerGeneratorAttributes>();
  const pendingByPlayerId = new Map<string, PendingPlayerUpdate>();

  for (const player of gameState.players) {
    const baseline = baselineByPlayerId.get(player.id);
    if (!baseline) {
      continue;
    }

    const isRostered = rosterPlayerIds.has(player.id);
    // Multi-Season-Free-Agent-Abwertung ENTFERNT: Früher drifteten unrostered Spieler jede Season 12%
    // zurück Richtung playerBaselines (Attribute, MW, Gehalt). Das ist raus — sowohl rostered als auch
    // Free Agents behalten jetzt schlicht ihren aktuellen (organisch entwickelten) Wert. So können sich
    // Spieler mit dem Potential-System frei organisch entwickeln, ohne dass ein entlassener, hochgezogener
    // Spieler künstlich auf seinen Ursprungswert zurückgezogen wird. Das Baseline dient nur noch als
    // Fallback für fehlende Attributwerte (und für bracketLabel weiter unten).
    const nextAttributePatch = Object.fromEntries(
      ATTRIBUTE_KEYS.map((attribute) => {
        const currentValue = toFiniteNumber(player.attributeSheetStats?.[attribute]);
        return [attribute, currentValue ?? baseline.attributes[attribute]];
      }),
    ) as PlayerGeneratorAttributes;
    const attributesAfter = normalizePlayerAttributes({
      ...(player.attributeSheetStats ?? {}),
      ...nextAttributePatch,
    });
    if (attributesAfter) {
      attributesAfterByPlayerId.set(player.id, attributesAfter);
    }
    const currentEconomy = resolvePlayerEconomyContract({ player });
    const nextMarketValue = player.marketValue ?? currentEconomy.marketValue;
    const nextDisplayMarketValue =
      player.displayMarketValue ?? player.marketValue ?? currentEconomy.marketValue;
    const nextSalaryDemand = player.salaryDemand ?? currentEconomy.salary;
    const nextDisplaySalary = player.displaySalary ?? player.salaryDemand ?? currentEconomy.salary;

    pendingByPlayerId.set(player.id, {
      baseline,
      isRostered,
      nextAttributePatch,
      attributesAfter,
      nextMarketValue,
      nextDisplayMarketValue,
      nextSalaryDemand,
      nextDisplaySalary,
    });
  }

  // Single league-wide discipline ranking pass covering every changed player's post-drift
  // attributes at once (see comment above pendingByPlayerId for why this must not run per-player).
  const leagueRatingsByPlayerId = buildLeagueDisciplineRatingsWithAttributeOverrides(
    gameState.players,
    matrixStandFuer(gameState),
    attributesAfterByPlayerId,
  );

  const players = gameState.players.map((player) => {
    const pending = pendingByPlayerId.get(player.id);
    if (!pending) {
      return player;
    }
    const {
      baseline,
      isRostered,
      nextAttributePatch,
      attributesAfter,
      nextMarketValue,
      nextDisplayMarketValue,
      nextSalaryDemand,
      nextDisplaySalary,
    } = pending;
    const nextDisciplineRatings = attributesAfter
      ? (leagueRatingsByPlayerId.get(player.id) ?? player.disciplineRatings ?? {})
      : (player.disciplineRatings ?? {});

    nextMarketValueByPlayerId.set(player.id, nextDisplayMarketValue ?? nextMarketValue ?? null);

    return {
      ...player,
      attributeSheetStats: {
        ...(player.attributeSheetStats ?? {}),
        ...nextAttributePatch,
      },
      disciplineRatings: nextDisciplineRatings,
      previousDisciplineRatings: player.disciplineRatings,
      currentDisciplineValues: nextDisciplineRatings,
      disciplineDelta: undefined,
      coreStats: buildCoreStatsFromDisciplineRatings({
        disciplines: gameState.disciplines,
        disciplineRatings: nextDisciplineRatings,
        fallback: player.coreStats,
      }),
      marketValue: nextMarketValue,
      displayMarketValue: nextDisplayMarketValue,
      salaryDemand: nextSalaryDemand,
      displaySalary: nextDisplaySalary,
      bracketLabel: baseline.bracket ?? player.bracketLabel,
      currentXP: isRostered ? player.currentXP : coolOffFreeAgentXp(player.currentXP),
      trainingMode: null,
      // Anti-cheese Teil B (B.4): clear the per-matchday training accumulator alongside trainingMode /
      // fatigue so the new season starts a fresh mode-count/fatigue tally.
      seasonTrainingAccumulator: null,
      // Entwicklung neu: aus dem Verlauf der ausgehenden Saison die Leistungs-Erwartung fuer die Prognose der naechsten (nur Prognose).
      leistungsErwartung: baueLeistungsErwartung(player.seasonTrainingAccumulator),
      // Fatigue an der Saisongrenze für ALLE Spieler auf 0 zurücksetzen — konsistent mit dem geleerten
      // seasonTrainingAccumulator. player.fatigue ist zusammengesetzt aus Match-Fatigue + der
      // aufgelaufenen Trainings-Fatigue-Schicht (siehe matchday-training-accumulator). Wird der
      // Accumulator geleert, aber die volle Vorsaison-Fatigue eines Free Agents behalten, startete der
      // Free Agent mit stale/aufgeblähter Fatigue OHNE zugehörigen Accumulator. Rostered Spieler wurden
      // schon immer auf 0 gesetzt; Free Agents werden jetzt genauso normalisiert.
      fatigue: 0,
    };
  });

  return {
    ...gameState,
    players,
    playerMoraleState: advancePlayerMoraleCarryState(gameState),
    ...(gameState.playerFormState ? { playerFormState: resetPlayerFormForNewSeason(gameState.playerFormState) } : {}),
    rosters: gameState.rosters.map((entry) => {
      const nextMarketValue = nextMarketValueByPlayerId.get(entry.playerId);
      if (nextMarketValue == null) return entry;
      return {
        ...entry,
        currentValue: nextMarketValue,
      };
    }),
  };
}

/**
 * Audit R2/V5: Saison-Grenzen-Resets, die im vollen Übergang Teil von applySeasonBaselineProgression sind
 * (trainingMode/seasonTrainingAccumulator/fatigue je Spieler + Moral-Carry) — extrahiert, damit der FAST-
 * Pfad (OLY_TRANSFER_PIPELINE_FAST, Sims/Long-Run) sie ebenfalls anwenden kann. Ohne diesen Reset trug der
 * FAST-Pfad die per-Matchday-Trainings-Fatigue und den Accumulator der Vorsaison in die neue Saison, wodurch
 * Sim-Läufe mit aufgeblähter Fatigue/stale Accumulator starteten und gegenüber dem Normalpfad drifteten.
 * Bewusst schlank: NUR die Grenz-Resets, KEINE teure Attribut-/Marktwert-Neuberechnung.
 */
export function applySeasonBoundaryPlayerResets(gameState: GameState): GameState {
  return {
    ...gameState,
    players: gameState.players.map((player) => ({
      ...player,
      trainingMode: null,
      seasonTrainingAccumulator: null,
      leistungsErwartung: baueLeistungsErwartung(player.seasonTrainingAccumulator),
      fatigue: 0,
    })),
    playerMoraleState: advancePlayerMoraleCarryState(gameState),
    ...(gameState.playerFormState ? { playerFormState: resetPlayerFormForNewSeason(gameState.playerFormState) } : {}),
  };
}

function materializeSeasonEndProgressionBeforeNextSeason(
  save: PersistedSaveGame,
  persistence: PersistenceService,
): PreSeasonProgressionMaterializationResult {
  /**
   * Nicht zweimal entwickeln.
   *
   * Der Saisonende-Assistent laesst den Schritt „Spielerentwicklung" seit Kurzem selbst rechnen —
   * damit die neuen Marktwerte VOR dem Transferfenster feststehen und man nicht zu Preisen
   * verkauft, die der Spieler schon nicht mehr hat. Lief er dort, ist die Arbeit getan; ein
   * zweiter Durchgang hier gaebe jedem Spieler seinen Saisonsprung doppelt.
   *
   * Der Marker haengt an der ABGESCHLOSSENEN Saison-Id, nicht an einem Ja/Nein-Schalter: nur so
   * bleibt er ueber Saisongrenzen hinweg richtig und blockiert die Entwicklung der naechsten
   * Saison nicht.
   */
  if (save.gameState.seasonTransition?.progressionAppliedForSeasonId === save.gameState.season.id) {
    return {
      save,
      teamsProcessed: 0,
      teamsApplied: 0,
      humanOrganicTeams: 0,
      aiPlannedTeams: 0,
      aiOrganicFallbackTeams: 0,
      playerEventsCreated: 0,
      warnings: ["season_end_progression_already_applied_in_transition_step"],
      blockingReasons: [],
    };
  }
  return runSeasonEndProgressionBatch({ save, persistence, persistFinalState: false });
}

function parseSeasonNumber(season: GameState["season"]) {
  const fromId = season.id.match(/(\d+)$/)?.[1];
  const fromName = season.name.match(/(\d+)$/)?.[1];
  return Math.max(1, Number(fromId ?? fromName ?? season.year ?? 1) || 1);
}

function buildNextSeasonContext(gameState: GameState) {
  const nextNumber = parseSeasonNumber(gameState.season) + 1;
  return {
    nextSeasonNumber: nextNumber,
    nextSeasonId: `season-${nextNumber}`,
    nextSeasonLabel: `Season ${nextNumber}`,
  };
}

function buildConfirmToken(input: { saveId: string; fromSeasonId: string; nextSeasonId: string; teamCount: number; rosterCount: number }) {
  return createHash("sha256")
    .update([input.saveId, input.fromSeasonId, input.nextSeasonId, input.teamCount, input.rosterCount].join(":"))
    .digest("hex");
}

function getTeamControlMode(save: PersistedSaveGame, teamId: string) {
  const setting = save.gameState.seasonState.teamControlSettings?.[teamId]?.controlMode;
  if (setting === "ai" || setting === "passive" || setting === "manual") return setting;
  const team = save.gameState.teams.find((entry) => entry.teamId === teamId);
  return team?.humanControlled ? "manual" : "ai";
}

function getSalaryTotal(gameState: GameState, teamId: string) {
  return roundValue(gameState.rosters.filter((entry) => entry.teamId === teamId).reduce((sum, entry) => sum + (entry.salary ?? 0), 0));
}

function buildZeroStandings(gameState: GameState): Record<string, StandingRecord> {
  // Endrang der ABGESCHLOSSENEN Saison (gameState = save.gameState mit finalen Standings) als `startplatz`
  // in die neue Saison tragen. Ohne diesen Carry fällt ab Season 2 (a) der Auf-/Absteiger-Bonus im Preisgeld
  // aus (start_rank_source_missing) UND (b) das Sponsor-Verbesserungsziel wird gegen den statischen
  // Budget-Rang statt den echten Vorsaison-Endrang gemessen → kumulierender Economy-Skew. rankDiff startet
  // bei 0 (noch kein Spieltag in der neuen Saison).
  const previousStandings = gameState.seasonState.standings ?? {};
  const alteRaenge = gameState.teams.map((team, index) => {
    const previousRank = previousStandings[team.teamId]?.rank;
    return { teamId: team.teamId, rank: typeof previousRank === "number" && Number.isFinite(previousRank) ? previousRank : index + 1 };
  });
  // Regel `startplatzLiga`: nach Auf-/Abstieg zaehlt der Platz in der neuen Liga, nicht der Rang aus der alten.
  const nachWechsel = startplatzLigaAktivFuer(gameState) ? plaetzeNachLigawechsel(gameState, alteRaenge) : null;
  return Object.fromEntries(
    alteRaenge.map((team) => {
      const startplatz = nachWechsel?.get(team.teamId) ?? team.rank;
      return [
        team.teamId,
        {
          points: 0,
          rank: startplatz,
          startplatz,
          rankDiff: 0,
        } satisfies StandingRecord,
      ];
    }),
  );
}

function buildSeasonFixtures(input: { seasonId: string; matchdayIds: string[]; teamIds: string[] }): Fixture[] {
  if (input.teamIds.length < 2) {
    return [];
  }

  return input.matchdayIds.map((matchdayId, index) => ({
    id: `fixture:${input.seasonId}:${matchdayId}`,
    homeTeamId: input.teamIds[index % input.teamIds.length] ?? input.teamIds[0],
    awayTeamId: input.teamIds[(index + 1) % input.teamIds.length] ?? input.teamIds[1],
    matchdayId,
    status: "scheduled" as const,
  }));
}

function signatureSchedule(entries: NonNullable<SeasonState["disciplineSchedule"]>) {
  return entries
    .map((entry) => `${entry.discipline1?.disciplineId ?? "-"}:${entry.discipline2?.disciplineId ?? "-"}`)
    .join("|");
}

function isTransferPipelineFastMode() {
  return process.env.OLY_TRANSFER_PIPELINE_FAST === "1";
}

/**
 * Trägt den Saison-Kapitän automatisch in die Folge-Season, sofern der Spieler noch
 * im Kader steht. So muss der Kapitän nicht jedes Jahr neu benannt werden – die
 * Wahl wird nur noch (optional) bestätigt oder über einen Hinweis geändert.
 * Kapitäne der abgelaufenen Season werden verworfen, wenn der Spieler das Team
 * verlassen hat (dann greift die Neubenennungs-Pflicht im Game-Flow).
 */
function carryOverTeamCaptains(previousGameState: GameState, nextSeasonId: string): TeamCaptainRecord[] {
  const previousSeasonId = previousGameState.season.id;
  // Nur die Datensätze der gerade abgelaufenen Season behalten – sie werden in der
  // Folge-Season für die Absetzungs-Historie (Ex-Kapitän-Malus) gebraucht.
  const previousSeasonRecords = (previousGameState.teamCaptains ?? []).filter(
    (record) => record.seasonId === previousSeasonId,
  );
  const carried: TeamCaptainRecord[] = [];
  for (const record of previousSeasonRecords) {
    const stillOnRoster = previousGameState.rosters.some(
      (entry) => entry.teamId === record.teamId && entry.playerId === record.playerId,
    );
    if (!stillOnRoster) {
      continue;
    }
    const player = previousGameState.players.find((entry) => entry.id === record.playerId);
    if (!player) {
      continue;
    }
    const refreshed = buildCaptainRecordForPlayer(previousGameState, record.teamId, player);
    // KAPITAENS-PROFIL (07.12.): der Vize kommt mit, solange er im Kader steht; der Wechsel der alten Saison verfaellt (zur Saisonpause
    // ist die Wahl frei). Der Profil-Schnappschuss wird beim naechsten Laden frisch gerechnet.
    const vizeBleibt =
      record.vizePlayerId && previousGameState.rosters.some((entry) => entry.teamId === record.teamId && entry.playerId === record.vizePlayerId)
        ? record.vizePlayerId
        : null;
    carried.push({
      ...refreshed,
      seasonId: nextSeasonId,
      source: "carried_over",
      vizePlayerId: vizeBleibt,
      vizePlayerName: vizeBleibt ? record.vizePlayerName ?? null : null,
    });
  }
  return [...previousSeasonRecords, ...carried];
}

function buildNextSeasonGameState(
  inputSaveVorKarriereEnde: PersistedSaveGame,
  opts?: { transferPipelineFast?: boolean },
): { gameState: GameState; auditLog: PreSeasonWorkflowLogRecord } {
  const transferPipelineFast = opts?.transferPipelineFast ?? isTransferPipelineFastMode();
  // GELD_REST (24.12.): Kadergroessen VOR Karriereende und Vertragsende. Bis dahin rechnet die Vorab-Schaetzung der neuen Saison fehlende Plaetze mit (sonst zahlt sie vor den Nachverpflichtungen zu wenig).
  const kaderVorher = kaderGroessen(inputSaveVorKarriereEnde.gameState);
  // GELD_PLAN_KOSTEN (26.12.): Zinsen, Wartung, Ereignisse, Behandlung der abgeschlossenen Saison, gerechnet bevor der Wechsel Buecher kuerzt.
  const nebenkostenVorher = geldNebenkostenDerSaison(inputSaveVorKarriereEnde.gameState, inputSaveVorKarriereEnde.gameState.season.id);
  // GELD_LUECKEN (28.12.): Vorstandsziele der abgeschlossenen Saison gegen den Plan.
  const vorstandAusgleichVorher = vorstandAusgleichDerSaison(inputSaveVorKarriereEnde.gameState);
  for (const snap of inputSaveVorKarriereEnde.gameState.seasonState.seasonSnapshots ?? []) {
    if (snap.seasonId !== inputSaveVorKarriereEnde.gameState.season.id) continue;
    for (const t of snap.teamSnapshots ?? []) kaderVorher[t.teamId] = Math.max(kaderVorher[t.teamId] ?? 0, t.rosterCountEnd ?? 0);
  }
  // KARRIEREENDE (A4, 21.12., Stempel `karriereEnde`): normalerweise lief es schon im Schritt Spielerentwicklung des Assistenten (idempotent ueber das Buch). Wer den Saisonwechsel
  // ohne den Assistenten erreicht (Sim, Schnellpfad), bekommt es hier nachgeholt, VOR dem Vertrags-Tick (ein Rentner wird nie verlaengert). Ohne Regel dieselbe Referenz.
  // PRAEGUNG (30.12.): lief normalerweise im Assistenten (idempotent); wer ihn ueberspringt, bekommt sie hier, VOR Karriereende und Vertrags-Tick.
  // Ein Fehler sperrt den Saisonstart nicht: dann geht es mit dem unveraenderten Stand weiter.
  let gameStateGepraegt = inputSaveVorKarriereEnde.gameState;
  try {
    gameStateGepraegt = buchePraegungSaisonende(inputSaveVorKarriereEnde.gameState);
  } catch (error) {
    console.warn(`praegung_failed:${error instanceof Error ? error.message : "unknown"}`);
  }
  const gameStateMitKarriereEnden = fuehreKarriereEndenAus(inputSaveVorKarriereEnde.saveId, gameStateGepraegt);
  const inputSave: PersistedSaveGame =
    gameStateMitKarriereEnden === inputSaveVorKarriereEnde.gameState ? inputSaveVorKarriereEnde : { ...inputSaveVorKarriereEnde, gameState: gameStateMitKarriereEnden };
  // KERN DES SAISON-LOOPS: Vertragsalterung GENAU EINMAL pro echtem Saisonübergang anwenden. Der Tick
  // schreibt contractLength/Status/Gehaltsplan fort, lässt 0-Jahres-Verträge auslaufen (Free-Agent-
  // Exit-Cash fließt in team.cash) und fährt KI-Verlängern/-Freigeben. Menschen-Teams altern EBENSO
  // (kein Verlust der Vertragsalterung), ihre auslaufenden Verträge bleiben aber "renewal_pending" —
  // die KI-Entscheidung greift nur für KI-Teams. Idempotent über einen preSeasonWorkflowLogs-Marker je
  // fromSeasonId: wurde der Tick vorher schon über den (Vorschau-)Schritt contract_renewal / den Sim-
  // Apply angewandt und persistiert (und der Save vor dem Übergang neu geladen), ist dies ein No-Op —
  // kein Doppel-Tick, keine doppelte Cash-Buchung. Der Tick läuft VOR der Rest-Pipeline (Baseline-Drift
  // für frisch freigesetzte Free Agents, Sponsoren, Kader-Neuaufbau), damit diese auf dem gealterten
  // Kader/Cash aufsetzen und nichts doppelt zählen.
  const contractTick = computeSeasonEndContractTickMitVerkaufsabsicht(inputSave);
  const saveNachVertragsalterung: PersistedSaveGame = contractTick.applied
    ? { ...inputSave, gameState: contractTick.gameState }
    : inputSave;
  /**
   * DIE BUCHUNGSGRENZE ZWISCHEN DEN SAISONS — hier und nirgends sonst.
   *
   * Der Schnappschuss haelt `cashEnd` fest, wo Chris es haben will: nach der kompletten
   * Saisonabrechnung, vor der Oeffnung des Transfermarkts. Die Vertragsalterung eine Zeile darueber
   * bucht danach aber noch einmal auf die Kasse — und zwar auf die ALTE Saison: auslaufende
   * Vertraege gehen als `contract_exit` mit der alten `seasonId` in die Transferhistorie, ihr
   * Abloesewert landet erst jetzt auf `team.cash` (am Live-Abbild: 54 Abgaenge, +1085,24 C, 0,7 s
   * nach dem Schnappschuss). Wer den Kontostand der Folgesaison auf `cashEnd` verankert, verankert
   * ihn also auf einer Zahl, die das Team so nie mitgenommen hat.
   *
   * Genau hier ist der einzige Punkt, an dem jede Buchung der alten Saison durch ist und noch keine
   * der neuen stattgefunden hat (Sponsor-`base_first`, Kaderfuellung und Kaeufe der neuen Saison
   * kommen alle weiter unten und tragen die NEUE `seasonId`). Deshalb steht der Schnitt hier.
   */
  const carryOver = patchSeasonSnapshotCashCarryOver(
    saveNachVertragsalterung.gameState,
    saveNachVertragsalterung.gameState.season.id,
  );
  const save: PersistedSaveGame = carryOver.patched
    ? { ...saveNachVertragsalterung, gameState: carryOver.gameState }
    : saveNachVertragsalterung;
  const { nextSeasonId, nextSeasonLabel, nextSeasonNumber } = buildNextSeasonContext(save.gameState);
  const previousSchedule = save.gameState.seasonState.disciplineSchedule ?? [];
  /**
   * W2 — DIE FOLGESAISON ERBT DIE LÄNGE, UND MIT IHR DIE HALBSERIEN. War die abgelaufene Saison eine
   * 20-Spieltage-Battle-Saison (`isDoubledBattleSeason`), wird auch die neue mit `repeat: 2` gebaut —
   * sonst bekäme sie 20 `matchdayIds`, aber nur 20 Disziplin-Slots für 40 (zehn leere Spieltage).
   * Jeder Manager-Save und jeder 10-Spieltage-Battle-Save (Alt-Save, keine Migration) bleibt bei
   * `repeat` 1 und damit beim exakt gleichen Aufruf wie vorher.
   */
  const seasonRepeat = getActiveSeasonDisciplineRepeatCount(save.gameState);
  const repeatOption = seasonRepeat === 2 ? { repeat: seasonRepeat } : {};
  let schedulePlan = buildSeasonSeededDisciplineSchedule({
    saveId: save.saveId,
    seasonId: nextSeasonId,
    disciplines: save.gameState.disciplines,
    matchdayCount: save.gameState.season.matchdayIds.length || 10,
    ...repeatOption,
  });
  let scheduleRerollCount = 0;
  while (
    previousSchedule.length > 0 &&
    signatureSchedule(previousSchedule) === signatureSchedule(schedulePlan.entries) &&
    scheduleRerollCount < 8
  ) {
    scheduleRerollCount += 1;
    schedulePlan = buildSeasonSeededDisciplineSchedule({
      saveId: save.saveId,
      seasonId: nextSeasonId,
      disciplines: save.gameState.disciplines,
      matchdayCount: save.gameState.season.matchdayIds.length || 10,
      scheduleVersion: `season-setup-v2-reroll-${scheduleRerollCount}`,
      ...repeatOption,
    });
  }
  const matchdayIds = schedulePlan.matchdayIds;
  const firstMatchdayId = matchdayIds[0] ?? `${nextSeasonId}-matchday-1`;
  const scheduleSameAsPrevious =
    previousSchedule.length > 0 &&
    signatureSchedule(previousSchedule) === signatureSchedule(schedulePlan.entries);
  const economyFactors = advanceSeasonEconomyFactorWindow({
    saveId: save.saveId,
    fromSeasonId: save.gameState.season.id,
    toSeasonId: nextSeasonId,
    seasonState: save.gameState.seasonState,
    // No-op for normal gameplay (env var unset outside scripted balancing runs) — lets a
    // multi-season OLY_LONG_RUN_SALARY_FACTOR_PATTERN longer than the 5-season window stay in
    // effect for every season it covers, not just the first 5.
    patternFactors: parseSalaryFactorPatternEnv(),
    // Stempel weltBoerse: Boersen-Wuerfel und unscharfer Ausblick ab diesem Saisonwechsel.
    boerse: weltBoerseUebergangAktiv(),
  });
  const scheduleWarnings = [
    ...schedulePlan.warnings,
    scheduleRerollCount > 0 ? `season_schedule_rerolled:${scheduleRerollCount}` : null,
    scheduleSameAsPrevious ? "season_schedule_same_as_previous_after_reroll_warning" : null,
  ].filter((entry): entry is string => Boolean(entry));
  /**
   * LIGA-SPIELPLAN AB SAISON 2 FUER BATTLE-MODE-SAVES (Folgefund zu F3,
   * docs/design/battle-mode-20-spieltage-recherche-06-09.md Abschnitt 1.2).
   *
   * TASK #158 (umgesetzt): `leagueByTeamId` wird NICHT MEHR hier neu zugeordnet, sondern bereits
   * eine Stufe frueher, im `league_movement`-Schritt von `runLocalSeasonCompletion`
   * (`season-completion-service.ts`) — der laeuft VOR diesem Workflow und schreibt die neue
   * Auf-/Abstiegs-Zuordnung direkt in `save.gameState.seasonState.leagueByTeamId`. `save.gameState`
   * ist an dieser Stelle also bereits die NEUE Zuordnung, nicht mehr die der abgelaufenen Saison —
   * der Spread `...save.gameState.seasonState` unten traegt sie unveraendert fort, und der
   * Circle-Generator liest sie korrekt, obwohl er weiterhin (unveraendert seit diesem Kommentar hier
   * stand) von `save.gameState` liest. Kein Code in DIESER Datei musste dafuer angefasst werden.
   *
   * Ohne aktiven Split (Manager-Mode-/Legacy-Saves, `isLeagueSplitActive` liefert `false`) bleibt
   * exakt der alte Dummy-Spielplan (`buildSeasonFixtures` unten, Rest-Klassen-Paarung ohne
   * Liga-Tier) im Einsatz -- bit-identisch zum Verhalten vor dieser Aenderung. Das ist die
   * Regressionsgrenze, die dieser Umbau nicht anfassen darf.
   */
  const leagueSplitActive = isLeagueSplitActive(save.gameState);
  const nextSeasonFixtureSchedule = leagueSplitActive
    ? buildSeasonFixtureSchedule({
        saveId: save.saveId,
        seasonId: nextSeasonId,
        matchdayIds,
        leagueTeamIds: {
          liga1: getLeagueTeamIds(save.gameState, "liga1"),
          liga2: getLeagueTeamIds(save.gameState, "liga2"),
        } satisfies Record<LeagueTier, string[]>,
      })
    : null;
  if (nextSeasonFixtureSchedule) {
    scheduleWarnings.push(...nextSeasonFixtureSchedule.warnings);
  }
  // FORMKARTEN-REGEL (22.11.): EINMAL berechnet. Die Karten der neuen Saison werden mit DERSELBEN Regel gezogen, die in den
  // Stempel der neuen Saison kommt (der Generator liest den Stempel aus dem Spielstand, den er bekommt).
  const nextFormkartenRegel = formkartenRegelFuerSpielmodus(save.gameState, nextSeasonId);
  const nextFormCards = transferPipelineFast
    ? []
    : buildGeneratedFormCardRecordsForSeason(
        {
          ...save.gameState,
          season: {
            ...save.gameState.season,
            id: nextSeasonId,
            name: nextSeasonLabel,
            year: Math.max(save.gameState.season.year + 1, nextSeasonNumber),
            currentMatchday: 1,
            matchdayIds,
          },
          seasonState: { ...save.gameState.seasonState, seasonId: nextSeasonId, formkartenRegel: nextFormkartenRegel },
        },
        save.saveId,
        nextSeasonId,
      );
  const nextSeasonState: SeasonState = {
    ...save.gameState.seasonState,
    seasonId: nextSeasonId,
    // WERTUNGSSKALEN (18.11., lib/resolve/wertungs-skalen.ts): der einzige Ort neben dem Anlegen, an dem
    // die PP- und Ergebnisskala eines Spielstands wechseln darf -- zum Saisonwechsel, damit die Historie
    // einer laufenden Saison nie verrutscht. Bestehende Saves bekommen hier die neuen Skalen.
    // Nur Battle-Saves; ein Manager-Save bekommt keinen Stempel (und verliert einen alten).
    wertungsSkalen: wertungsSkalenFuerSpielmodus(save.gameState, nextSeasonId),
    // WIRTSCHAFTS-REGELN (22.11., lib/resolve/wirtschafts-regeln.ts): gelten ab der FOLGENDEN Saison; mit dem Vorjahres-Anteil je Team
    // (ligagerecht, Auf-/Absteiger abgebildet) fuer den Erwartungsanker des Vorstands.
    wirtschaftsRegeln: wirtschaftsRegelnFuerNeueSaison(nextSeasonId, vorjahrAnteileFuerSaisonwechsel(save.gameState, save.gameState.season.id), aufAbsteigerPlaetzeAusSaisonwechsel(save.gameState, save.gameState.season.id)),
    // KI_STUFEN (lib/resolve/ki-stufen.ts): eine vorgemerkte Schwierigkeit gilt ab der FOLGENDEN Saison, wenn alle Manager zugestimmt haben.
    ...kiStufenNachSaisonwechsel(save.gameState),
    // FORMKARTEN-REGEL (22.11., lib/resolve/formkarten-regel.ts): Plus/Minus-Karten gelten ab der FOLGENDEN Saison;
    // die Kartenwerte werden zum Saisonstart gezogen, die Regel darf deshalb nie mitten in der Saison wechseln.
    formkartenRegel: nextFormkartenRegel,
    // SPONSOR-REGEL (24.11., lib/resolve/sponsor-regel.ts): gilt ab der FOLGENDEN Saison; der Uebertrag der abgelaufenen Saison und der
    // Betriebsteil (Bremse) wandern in den Stempel. Ein bestehender Spielstand stellt hier vom alten Sockel-System auf den Liga-Topf um
    // (laufende Vertraege werden unten ueberfuehrt). Rueckweg OLY_SPONSOR_REGEL=aus.
    sponsorRegel: sponsorRegelFuerSpielmodus(
      save.gameState,
      nextSeasonId,
      save.gameState.seasonState.sponsorRegel,
      uebertragFuerSaisonwechsel(save.gameState),
    ) ?? null,
    // ENTWICKLUNGSREGEL (22.11., lib/resolve/entwicklung-regel.ts): gilt ab der FOLGENDEN Saison; Training je Spieltag und
    // Saisonende-Wirkung muessen in einer Saison dieselbe Regel haben, der Saisonwechsel ist deshalb der einzige Wechselort.
    entwicklungsRegel: entwicklungsRegelFuerSpielmodus(save.gameState, nextSeasonId) ?? null,
    // SPIELER-BEZIEHUNGEN (15.12., lib/beziehungen/spieler-beziehungen.ts): der laufende Anteil verblasst (x0,85, ohne Begegnung x0,7), die Narbe bleibt.
    // Gibt es keinen Stand (Regel aus), bleibt das Feld unberuehrt.
    // ZUSAMMENWACHSEN (26.12., Spur Menschen M3): Mitspieler bleiben auch unter der Speicherschwelle stehen.
    ...(save.gameState.seasonState.spielerBeziehungen ? { spielerBeziehungen: verblasseSpielerBeziehungen(save.gameState.seasonState.spielerBeziehungen, menschenTeilAktiv(save.gameState, "beziehungen") ? imSelbenKader(save.gameState.rosters) : undefined) } : {}),
    // TRAININGSVORLIEBEN (22.11., lib/resolve/trainings-vorlieben.ts): gelten ab der FOLGENDEN Saison; Rueckweg OLY_TRAINING_VORLIEBEN=aus.
    trainingsVorlieben: trainingsVorliebenFuerSpielmodus(save.gameState, nextSeasonId) ?? null,
    // FORM-REGEL (28.11., lib/resolve/form-regel.ts): gilt ab der FOLGENDEN Saison (Verlauf und Form starten dort neu); Rueckweg OLY_FORM_REGEL=aus.
    formRegel: formRegelFuerNeueSaison(nextSeasonId),
    // MARKETING-REGEL (22.11., lib/marketing/marketing-regel.ts): gilt ab der FOLGENDEN Saison; die Fanfarbe jedes Teams driftet hier
    // (Kader und Erfolg der abgelaufenen Saison), der Verlauf wird fortgeschrieben. Rueckweg OLY_MARKETING=aus.
    marketingRegel: marketingStempelFuerSaisonwechsel(save.gameState, save.gameState.season.id, nextSeasonId),
    marketingAushaengeschild: null,
    marketingStand: null,
    // ARENA-REGEL (22.11., lib/arena/arena-regel.ts): gilt ab der FOLGENDEN Saison; ein bestehender Spielstand stellt hier von "Arena Upgrade"
    // auf Platzarten um (Stempel `umstieg`, Abbildung in der Doku). Plaetze, Fanbasis und Stimmung ruecken nach (Rueckweg OLY_ARENA=aus).
    arenaRegel: arenaRegelFuerNeueSaison(nextSeasonId, save.gameState.seasonState.arenaRegel),
    arena: arenaStaendeFuerSaisonwechsel(save.gameState, nextSeasonId),
    // MEDAILLEN-REGEL (22.11., lib/medaillen/medaillen-regel.ts): Medaillen und Farb-Meister am Saisonende, aus dem Rangpraemien-Topf; der
    // Moral-Zuschlag der abgelaufenen Vergabe wirkt in der neuen Saison weiter. Rueckweg OLY_MEDAILLEN=aus.
    medaillenRegel: medaillenRegelFuerNeueSaison(nextSeasonId, moralFuerSaisonwechsel(save.gameState)),
    // AWARDS-REGEL (29.11., lib/awards/awards-regel.ts): Spieler-Awards mit Stufen am Saisonende; Moral und Werbewert der abgelaufenen Vergabe wirken
    // in der neuen Saison. Rueckweg OLY_AWARDS=aus, Wirkung allein OLY_AWARDS_WIRKUNG=aus.
    awardsRegel: awardsRegelFuerNeueSaison(nextSeasonId, { wirkungVorsaison: awardsWirkungFuerSaisonwechsel(save.gameState) }),
    awardsVergabe: null,
    // KAPITAEN-REGEL (28.11., lib/resolve/kapitaen-regel.ts): der Captain wirkt in der Arena ab der FOLGENDEN Saison. Rueckweg OLY_KAPITAEN_ARENA=aus.
    kapitaenRegel: kapitaenRegelFuerNeueSaison(nextSeasonId),
    kapitaenFaktoren: { seasonId: nextSeasonId, wechsel: [{ ab: null, format: kapitaenFaktorenSchalter() }] },
    // KAPITAENS-PROFIL (07.12., lib/resolve/kapitaens-profil.ts): der Saison-Kapitaen rechnet sein Profil aus acht Wirkungen ab der FOLGENDEN
    // Saison. Rueckweg OLY_KAPITAENS_PROFIL=alt, Notbremse alt-sofort.
    kapitaensProfil: kapitaensProfilFuerNeueSaison(nextSeasonId, save.gameState.scenarioMeta?.gameMode),
    // KADER-REGEL (29.11., lib/resolve/kader-regel.ts): Kadergroesse +2 und +40 C Startkasse ab der FOLGENDEN Saison (die Kasse wird unten gebucht,
    // sobald der Stempel im Spielstand steht). Rueckweg OLY_KADER_REGEL=alt.
    kaderRegel: kaderRegelFuerNeueSaison(save.gameState, nextSeasonId) ?? null,
    // FEIER-REGEL (29.11., lib/feier/feier-regel.ts): Erinnerungsfotos und Saisonende-Feier ab der FOLGENDEN Saison. Rueckweg OLY_FEIER=aus.
    feierRegel: feierRegelFuerNeueSaison(nextSeasonId),
    // KREDIT-REGEL (22.11., lib/finance/kredit-raten.ts): gilt ab der FOLGENDEN Saison; ein Kredit, der bisher am Saisonende zahlte,
    // wird beim ersten Spieltag auf Spieltagsraten umgerechnet. Rueckweg OLY_KREDIT_RATEN=aus.
    kreditRegel: kreditRegelFuerNeueSaison(nextSeasonId),
    // Zaehler verpasster Raten je Saison zurueck; Raten-Kredite auf die Spieltagszahl der neuen Saison neu verrentet (nur in einer Raten-Saison).
    ...(save.gameState.seasonState.loans?.length
      ? {
          loans: kreditSaisonwechsel(
            save.gameState.seasonState.loans,
            kreditRegelFuerNeueSaison(nextSeasonId).regel === "raten" && finanzenJeSpieltagFuerNeueSaison(nextSeasonId) ? matchdayIds.length : null,
          ),
        }
      : {}),
    // AUSRUESTUNGS-REGEL (22.11., lib/ausruestung/ausruestung-regel.ts): Wechselliste der neuen Saison, ab Saisonbeginn nach dem
    // Schalter OLY_AUSRUESTUNG (Phase 1a: nur Besitz). Nur Battle-Saves; ein Manager-Save bekommt keinen Stempel.
    ausruestungRegel: ausruestungRegelFuerNeueSaison(save.gameState, nextSeasonId),
    // BELASTUNGSREGEL (21.11., lib/fatigue/belastung-regel-stempel.ts): Chris: ab der FOLGENDEN Saison
    // gilt Belastung/Resistenz mit Pause nach Spieltag 10 — der Saisonwechsel ist der Ort, an dem ein
    // bestehender Spielstand umschaltet. Nur Battle-Doppelsaisons; die Pause der alten Saison verfaellt.
    belastungsRegel: belastungsRegelFuerNeueSaison(save.gameState, nextSeasonId, matchdayIds.length) ?? null,
    belastungsPause: null,
    // FINANZEN JE SPIELTAG (22.11., lib/finance/finanzen-je-spieltag.ts): der Saisonwechsel ist der Ort, an dem ein bestehender
    // Spielstand auf Spieltagsbuchung umschaltet (Rueckweg OLY_FINANZEN_JE_SPIELTAG=aus: dann kein Stempel).
    finanzenJeSpieltag: finanzenJeSpieltagFuerNeueSaison(nextSeasonId),
    // Battle-Mode-Saves mit aktivem Liga-Split bekommen ab Saison 2 den echten Circle-Spielplan
    // (leagueTier je Fixture, Gegner ueber Runden verteilt) statt der alten Dummy-Paarung --
    // Manager-Mode-/Legacy-Saves ohne `leagueByTeamId` bleiben unveraendert bei `buildSeasonFixtures`.
    schedule:
      leagueSplitActive && nextSeasonFixtureSchedule
        ? nextSeasonFixtureSchedule.fixtures
        : buildSeasonFixtures({
            seasonId: nextSeasonId,
            matchdayIds,
            teamIds: save.gameState.teams.map((team) => team.teamId),
          }),
    disciplineSchedule: schedulePlan.entries,
    seasonEconomyFactors: economyFactors.nextWindow,
    // EREIGNISSE (22.12.): Spielstaende mit Stempel (oder mit Buch, z. B. durch Marketing-Aktionen); merkt den alten Weltfaktor fuer die Boersen-Schlagzeile.
    ...(ereignisseAktivFuer(save.gameState) || save.gameState.seasonState.ereignisBuch
      ? { ereignisBuch: ereignisBuchNachSaisonwechsel(save.gameState.seasonState.ereignisBuch, save.gameState.season.id, nextSeasonId, economyFactors.previousWindow[0]?.factor, ausblickVon(economyFactors.previousWindow)) }
      : {}),
    standings: buildZeroStandings(save.gameState),
    // Snapshot the outgoing season's final confidence for carry-over into the next season.
    previousSeasonBoardConfidence: save.gameState.seasonState.boardConfidence ?? {},
    // Reset the WITHIN-season board momentum/perception at the season boundary. The confidence VALUE
    // continuity is provided by previousSeasonBoardConfidence above (calculateBoardConfidence blends
    // that carried value); the transient EMA signals (pressureMomentum) and the felt-pressure
    // (perceivedPressure) must start fresh, otherwise last season's END pressure seeds the new
    // season's first slate/pressure and inflates early-season pressure until it decays. value/pressure
    // are kept so the identity-seed fallback continuity holds.
    boardConfidence: Object.fromEntries(
      Object.entries(save.gameState.seasonState.boardConfidence ?? {}).map(([teamId, record]) => [
        teamId,
        {
          ...record,
          ...(record.pressureMomentum !== undefined ? { pressureMomentum: 0 } : {}),
          ...(record.perceivedPressure !== undefined ? { perceivedPressure: NEUTRAL_BOARD_PERCEIVED_PRESSURE } : {}),
        },
      ]),
    ),
    formCards: nextFormCards,
    lineupDrafts: [],
    /**
     * Mit der neuen Saison verfallen die Verhandlungs-Entwuerfe der alten.
     *
     * Das ist die schon dokumentierte Regel, nur bisher nirgends ausgefuehrt: „Neue Season = neuer
     * Draft = Aufschlag weg" (Trotz-Aufschlag, `transfermarkt-local-service.ts`). Die `draftId`
     * traegt die Season, ein neuer Zug legt also ohnehin einen neuen Entwurf an — der alte wurde
     * nur nie weggeraeumt und stapelte sich Saison um Saison.
     *
     * Damit verschwinden auch ABGEBROCHENE Verhandlungen. An Chris' Spielstand lagen fuenf
     * Kaufgespraeche fuer Spieler, die in keinem Kader stehen: nie bestaetigt, nie aufgeraeumt.
     * Solange die Saison laeuft, darf er sie zu Ende fuehren — deshalb raeumt erst der Wechsel auf.
     */
    contractNegotiationDrafts: [],
    matchdayResults: [],
    disciplineResults: [],
    playerDisciplinePerformances: [],
    disciplineHighlights: [],
    resultAuditLogs: [],
    standingsApplyLogs: [],
    matchdayAdvanceLogs: [],
    cashPrizeApplyLogs: save.gameState.seasonState.cashPrizeApplyLogs ?? [],
    aiManagerBudgetReservations: undefined,
    // Valuation-Freeze der abgelaufenen Saison auflösen — die neue Saison rechnet OVR/MVS/PPs/MW
    // wieder live pool-relativ (season_active).
    frozenValuationSnapshot: undefined,
    playerAvailabilityState: [],
    newGameFlow: {
      active: true,
      dismissed: false,
      selectedTeamId: save.gameState.seasonState.newGameFlow?.selectedTeamId ?? null,
      updatedAt: new Date().toISOString(),
      steps: [
        { stepId: "season_intro", status: "open" },
        { stepId: "team_confirm", status: "open" },
        { stepId: "roster_review", status: "open" },
        { stepId: "first_transfers", status: "open" },
        { stepId: "fill_roster", status: "open" },
        { stepId: "training_facilities", status: "open" },
        { stepId: "appoint_captain", status: "open" },
        { stepId: "choose_sponsor", status: "open" },
        { stepId: "set_lineup", status: "open" },
      ],
    },
  };
  const auditLog: PreSeasonWorkflowLogRecord = {
    logId: `preseason-workflow__${save.saveId}__${save.gameState.season.id}__${nextSeasonId}__${randomUUID()}`,
    saveId: save.saveId,
    fromSeasonId: save.gameState.season.id,
    toSeasonId: nextSeasonId,
    stepId: "next_season_setup",
    status: "applied",
    errors: [],
    warnings: [
      ...scheduleWarnings,
      `season_economy_factors_advanced:s_plus_4=${economyFactors.rerolledSeasonPlus4.factor}`,
      nextFormCards.length === 0 ? "season_formcards_generation_empty" : null,
      transferPipelineFast ? "transfer_pipeline_fast_skip_expensive_season_prep" : null,
      contractTick.applied
        ? `season_end_contract_tick_applied:renewed=${contractTick.renewedPlayers}:released=${contractTick.releasedPlayers}`
        : contractTick.alreadyApplied
          ? "season_end_contract_tick_already_applied"
          : null,
      // Annahmequote der KI bei den Vertragsaufloesungen — die Kontrollzahl, an der man sieht, ob
      // die Abwaegung noch abwaegt (0/x oder x/x heisst: sie tut es nicht).
      contractTick.dissolutions.length > 0
        ? `ai_contract_dissolutions:${contractTick.dissolutions.filter((entry) => entry.decision === "accepted").length}/${contractTick.dissolutions.length}`
        : null,
      "season_mutator_state_reset_lineup_modifiers_cleared",
    ].filter((entry): entry is string => Boolean(entry)),
    affectedEntities: [
      "season",
      "matchdayState",
      "seasonState.schedule",
      "seasonState.disciplineSchedule",
      "seasonState.seasonEconomyFactors",
      "seasonState.standings",
      "seasonState.formCards",
      "seasonState.newGameFlow",
      "seasonState.lineupDrafts",
      "seasonState.matchdayResults",
      "seasonState.disciplineResults",
      "seasonState.playerDisciplinePerformances",
      "playerProgressionEvents",
      "players.season_baseline_progression",
      "rosters.currentValue",
      "rosters.contractLength_season_end_tick",
      "arena_state_reset",
    ],
    timestamp: new Date().toISOString(),
  };

  // AUSRUESTUNG (Phase 2, Entscheidung 5): Teile von Spielern, die mit dem Vertragsende gegangen sind, zurueck ins Lager bzw. zerlegen.
  // SPONSOR-AUSLOSUNG (23.12., lib/resolve/sponsor-los.ts): Stempel der neuen Saison VOR den neuen Angeboten; der Spiel-Schluessel wandert mit.
  const baseGameState: GameState = stempleSponsorLos(raeumeAusruestungAuf({
    ...save.gameState,
    gamePhase: "season_active",
    teamCaptains: carryOverTeamCaptains(save.gameState, nextSeasonId),
    season: {
      ...save.gameState.season,
      id: nextSeasonId,
      name: nextSeasonLabel,
      year: Math.max(save.gameState.season.year + 1, nextSeasonNumber),
      currentMatchday: 1,
      matchdayIds,
    },
    seasonState: {
      ...nextSeasonState,
      preSeasonWorkflowLogs: [auditLog, ...(save.gameState.seasonState.preSeasonWorkflowLogs ?? [])],
    },
    matchdayState: {
      matchdayId: firstMatchdayId,
      status: "planning",
      pendingTeamIds: save.gameState.teams.map((team) => team.teamId),
      resolvedFixtureIds: [],
    },
    logs: [
      {
        id: auditLog.logId,
        type: "season",
        message: `${nextSeasonLabel} aktiviert. Pre-Season Workflow abgeschlossen.`,
        createdAt: auditLog.timestamp,
      },
      ...save.gameState.logs,
    ],
  }), save.saveId);

  const nextGameStateOhneVorab = transferPipelineFast
    ? // FAST-Pfad (Sims/Long-Run): die teuren Schritte (Season-End-Progression, FormCards, Sponsor-
      // Angebots-Neugenerierung, Scout-Intel) bleiben übersprungen, ABER die Beliebtheits-KPI-
      // Fortschreibung läuft AUCH hier — sonst friert die Arena-Kopplung (mean-reverting Beliebtheit)
      // im Sim-/Fast-Pfad ein und driftet gegenüber dem normalen Übergang. Reihenfolge wie im Normal-
      // pfad: abgeschlossene Saison lesen, in die frisch aktivierte Folge-Saison fortschreiben.
      refreshTeamObjectiveState(
        advanceTeamBeliebtheitForSeasonTransition({
          completedGameState: save.gameState,
          // Audit R2/V5: die Saison-Grenzen-Resets (trainingMode/Accumulator/Fatigue/Moral) laufen auch im
          // FAST-Pfad — sonst startet der Sim-/Long-Run mit stale Vorsaison-Fatigue + Accumulator und driftet
          // gegenüber dem Normalpfad, der diese Resets über applySeasonBaselineProgression erhält.
          nextGameState: rolleSponsorVertraegeZumSaisonwechsel(
            applySeasonBoundaryPlayerResets(baseGameState),
            nextSeasonId,
          ),
        }),
      )
    : refreshTeamObjectiveState(
        advanceScoutIntelTick({
          gameState: chooseSponsorOfferForAiTeams(
            // TEIL A: Beliebtheits-KPI 1×/Saison fortschreiben — VOR regenerateSponsorOffersForSeason, damit
            // der Stern-Deckel (Feed 1) den frisch fortgeschriebenen Wert nutzt. Liest die abgeschlossene
            // Saison (save.gameState), schreibt in die frisch aktivierte Folge-Saison fort.
            // GELD_REST vor den Angeboten stempeln (A8, 26.12.): ohne den Stempel der neuen Saison galt die Vertragsform nicht und die Angebote
            // hatten weder Sicher/Ausgewogen/Risiko noch den passenden Abzug beim TV-Geld. Der zweite Stempel unten ist dann ein Leerlauf.
            regenerateSponsorOffersForSeason(
              stempleGeldRestSaisonwechsel(advanceTeamBeliebtheitForSeasonTransition({
                completedGameState: save.gameState,
                nextGameState: rolleSponsorVertraegeZumSaisonwechsel(
                  applySeasonBaselineProgression(baseGameState, { completedSeasonId: save.gameState.season.id }),
                  nextSeasonId,
                ),
              })),
            ),
          ),
          phase: "preseason",
        }),
      );

  // SPONSOR-TOPF (24.11.): die Vorab-Zusage wird NACH der Sponsorwahl gerechnet (die Passung kennt die unterschriebenen Vertraege).
  // KADER-REGEL (29.11.): einmalig +40 C je Team in die Kasse, wenn die Regel in dieser Saison zum ersten Mal gilt; gespeicherte Strategieziele ruecken mit.
  // ALTER (19.12., lib/alter/lebenslauf.ts): Stempel der neuen Saison; Spieler ohne Lebenslauf (Spielstand von vor der Regel, neue Spieler) bekommen
  // hier einen. Das Alter selbst steigt von selbst (Basis + Saisonen), hier muss nichts fortgeschrieben werden.
  const nextGameState = ergaenzeLebenslaeufe(
      save.saveId,
      stempleAlterRegel(bucheKaderRegelZumSaisonwechsel(save.gameState, stempleVorlaeufig(stempleGeldRestStandVorab(zahleAuslandRueckfluss(stempleKaufMitAbfindung(stempleGeldLuecken(stempleGeldPlanKosten(stempleLohnWachstumSaisonwechsel(stempleGeldRestSaisonwechsel(stempleTopstarFans(stempleMarketingWachstum(nextGameStateOhneVorab)))))))), { kaderVorher, nebenkostenVorher, vorstandAusgleichVorher }))))
  );

  // Apron-Linien werden hier BEWUSST NICHT MEHR eingefroren. Ein frueherer Stand tat es und
  // begruendete das mit "das Transferfenster ist zu diesem Zeitpunkt bereits durchlaufen" — das war
  // FALSCH: das KAUFfenster der neuen Saison (`isEarlySeasonTransferSetup`, transfer-window-policy.ts)
  // oeffnet erst NACH diesem Workflow und schliesst mit der ersten Wertung des ersten Spieltags.
  // Eine hier eingefrorene Linie misst die ausgeduennten Nach-Verkaufs-Kader und gilt dann fuer
  // eine Liga, die nach dem Kauffenster ganz anders aussieht (gemessen: Median 45,0 eingefroren,
  // real 63,9 → 29/32 Teams ueber der Linie, 3 Empfaenger teilen 428,7). Das Einfrieren sitzt jetzt
  // beim Fensterschluss: `freezeApronLinesAtBuyWindowClose` (apron-settlement-service.ts), aufgerufen
  // aus dem Spieltags-Result-Apply (legacy-matchday-result-apply-service.ts).
  // NACHRÜSTEN (28.12., Stempel `menschenRegel.nachruesten`): fertige Teile, die dem Spiel fehlen, kommen nur hier dazu.
  const nachgeruestet = ruesteMenschenTeileNach(nextGameState);
  const mitNachruestung: GameState = nachgeruestet.neu.length
    ? {
        ...nachgeruestet.gameState,
        logs: [
          {
            id: `${auditLog.logId}:nachruesten`,
            type: "season",
            message: `Neu in ${nextSeasonLabel}: ${nachgeruestet.neu.join(", ")} (Spur Menschen nachgerüstet).`,
            createdAt: auditLog.timestamp,
          },
          ...nachgeruestet.gameState.logs,
        ],
      }
    : nachgeruestet.gameState;
  // KARRIEREENDE (A4, 21.12., Stempel `karriereEnde`): wer in der abgeschlossenen Saison sein Karriereende hatte, kommt mit 18 als „Leben 2“ in den Pool,
  // mit dem Teil `nachfolger` als eigener Nachfolger. NACH dem Nachruesten, damit er schon beim ersten Wechsel gilt. Ohne Regel dieselbe Referenz.
  // UNSICHERES POTENZIAL (29.12.): ab dem Saisonwechsel; nach den Wiedergeburten, damit auch die neuen Leben ihren wahren Wert bekommen.
  const mitWiedergeburt: GameState = stemplePotenzialUnsicher(gebeWiedergeburtenMitNeuberechnung(save.saveId, mitNachruestung), save.saveId);

  return {
    auditLog,
    // SOMMER_GELD (27.12.): der Vorstand fällt sein Urteil für Woche 4 auf dem Stand der neuen Saison. Ohne Regel dieselbe Referenz.
    // Leistungswert und Gehaltsforderung der neuen Saison stehen HIER fest (auch auf Wegen ohne Spielerentwicklung); das Laden rechnet sie nicht nach.
    // Nulas Gehalt (halbe Forderung) zieht sofort mit, nicht erst beim naechsten Laden.
    gameState: stelleSommerUrteile(ensureNulaOnProjectSuicide(mitAktuellerPotenzialObergrenze(rechneSpielerWirtschaftNeu(schreibeLigaAnsehenFort(mitWiedergeburt))))),
  };
}

/** Vertraege zum Saisonwechsel rollen und unter dem Topf-Stempel die laufenden Altvertraege ueberfuehren (Konzept 6). */
function rolleSponsorVertraegeZumSaisonwechsel(gameState: GameState, nextSeasonId: string): GameState {
  return ueberfuehreAltvertraege(advanceSponsorContractsForNewSeason(gameState, nextSeasonId));
}

function applyFormCardPenaltyToStandings(save: PersistedSaveGame): { save: PersistedSaveGame; warnings: string[] } {
  // Audit R2/V4: Die Formkarten-Strafe wird jetzt PRIMÄR in der season-completion-Kaskade angewandt (VOR
  // Snapshot/Rang-Payouts, mit Re-Rank). Wurde sie dort für diese Saison bereits angewandt
  // (formCardPenaltyAppliedSeasonIds), hier NICHT erneut abziehen (sonst doppelte Strafpunkte). Dieser
  // Legacy-Pfad bleibt nur als Fallback, falls die Completion übersprungen wurde.
  if ((save.gameState.seasonState.formCardPenaltyAppliedSeasonIds ?? []).includes(save.gameState.season.id)) {
    return { save, warnings: [] };
  }
  const audit = buildFormCardSeasonUsageAudit(save.gameState, save.gameState.season.id);
  const penaltyRows = audit.rows.filter((row) => row.negativePenaltyPoints > 0);
  if (penaltyRows.length === 0) {
    return { save, warnings: [] };
  }

  const nextStandings = { ...save.gameState.seasonState.standings };
  for (const row of penaltyRows) {
    const current = nextStandings[row.teamId] ?? { points: 0 };
    nextStandings[row.teamId] = {
      ...current,
      points: Math.max(0, current.points - row.negativePenaltyPoints),
    };
  }

  const warnings = penaltyRows.map(
    (row) => `formcard_penalty_applied:${row.teamId}:${row.negativePenaltyPoints}pts`,
  );

  return {
    save: {
      ...save,
      gameState: {
        ...save.gameState,
        seasonState: {
          ...save.gameState.seasonState,
          standings: nextStandings,
        },
      },
    },
    warnings,
  };
}

function buildSaveWithRequiredSeasonSnapshot(save: PersistedSaveGame): {
  save: PersistedSaveGame;
  snapshotId: string | null;
  blockingReasons: string[];
  warnings: string[];
} {
  // Benchmark freeze integrity: the authoritative season snapshot is written at
  // season completion (season-completion-service), AFTER sponsor + facility
  // settlement but BEFORE the transfer window. The ONE value that must stay
  // frozen is `cashEnd` — the TRUE, audit-only season-end cash (post-sponsors,
  // pre-sale). It is deliberately NOT advanced by preseason cash movements:
  // overwriting it with the current, post-preseason-spend cash would understate
  // season N's cashStart in the reconciliation audit (getSnapshotCashByTeam) and
  // double-count the preseason spend as a false-positive cash_reconciliation_delta_hard
  // (see the NOTE in season-snapshot-service.buildTeamEntryEconomyFromGameState).
  // Roster/salary/market-value are NOT frozen here — they are refreshed to the
  // post-preseason-buy entry state separately via
  // patchCompletedSeasonSnapshotAfterPreseasonBuy, which preserves `cashEnd`.
  // Therefore: if a `completed` snapshot for this season already exists, keep it
  // as-is (rebuilding + upserting from the current gameState would clobber the
  // audit-only frozen `cashEnd` with a post-sale number).
  const existingCompletedSnapshot = (save.gameState.seasonState.seasonSnapshots ?? []).find(
    (snapshot) => snapshot.seasonId === save.gameState.season.id && snapshot.status === "completed",
  );
  if (existingCompletedSnapshot) {
    return {
      save,
      snapshotId: existingCompletedSnapshot.snapshotId ?? null,
      blockingReasons: [],
      warnings: ["season_snapshot_already_frozen_pre_sale"],
    };
  }

  const snapshotPreview = buildSeasonSnapshotDryRun(save.gameState, {
    saveId: save.saveId,
    seasonId: save.gameState.season.id,
  });
  const blockingReasons = [...snapshotPreview.blockingReasons];
  const warnings = [...snapshotPreview.warnings];
  const duplicateIndex = blockingReasons.indexOf("duplicate_season_snapshot");

  if (duplicateIndex >= 0) {
    blockingReasons.splice(duplicateIndex, 1);
    warnings.push("season_snapshot_replaced_before_next_season_setup");
  }
  if (snapshotPreview.snapshot.finalStandings.length === 0) {
    blockingReasons.push("season_snapshot_final_standings_missing");
  }
  if (snapshotPreview.snapshot.playerPerformances.length === 0) {
    blockingReasons.push("season_snapshot_player_performances_missing");
  }

  if (blockingReasons.length > 0) {
    return {
      save,
      snapshotId: null,
      blockingReasons: Array.from(new Set(blockingReasons)),
      warnings: Array.from(new Set(warnings)),
    };
  }

  /**
   * NOTBEHELF, UND ER GIBT SICH ALS SOLCHER ZU ERKENNEN.
   *
   * Hier entsteht ein Snapshot erst beim `next_season_setup` — also NACH der
   * Verkaufsphase und teilweise nach dem Kauffenster. Genau so ist auf dem
   * Live-Spielstand ein Datensatz entstanden, der drei Tage nach 49 Verkaeufen
   * gebaut wurde und dessen Cash-Wert die Verkaufserloese enthielt.
   *
   * Die Wirtschaftsfelder werden deshalb ausdruecklich NICHT eingefroren: eine
   * Zahl, die den Saisonstand behauptet, ihn aber nicht zeigt, ist schlimmer als
   * gar keine. Die Historie faellt dann sichtbar auf „—" zurueck statt still auf
   * einen Wert aus der Folge-Saison.
   *
   * `economySnapshotSource` haelt den Ursprung fest, damit spaeter niemand raten
   * muss, warum ein Datensatz die eingefrorenen Felder nicht hat.
   */
  const markiereHerkunft = (records: SeasonSnapshotTeamRecord[]) =>
    records.map((record) => ({ ...record, economySnapshotSource: "post_sell_fallback" as const }));
  const fallbackSnapshot = {
    ...snapshotPreview.snapshot,
    status: snapshotPreview.seasonCompleted ? ("completed" as const) : ("partial" as const),
    finalStandings: markiereHerkunft(snapshotPreview.snapshot.finalStandings ?? []),
    teamSnapshots: markiereHerkunft(snapshotPreview.snapshot.teamSnapshots ?? []),
  };
  const nextGameState: GameState = {
    ...save.gameState,
    seasonState: {
      ...save.gameState.seasonState,
      seasonSnapshots: upsertSeasonSnapshotRecord(save.gameState.seasonState.seasonSnapshots, fallbackSnapshot),
    },
  };

  return {
    save: {
      ...save,
      gameState: nextGameState,
    },
    snapshotId: snapshotPreview.snapshot.snapshotId ?? null,
    blockingReasons: [],
    warnings: Array.from(new Set(warnings)),
  };
}

/**
 * AUF-/ABSTIEG NACHHOLEN, BEVOR DIE NEUE SAISON GEBAUT WIRD — Battle Mode mit Liga-Split.
 *
 * Der Auf-/Abstieg lief bisher NUR im Cockpit-Lauf (`runLocalSeasonCompletion`, Schritt
 * `league_movement`). Die Saisonende-Seite, auf die der Spielfluss am Saisonende fuehrt, nimmt einen
 * anderen Weg: „Abrechnung buchen" (`cash-prize-apply`) → „Verkäufe & Verträge öffnen"
 * (`season/transition`) → „Neue Saison starten" (hier). Auf diesem Weg stieg kein Team auf oder ab.
 * Und weil `buildNextSeasonGameState` die Liga-Zuordnung frisch liest, rollten die Sponsorverträge
 * (`advanceSponsorContractsForNewSeason`), die neuen Angebote (`regenerateSponsorOffersForSeason`)
 * und der Liga-Spielplan gegen die ALTE Liga — Chris' Entscheidung vom 27.10. verlangt aber, dass
 * beim Saisonübergang alle Mechanismen greifen, gerade die Sponsoren.
 *
 * Dieser Schritt ist deshalb die letzte Station vor dem Bau der neuen Saison, auf BEIDEN Wegen:
 *   - Saisonende-Seite: hier entsteht der Auf-/Abstieg — nach dem Snapshot (der die Endtabelle mit
 *     der ALTEN Liga einfriert, `buildSaveWithRequiredSeasonSnapshot`), genau wie im Cockpit-Lauf.
 *   - Cockpit-Lauf: der Log-Eintrag liegt schon, `applyLeagueMovementOnce` tut nichts.
 *
 * Manager Mode / ohne Liga-Split: `applyLeagueMovementOnce` gibt denselben Zustand (dieselbe
 * Referenz) zurueck — kein Feld, kein Log, kein Unterschied zum Verhalten vor diesem Schritt.
 */
function applyPendingLeagueMovementBeforeNextSeason(save: PersistedSaveGame): {
  save: PersistedSaveGame;
  warnings: string[];
} {
  const moved = applyLeagueMovementOnce(save.gameState, { saveId: save.saveId, seasonId: save.gameState.season.id });
  if (!moved.applied) {
    return { save, warnings: [] };
  }
  return {
    save: { ...save, gameState: moved.gameState },
    warnings: [
      ...moved.result.warnings,
      `league_movement_applied_at_next_season_setup:promoted=${moved.result.promoted.length}:relegated=${moved.result.relegated.length}`,
    ],
  };
}

export function buildPreSeasonNextSeasonSetupToken(save: PersistedSaveGame) {
  const { nextSeasonId, nextSeasonLabel } = buildNextSeasonContext(save.gameState);
  return {
    nextSeasonId,
    nextSeasonLabel,
    confirmToken: buildConfirmToken({
      saveId: save.saveId,
      fromSeasonId: save.gameState.season.id,
      nextSeasonId,
      teamCount: save.gameState.teams.length,
      rosterCount: save.gameState.rosters.length,
    }),
  };
}

/** Was der Mensch vor der neuen Saison selbst erledigen muss (Vertraege entscheiden, auf den Hoechstkader verkaufen). */
function menschenSperren(gameState: GameState): string[] {
  return [...vertragsentscheidungSperrgruende(gameState), ...kaderUeberhangSperrgruende(gameState)];
}

function raeumeVorNeuerSaison(save: PersistedSaveGame, persistence: PersistenceService): PersistedSaveGame {
  raeumeKaderUeberhang({ saveId: save.saveId, persistence });
  return persistence.getSaveById(save.saveId) ?? save;
}

export function applyPreSeasonNextSeasonSetupLightweight(
  save: PersistedSaveGame,
  confirmToken: string | null | undefined,
  persistence: PersistenceService = createPersistenceService(),
): PreSeasonWorkflowApplyResult {
  // Token EINMAL gegen den Stand pruefen, den der Aufrufer gesehen hat; das Raeumen aendert die Kadergroesse und damit den Token.
  const tokenPasst = confirmToken === buildPreSeasonNextSeasonSetupToken(save).confirmToken;
  if (tokenPasst) save = raeumeVorNeuerSaison(save, persistence);
  const setup = buildPreSeasonNextSeasonSetupToken(save);
  const basePreview: PreSeasonWorkflowPreview = {
    ok: true,
    dryRun: true,
    productiveWrites: false,
    saveContext: {
      saveId: save.saveId,
      seasonId: save.gameState.season.id,
      nextSeasonId: setup.nextSeasonId,
      nextSeasonLabel: setup.nextSeasonLabel,
      gamePhase: save.gameState.gamePhase ?? "season_active",
    },
    controlSummary: {
      manualTeams: save.gameState.teams.filter((team) => getTeamControlMode(save, team.teamId) === "manual").length,
      aiTeams: save.gameState.teams.filter((team) => getTeamControlMode(save, team.teamId) === "ai").length,
      passiveTeams: save.gameState.teams.filter((team) => getTeamControlMode(save, team.teamId) === "passive").length,
    },
    steps: [
      {
        stepId: "next_season_setup",
        label: "Season Setup",
        status: "ready",
        productive: true,
        summary: {
          nextSeasonId: setup.nextSeasonId,
          nextSeasonLabel: setup.nextSeasonLabel,
          resetLineups: save.gameState.seasonState.lineupDrafts?.length ?? 0,
          resetFormCards: save.gameState.seasonState.formCards?.length ?? 0,
          matchday: 1,
          standingsReset: true,
        },
        warnings: ["lightweight_next_season_setup_skip_expensive_preview"],
        blockingReasons: [],
        confirmToken: setup.confirmToken,
      },
    ],
    warnings: ["lightweight_next_season_setup_skip_expensive_preview"],
    blockingReasons: [],
  };

  if (!tokenPasst) {
    return {
      ...basePreview,
      dryRun: false,
      productiveWrites: true,
      applied: false,
      appliedStepId: null,
      auditLogId: null,
      blockingReasons: [confirmToken ? "preseason_preview_stale" : "confirm_token_required"],
    };
  }

  const penaltyResult = applyFormCardPenaltyToStandings(save);
  const transferPipelineFast = isTransferPipelineFastMode();
  const progressionResult = transferPipelineFast
    ? {
        save: penaltyResult.save,
        blockingReasons: [] as string[],
        warnings: ["transfer_pipeline_fast_skip_season_end_progression"],
        teamsApplied: 0,
        playerEventsCreated: 0,
        teamsProcessed: 0,
        humanOrganicTeams: 0,
        aiOrganicFallbackTeams: 0,
      }
    : materializeSeasonEndProgressionBeforeNextSeason(penaltyResult.save, persistence);
  if (progressionResult.blockingReasons.length > 0) {
    return {
      ...basePreview,
      dryRun: false,
      productiveWrites: true,
      applied: false,
      appliedStepId: null,
      auditLogId: null,
      warnings: [...basePreview.warnings, ...penaltyResult.warnings, ...progressionResult.warnings],
      blockingReasons: progressionResult.blockingReasons,
    };
  }

  const snapshotResult = buildSaveWithRequiredSeasonSnapshot(progressionResult.save);
  if (snapshotResult.blockingReasons.length > 0) {
    return {
      ...basePreview,
      dryRun: false,
      productiveWrites: true,
      applied: false,
      appliedStepId: null,
      auditLogId: null,
      warnings: [...basePreview.warnings, ...penaltyResult.warnings, ...snapshotResult.warnings, ...progressionResult.warnings],
      blockingReasons: snapshotResult.blockingReasons,
    };
  }

  const leagueMovementResult = applyPendingLeagueMovementBeforeNextSeason(snapshotResult.save);
  const { gameState, auditLog } = buildNextSeasonGameState(leagueMovementResult.save, { transferPipelineFast });
  persistence.saveSingleplayerState(save.saveId, gameState);
  return {
    ...basePreview,
    dryRun: false,
    productiveWrites: true,
    applied: true,
    appliedStepId: "next_season_setup",
    auditLogId: auditLog.logId,
    saveContext: {
      ...basePreview.saveContext,
      seasonId: gameState.season.id,
      gamePhase: gameState.gamePhase ?? "season_active",
    },
    warnings: [
      ...basePreview.warnings,
      ...snapshotResult.warnings,
      ...leagueMovementResult.warnings,
      ...progressionResult.warnings,
      `season_end_progression_applied:teams=${progressionResult.teamsApplied}:events=${progressionResult.playerEventsCreated}`,
    ],
    steps: basePreview.steps.map((step) => ({ ...step, status: "applied" as const })),
  };
}

export async function buildPreSeasonWorkflowPreview(
  save: PersistedSaveGame,
  persistence: PersistenceService = createPersistenceService(),
): Promise<PreSeasonWorkflowPreview> {
  const { nextSeasonId, nextSeasonLabel } = buildNextSeasonContext(save.gameState);
  const controlModes = save.gameState.teams.map((team) => getTeamControlMode(save, team.teamId));
  const controlSummary = {
    manualTeams: controlModes.filter((mode) => mode === "manual").length,
    aiTeams: controlModes.filter((mode) => mode === "ai").length,
    passiveTeams: controlModes.filter((mode) => mode === "passive").length,
  };
  const prizePreview = await buildPrizeMoneyPreview(
    { saveId: save.saveId, seasonId: save.gameState.season.id, source: "sqlite", phase: "season_end" },
    persistence,
  );
  const facilityPreviews = save.gameState.teams.map((team) => previewFacilitySeasonEndFinance(save, team.teamId));
  const totalPrizeMoney = roundValue(prizePreview.items.reduce((sum, item) => sum + (item.prizeMoney ?? 0), 0));
  const totalRankChangePrize = prizePreview.summary.totalRankChangePrize == null ? null : roundValue(prizePreview.summary.totalRankChangePrize);
  const totalSponsorLegacy = roundValue(prizePreview.items.reduce((sum, item) => sum + (item.seasonCash ?? 0), 0));
  const sponsorSettlementPreview = previewSponsorSettlement(save.gameState, "season_end");
  const sponsorPaidToDate = roundValue(
    (save.gameState.seasonState.sponsorPayoutLogs ?? [])
      .filter((log) => log.seasonId === save.gameState.season.id)
      .reduce((sum, log) => sum + log.cashDelta, 0),
  );
  const totalSponsor = roundValue(
    Math.max(totalSponsorLegacy, sponsorPaidToDate + sponsorSettlementPreview.totalCashDelta),
  );
  const sponsorPreviewState = regenerateSponsorOffersForSeason(ensureSeasonSponsorOffers(save.gameState));
  const sponsorChoiceSummary = buildSponsorChoiceSummary(sponsorPreviewState);
  const manualSponsorChoicesPending = sponsorChoiceSummary.filter((entry) => entry.requiresManualChoice).length;
  const totalUpkeep = roundValue(facilityPreviews.reduce((sum, item) => sum + item.facilityUpkeepTotal, 0));
  const totalFacilityIncome = roundValue(facilityPreviews.reduce((sum, item) => sum + item.facilityIncomeTotal, 0));
  const totalSalary = roundValue(save.gameState.teams.reduce((sum, team) => sum + getSalaryTotal(save.gameState, team.teamId), 0));
  const cashBefore = roundValue(save.gameState.teams.reduce((sum, team) => sum + (toFiniteNumber(team.cash) ?? 0), 0));
  const cashAfterRewards = roundValue(
    prizePreview.items.reduce((sum, item) => sum + (item.projectedCash ?? item.currentCash ?? 0), 0),
  );
  const cashAfterFacilities = roundValue(cashAfterRewards + totalFacilityIncome - totalUpkeep);
  const prizeApplyLogs = save.gameState.seasonState.cashPrizeApplyLogs ?? [];
  const currentSeasonPrizeApplyLogs = prizeApplyLogs.filter((log) => log.seasonId === save.gameState.season.id);
  const prizeApplied = currentSeasonPrizeApplyLogs.length > 0;
  // Audit #5: die Spielerentwicklungs-Vorschau kommt jetzt aus DEMSELBEN organischen Dry-Run, den der
  // Apply nutzt (previewSeasonEndProgressionBatch) — statt aus dem nie angewendeten Legacy-Szenario
  // (hartkodiert „power +1" + XP-Kosten + blocked). Damit zeigt der Vorschauschritt das real
  // angewendete Ergebnis (Vorschau == Apply), nicht ein fiktives Upgrade-Modell.
  const seasonEndProgressionPreview = previewSeasonEndProgressionBatch(save);
  const developmentPlayers = seasonEndProgressionPreview.teamApplies.flatMap((entry) => entry.preview.players);
  const contractPreview = previewSeasonEndContracts(save);
  // VERLÄNGERN ODER FREIGEBEN (Chris 19.11., lib/contracts/vertragsentscheidung.ts): offene Entscheidungen menschlicher Teams
  // sperren den Saisonwechsel — kein stilles Weiterlaufen mit `renewal_pending`.
  const vertragsSperre = vertragsentscheidungSperrgruende(save.gameState);
  // Ebenso: erst das Fenster zum Saisonwechsel oeffnen, sonst faellt der ganze Markt aus (lib/market/transfer-wechsel-fenster.ts).
  const fensterSperre = wechselFensterNochZuOeffnen(save.gameState) ? [WECHSEL_FENSTER_NICHT_GEOEFFNET] : [];
  const marketPreviewWarning = "market_candidate_scan_deferred_use_transfermarkt_tab_or_ai_market_apply_service";
  const nextSeasonConfirmToken = buildConfirmToken({
    saveId: save.saveId,
    fromSeasonId: save.gameState.season.id,
    nextSeasonId,
    teamCount: save.gameState.teams.length,
    rosterCount: save.gameState.rosters.length,
  });
  const rewardsWarnings = [
    ...prizePreview.globalWarnings,
    ...facilityPreviews.flatMap((preview) => preview.warnings.map((warning) => `${preview.team?.shortCode ?? preview.team?.teamId}:${warning}`)),
    prizePreview.source.prizeTable === "missing" ? "prize_money_source_missing" : null,
    totalSponsor <= 0 && manualSponsorChoicesPending === 0 ? "sponsor_source_missing" : null,
  ].filter((entry): entry is string => Boolean(entry));
  const steps: PreSeasonWorkflowStep[] = [
    {
      stepId: "season_review",
      label: "Season Review",
      status: "preview_only",
      productive: false,
      summary: {
        seasonId: save.gameState.season.id,
        finalStandings: Object.keys(save.gameState.seasonState.standings ?? {}).length,
        snapshots: save.gameState.seasonState.seasonSnapshots?.length ?? 0,
        productiveWrites: false,
      },
      warnings: [],
      blockingReasons: [],
      confirmToken: null,
    },
    {
      stepId: "season_rewards",
      label: "Preisgeld & Finanzen",
      status: prizePreview.blockedRules.length > 0 ? "blocked" : rewardsWarnings.length > 0 ? "warning" : "ready",
      productive: true,
      summary: {
        cashBefore,
        prizeMoney: totalPrizeMoney,
        rankChangePrize: totalRankChangePrize,
        sponsor: totalSponsor,
        cashAfterRewards,
        prizeApplied,
        alreadyApplied: prizeApplied,
        applyLogCount: currentSeasonPrizeApplyLogs.length,
      },
      warnings: [...rewardsWarnings, prizeApplied ? "already_applied" : "prize_money_open"],
      blockingReasons: prizePreview.blockedRules,
      confirmToken: "USE_CASH_PRIZE_AND_FACILITY_CONFIRM_STEPS",
    },
    {
      stepId: "facilities",
      label: "Facilities",
      status: facilityPreviews.some((preview) => preview.blockingReasons.length > 0) ? "blocked" : facilityPreviews.some((preview) => preview.warnings.length > 0) ? "warning" : "ready",
      productive: true,
      summary: { facilityUpkeep: totalUpkeep, facilityIncome: totalFacilityIncome, salaryTotal: totalSalary, cashAfterFacilities },
      warnings: facilityPreviews.flatMap((preview) => preview.warnings.map((warning) => `${preview.team?.shortCode ?? preview.team?.teamId}:${warning}`)),
      blockingReasons: facilityPreviews.flatMap((preview) => preview.blockingReasons.map((blocker) => `${preview.team?.shortCode ?? preview.team?.teamId}:${blocker}`)),
      confirmToken: "USE_FACILITY_SEASON_END_CONFIRM_STEP",
    },
    {
      stepId: "player_development",
      label: "Spielerentwicklung (organisch)",
      status: "ready",
      productive: true,
      summary: {
        players: developmentPlayers.length,
        improving: developmentPlayers.filter((player) => (player.organicProgression?.netSetpoints ?? 0) > 0).length,
        declining: developmentPlayers.filter((player) => (player.organicProgression?.netSetpoints ?? 0) < 0).length,
        classChanges: developmentPlayers.filter((player) => player.organicProgression?.classChanged === true).length,
        netSetpointsTotal: roundValue(
          developmentPlayers.reduce((sum, player) => sum + (player.organicProgression?.netSetpoints ?? 0), 0),
        ),
        blocked: developmentPlayers.filter((player) => player.blockers.length > 0).length,
        productiveWrites: true,
      },
      warnings: [...seasonEndProgressionPreview.warnings, "applied_with_next_season_setup"],
      blockingReasons: [],
      confirmToken: "APPLIED_WITH_NEXT_SEASON_SETUP",
    },
    {
      stepId: "preseason_management",
      label: "Training / Ziele",
      status: "preview_only",
      productive: false,
      summary: { facilityUpgradeServiceReady: true, specialistWingPrepared: true, manualTeamsWaiting: controlSummary.manualTeams, aiTeamsReady: controlSummary.aiTeams },
      warnings: ["existing_apply_services_only", "manual_teams_wait_for_user_decision"],
      blockingReasons: [],
      confirmToken: null,
    },
    {
      stepId: "transfer_window_session",
      label: "Transferfenster",
      status: controlSummary.aiTeams > 0 ? "ready" : "preview_only",
      productive: true,
      summary: {
        aiTeams: controlSummary.aiTeams,
        manualTeamsSkipped: controlSummary.manualTeams,
        passiveTeamsSkipped: controlSummary.passiveTeams,
        usesSellThenBuyCycles: true,
        maxTeamCycles: 5,
        maxLeagueRounds: 3,
      },
      warnings: [
        "human_teams_no_auto_transfer",
        "sell_then_repreview_then_buy_per_team_cycle",
        "uses runTransferWindowSession via ai-transfer-window-session-service",
        "transfer_history_required",
        marketPreviewWarning,
      ],
      blockingReasons: [],
      confirmToken: "USE_AI_MARKET_APPLY_CONFIRM_TOKEN_TRANSFER_WINDOW",
    },
    {
      stepId: "contract_renewal",
      label: "Verlängern",
      status: contractPreview.blockingReasons.length > 0 ? "blocked" : contractPreview.expiringCount > 0 ? "warning" : "ready",
      productive: true,
      summary: {
        renewalServiceReady: true,
        expiringContracts: contractPreview.expiringCount,
        outOfContractAfterTick: contractPreview.outOfContractAfterTickCount,
        manualDecisionsRequired: contractPreview.manualDecisionCount,
        aiRenewalCandidates: contractPreview.aiRenewalCandidates,
        aiReleaseCandidates: contractPreview.aiReleaseCandidates,
        contractEventsExisting: save.gameState.seasonState.contractEvents?.length ?? 0,
      },
      // Die offenen Entscheidungen sperren NICHT diesen Schritt (die Alterung muss laufen koennen), nur den Saisonwechsel unten.
      warnings: [...contractPreview.warnings, ...vertragsSperre],
      blockingReasons: contractPreview.blockingReasons,
      confirmToken: contractPreview.confirmToken,
    },
    {
      stepId: "sponsor_choice",
      /**
       * CHRIS: „nimm die Warnung raus für Sponsoren, die werden in s2 sauber dann gepickt."
       *
       * Der Schritt hing an `requiresManualChoice` — also daran, ob ein manuell gefuehrtes Team
       * schon einen Vertrag fuer die KOMMENDE Saison hat. Am Saisonende hat es den nie: die
       * Angebote werden hier ueberhaupt erst erzeugt (`regenerateSponsorOffersForSeason` weiter
       * oben), gewaehlt wird in der neuen Saison. Der Schritt meldete damit dauerhaft eine Blockade
       * fuer etwas, das planmaessig spaeter passiert — am echten Spielstand gemessen lief der
       * Saisonwechsel trotzdem durch (`applied: true`), die Meldung stand also ohne Folge daneben.
       *
       * Der Schritt bleibt als Hinweis stehen (Angebote sind da, Prognose steht), blockiert aber
       * nicht mehr. Die echte Sponsor-PFLICHT sitzt unveraendert woanders: der Abschluss-Gate in
       * `season-completion-service.ts:234` verlangt weiterhin einen Vertrag fuer die LAUFENDE
       * Saison — dort haengt echtes Geld dran (die Vorschau zieht Gehalt nur mit Vertrag ab).
       */
      label: "Sponsor wählen",
      status: sponsorChoiceSummary.some((entry) => entry.hasContract) ? "ready" : "warning",
      productive: true,
      summary: {
        offersReady: sponsorChoiceSummary.reduce((sum, entry) => sum + entry.offers.length, 0),
        contractsSigned: sponsorChoiceSummary.filter((entry) => entry.hasContract).length,
        manualPending: manualSponsorChoicesPending,
        projectedSponsorCash: getSeasonSponsorCashTotal(sponsorPreviewState),
        avgCommercialRating: Math.round(
          sponsorChoiceSummary.reduce((sum, entry) => sum + entry.commercialRating.score, 0) /
            Math.max(1, sponsorChoiceSummary.length),
        ),
      },
      warnings: ["sponsor_offers_regenerated_after_transfer_window"],
      blockingReasons: [],
      confirmToken: "SPONSOR_CHOICE_READY",
    },
    {
      stepId: "next_season_setup",
      label: "Season Setup",
      status: "ready",
      productive: true,
      summary: { nextSeasonId, nextSeasonLabel, resetLineups: save.gameState.seasonState.lineupDrafts?.length ?? 0, resetFormCards: save.gameState.seasonState.formCards?.length ?? 0, matchday: 1, standingsReset: true },
      warnings: ["team_control_settings_preserved", "rosters_and_transfer_history_preserved"],
      blockingReasons: [...vertragsSperre, ...fensterSperre],
      confirmToken: nextSeasonConfirmToken,
    },
    {
      stepId: "next_season_ready",
      label: "Neue Saison aktivieren",
      status: "ready",
      productive: true,
      summary: { button: "Neue Saison starten", gamePhaseAfterApply: "season_active", reconciliation: "local_save_scope_and_counts" },
      warnings: [],
      blockingReasons: [],
      confirmToken: nextSeasonConfirmToken,
    },
  ];
  const warnings = [...new Set(steps.flatMap((step) => step.warnings))];
  const blockingReasons = [...new Set(steps.flatMap((step) => step.blockingReasons))];

  return {
    ok: blockingReasons.length === 0,
    dryRun: true,
    productiveWrites: false,
    saveContext: {
      saveId: save.saveId,
      seasonId: save.gameState.season.id,
      nextSeasonId,
      nextSeasonLabel,
      gamePhase: save.gameState.gamePhase ?? "season_active",
    },
    controlSummary,
    steps,
    warnings,
    blockingReasons,
  };
}

/** Antwort nach dem Saisonstart ohne Vorschau: die Oberflaeche wechselt danach ohnehin auf die Startseite und laedt den Spielstand neu. */
function schlankeAntwortNachSaisonstart(
  save: PersistedSaveGame,
  setup: ReturnType<typeof buildPreSeasonNextSeasonSetupToken>,
  gameState: GameState,
): PreSeasonWorkflowPreview {
  const modi = save.gameState.teams.map((team) => getTeamControlMode(save, team.teamId));
  return {
    ok: true,
    dryRun: true,
    productiveWrites: false,
    saveContext: {
      saveId: save.saveId,
      seasonId: gameState.season.id,
      nextSeasonId: setup.nextSeasonId,
      nextSeasonLabel: setup.nextSeasonLabel,
      gamePhase: gameState.gamePhase ?? "season_active",
    },
    controlSummary: {
      manualTeams: modi.filter((mode) => mode === "manual").length,
      aiTeams: modi.filter((mode) => mode === "ai").length,
      passiveTeams: modi.filter((mode) => mode === "passive").length,
    },
    steps: [
      {
        stepId: "next_season_setup",
        label: "Season Setup",
        status: "ready",
        productive: true,
        summary: { nextSeasonId: setup.nextSeasonId, nextSeasonLabel: setup.nextSeasonLabel, matchday: 1, standingsReset: true },
        warnings: [],
        blockingReasons: [],
        confirmToken: setup.confirmToken,
      },
    ],
    warnings: [],
    blockingReasons: [],
  };
}

export async function applyPreSeasonNextSeasonSetup(
  save: PersistedSaveGame,
  confirmToken: string | null | undefined,
  persistence: PersistenceService = createPersistenceService(),
  /**
   * `ohneVorschau` (23.12., der Knopf „Neue Saison starten"): die komplette Vorschau lief vor und nach dem Wechsel noch einmal mit, nur fuer
   * die Antwort (je mehrere Sekunden, in denen der Server steht). Gebucht wird dasselbe; bei jeder Ablehnung kommt weiter die volle Vorschau zurueck.
   */
  optionen: { ohneVorschau?: boolean } = {},
): Promise<PreSeasonWorkflowApplyResult> {
  // FENSTER_UEBERHANG: wird der Start nach dem Raeumen doch abgelehnt (oder bricht er ab), kommen die Verkaeufe wieder zurueck.
  const merker: { zurueck?: () => void } = {};
  try {
    const ergebnis = await wendeNeueSaisonAn(save, confirmToken, persistence, optionen, merker);
    if (!ergebnis.applied) merker.zurueck?.();
    return ergebnis;
  } catch (error) {
    merker.zurueck?.();
    throw error;
  }
}

async function wendeNeueSaisonAn(
  save: PersistedSaveGame,
  confirmToken: string | null | undefined,
  persistence: PersistenceService,
  optionen: { ohneVorschau?: boolean },
  merker: { zurueck?: () => void },
): Promise<PreSeasonWorkflowApplyResult> {
  // Captured before any `await` below. Everything from here to the final persist keeps mutating
  // this exact in-memory `save` snapshot; re-checked against the freshly stored saveVersion right
  // before persisting so a concurrent co-op write that lands during one of those awaits (e.g. the
  // prize-money preview's real fs.readFile) is never silently clobbered.
  // FENSTER_UEBERHANG: "Neue Saison" schliesst das Fenster, KI und delegierte Teams raeumen vorher auf (vor dem Merken der saveVersion).
  // Token EINMAL gegen den Stand pruefen, den der Aufrufer gesehen hat (das Raeumen aendert die Kadergroesse und damit den Token).
  // Geraeumt wird erst, wenn auch keine Sperre des Menschen und kein ungeoeffnetes Fenster im Weg steht: sonst bleibt der Stand unberuehrt.
  const tokenPasst = confirmToken === buildPreSeasonNextSeasonSetupToken(save).confirmToken;
  if (tokenPasst && menschenSperren(save.gameState).length === 0 && !wechselFensterNochZuOeffnen(save.gameState)) {
    const vorher = save;
    save = raeumeVorNeuerSaison(save, persistence);
    const geraeumt = save.gameState.saveVersion ?? 0;
    merker.zurueck = () => {
      // Hat inzwischen ein anderer Weg gespeichert (Koop, oder die neue Saison steht schon), wird nicht ueberschrieben.
      const jetzt = persistence.getSaveById(vorher.saveId);
      if (save === vorher || (jetzt?.gameState.saveVersion ?? 0) !== geraeumt) return;
      persistence.saveSingleplayerState(vorher.saveId, vorher.gameState, { status: vorher.status, restoresPreviousState: true });
    };
  }
  const expectedSaveVersion = save.gameState.saveVersion ?? 0;
  const setup = buildPreSeasonNextSeasonSetupToken(save);
  let gemerkteVorschau: Promise<PreSeasonWorkflowPreview> | null = null;
  const vorschau = () => (gemerkteVorschau ??= buildPreSeasonWorkflowPreview(save, persistence));
  if (!optionen.ohneVorschau) await vorschau();
  if (!tokenPasst) {
    const preview = await vorschau();
    return {
      ...preview,
      dryRun: false,
      productiveWrites: true,
      applied: false,
      appliedStepId: null,
      auditLogId: null,
      blockingReasons: [...preview.blockingReasons, confirmToken ? "preseason_preview_stale" : "confirm_token_required"],
    };
  }
  // VERLÄNGERN ODER FREIGEBEN: die Vorschau meldet es, die Buchung verweigert es auch (sonst liefe ein veralteter Knopf durch).
  const offeneVertraege = menschenSperren(save.gameState);
  if (offeneVertraege.length > 0) {
    const preview = await vorschau();
    return {
      ...preview,
      dryRun: false,
      productiveWrites: true,
      applied: false,
      appliedStepId: null,
      auditLogId: null,
      blockingReasons: [...new Set([...preview.blockingReasons, ...offeneVertraege])],
    };
  }
  const penaltyResult = applyFormCardPenaltyToStandings(save);
  const progressionResult = materializeSeasonEndProgressionBeforeNextSeason(penaltyResult.save, persistence);
  if (progressionResult.blockingReasons.length > 0) {
    const preview = await vorschau();
    return {
      ...preview,
      dryRun: false,
      productiveWrites: true,
      applied: false,
      appliedStepId: null,
      auditLogId: null,
      warnings: [...preview.warnings, ...penaltyResult.warnings, ...progressionResult.warnings],
      blockingReasons: progressionResult.blockingReasons,
    };
  }

  const snapshotResult = buildSaveWithRequiredSeasonSnapshot(progressionResult.save);
  if (snapshotResult.blockingReasons.length > 0) {
    const preview = await vorschau();
    return {
      ...preview,
      dryRun: false,
      productiveWrites: true,
      applied: false,
      appliedStepId: null,
      auditLogId: null,
      warnings: [...preview.warnings, ...penaltyResult.warnings, ...snapshotResult.warnings, ...progressionResult.warnings],
      blockingReasons: snapshotResult.blockingReasons,
    };
  }

  // Erst nach den uebrigen Pruefungen (nichts ist geschrieben): ohne geoeffnetes Fenster faellt der Markt zum Saisonwechsel aus.
  if (wechselFensterNochZuOeffnen(save.gameState)) {
    const preview = await vorschau();
    return {
      ...preview,
      dryRun: false,
      productiveWrites: true,
      applied: false,
      appliedStepId: null,
      auditLogId: null,
      blockingReasons: [...new Set([...preview.blockingReasons, WECHSEL_FENSTER_NICHT_GEOEFFNET])],
    };
  }

  // Playoff: offene Duelle in der Arena spielen, bevor der Auf-/Abstieg gebucht wird.
  const playoff = await playoffVorSaisonwechsel(snapshotResult.save);
  const leagueMovementResult = applyPendingLeagueMovementBeforeNextSeason({ ...snapshotResult.save, gameState: playoff.gameState });
  leagueMovementResult.warnings.push(...playoff.warnings);
  const { gameState, auditLog } = buildNextSeasonGameState(leagueMovementResult.save);

  // Re-read the persisted save immediately before writing the built next-season state. If its
  // saveVersion has moved since `expectedSaveVersion` was captured, a co-op write from the other
  // seat committed while this request was awaiting I/O above — abort instead of overwriting it
  // with a next-season state derived from the now-stale snapshot. The caller (route handler)
  // surfaces this as a non-applied result with a conflict reason; the client can reload and retry.
  const currentSave = persistence.getSaveById(save.saveId);
  const currentSaveVersion = currentSave?.gameState.saveVersion ?? 0;
  if (!currentSave || currentSaveVersion !== expectedSaveVersion) {
    const preview = await vorschau();
    return {
      ...preview,
      dryRun: false,
      productiveWrites: true,
      applied: false,
      appliedStepId: null,
      auditLogId: null,
      warnings: [...preview.warnings, ...penaltyResult.warnings, ...snapshotResult.warnings, ...progressionResult.warnings],
      blockingReasons: ["concurrent_save_write_conflict"],
    };
  }

  persistence.saveSingleplayerState(save.saveId, gameState);
  const nextPreview = optionen.ohneVorschau
    ? schlankeAntwortNachSaisonstart(save, setup, gameState)
    : await buildPreSeasonWorkflowPreview({ ...progressionResult.save, gameState }, persistence);

  return {
    ...nextPreview,
    dryRun: false,
    productiveWrites: true,
    applied: true,
    appliedStepId: "next_season_setup",
    auditLogId: auditLog.logId,
    warnings: [
      ...nextPreview.warnings,
      ...penaltyResult.warnings,
      ...snapshotResult.warnings,
      ...leagueMovementResult.warnings,
      ...progressionResult.warnings,
      `season_end_progression_applied:teams=${progressionResult.teamsApplied}:events=${progressionResult.playerEventsCreated}`,
    ],
    steps: nextPreview.steps.map((step) =>
      step.stepId === "next_season_setup" || step.stepId === "next_season_ready"
        ? { ...step, status: "applied" as const }
        : step,
    ),
  };
}
