import { arenaAktiv } from "@/lib/arena/arena-regel";
import { zusagenReserviert } from "@/lib/market/kauf-zusage";
import { createHash, randomUUID } from "node:crypto";

import type { GameState, TeamFacilityCollection } from "@/lib/data/olyDataTypes";
import {
  FACILITY_CATALOG_BY_ID,
  SPECIALIST_WING_VARIANTS,
  type FacilityId,
  type SpecialistWingVariant,
} from "@/lib/facilities/facility-catalog";
import {
  calculateFacilityIncome,
  facilityEffectText,
  facilityLevelDefinitionFuer,
  calculateFacilityUpkeep,
  getFacilityEfficiency,
  getTeamFacilityState,
} from "@/lib/facilities/facility-effects";
import { berechneAusbauKosten } from "@/lib/facilities/facility-upgrade-kosten";
import { fertigAnText, legeBauAn, leseGebaeudeBau, planeBauzeit } from "@/lib/facilities/facility-bauzeit";
import { FACILITY_CONDITION_FULL } from "@/lib/facilities/facility-condition";
import { effektMitReha } from "@/lib/facilities/reha-wirkung-anzeige";
import { pruefeGebaeudeGegenVorstandFreigabe } from "@/lib/finance/vorstand-budgetfreigabe";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { gebaeudeArtenAktivFuer } from "@/lib/resolve/gebaeude-arten";
import type { PersistedSaveGame, PersistenceService } from "@/lib/persistence/types";

export type FacilityUpgradePreview = {
  ok: boolean;
  dryRun: true;
  action: FacilityUpgradeAction;
  confirmToken: string | null;
  team: { teamId: string; shortCode: string; name: string } | null;
  facility: { facilityId: FacilityId; label: string; variant: string | null } | null;
  currentLevel: number;
  nextLevel: number | null;
  currentEffect: string;
  nextEffect: string | null;
  upgradeCost: number | null;
  refundAmount: number | null;
  currentUpkeep: number;
  newUpkeep: number;
  currentIncome: number;
  newIncome: number;
  cashBefore: number | null;
  cashAfter: number | null;
  /**
   * BAUZEIT (07.12.): gesetzt, wenn dieser Ausbau Bauzeit hat (Stempel „neu“). Dann steht die neue Stufe erst nach `spieltage` gebuchten
   * Spieltagen im Bestand; bezahlt wird jetzt. `null` = sofort fertig wie bisher (Rueckbau, Regel aus, Arena).
   */
  bauzeit: { spieltage: number; fertigAn: { saisonNr: number; tag: number }; fertigAnText: string } | null;
  warnings: string[];
  blockingReasons: string[];
  saveContext: {
    saveId: string;
    seasonId: string;
    saveStatus: string;
  };
};

export type FacilityUpgradeApplyResult = Omit<FacilityUpgradePreview, "dryRun"> & {
  dryRun: false;
  applied: boolean;
  facilityEventId: string | null;
  // Populated with the freshly-persisted save whenever `applied` is true, so bulk callers (e.g.
  // applyAiManagerPlan looping over many teams/actions) can chain straight into it instead of
  // re-reading via persistence.getSaveById — each such read re-materializes the full GameState
  // from SQL (cost scales with total players/history and was measured to reach 100+ms and rising
  // per call on multi-season saves), which turns an O(actions) plan into an O(actions × state size)
  // one. See outputs/real-engine-s1s5-final/progress-log.md (2026-07-04, applyCanonicalManagerPlan
  // 141s/season-3 case study).
  save?: PersistedSaveGame | null;
};

export type FacilityUpgradeAction = "upgrade" | "downgrade";

function roundValue(value: number, digits = 2) {
  return Number(value.toFixed(digits));
}

function buildConfirmToken(input: {
  saveId: string;
  teamId: string;
  facilityId: FacilityId;
  currentLevel: number;
  nextLevel: number;
  upgradeCost: number;
  refundAmount: number;
  cashBefore: number;
  action: FacilityUpgradeAction;
  variant?: string | null;
  bauzeit?: number | null;
}) {
  return createHash("sha256")
    .update(
      [
        input.saveId,
        input.teamId,
        input.facilityId,
        input.currentLevel,
        input.nextLevel,
        input.upgradeCost,
        input.refundAmount,
        input.cashBefore,
        input.action,
        input.variant ?? "none",
        ...(input.bauzeit ? [`bau${input.bauzeit}`] : []),
      ].join(":"),
    )
    .digest("hex");
}

function normalizeVariant(value?: string | null): SpecialistWingVariant | null {
  if (!value) return null;
  return Object.prototype.hasOwnProperty.call(SPECIALIST_WING_VARIANTS, value)
    ? (value as SpecialistWingVariant)
    : null;
}

function buildNextFacilityState(input: {
  current: TeamFacilityCollection;
  facilityId: FacilityId;
  nextLevel: number;
  seasonId: string;
  variant?: string | null;
}) {
  const existing = input.current.facilities[input.facilityId];
  return {
    facilities: {
      ...input.current.facilities,
      [input.facilityId]: {
        ...existing,
        level: input.nextLevel,
        enabled: input.nextLevel > 0,
        conditionPct: FACILITY_CONDITION_FULL,
        activeVariant: input.variant ?? existing?.activeVariant,
        lastPaidSeasonId: input.seasonId,
        disabledReason: input.nextLevel > 0 ? undefined : "not_built",
      },
    },
  } satisfies TeamFacilityCollection;
}

function buildWarnings(input: {
  cashBefore: number | null;
  cashAfter: number | null;
  currentUpkeep: number;
  newUpkeep: number;
  currentIncome: number;
  newIncome: number;
  upgradeCost: number | null;
  isIncomeFacility: boolean;
}) {
  const warnings: string[] = [];
  if (input.cashBefore != null && input.upgradeCost != null && input.upgradeCost > input.cashBefore * 0.35) {
    warnings.push("transfer_budget_risk");
  }
  if (input.newUpkeep > input.currentUpkeep + 3 || input.newUpkeep > 8) {
    warnings.push("high_upkeep_warning");
  }
  if (input.cashAfter != null && input.cashAfter < 10) {
    warnings.push("cash_after_upgrade_low");
  }
  if (input.isIncomeFacility && input.newIncome <= input.currentIncome) {
    warnings.push("income_source_missing");
  }
  if (input.newUpkeep > input.currentUpkeep) {
    warnings.push("season_upkeep_unpaid_risk");
  }
  return warnings;
}

/** GEBAEUDE_UEBERSCHUSS (21.12.): `ausUeberschuss` = Art des Rendite-Gebaeudes; der Ausbau zahlt aus dem Ueberschuss und verbraucht keinen Investitionstopf. */
export type FacilityUpgradeOptionen = { ausUeberschuss?: "fanshop" | "marketing" | "stadion" | "bedarf" };

export function previewFacilityUpgrade(
  save: PersistedSaveGame,
  teamId: string,
  facilityId: FacilityId,
  variant?: string | null,
  action: FacilityUpgradeAction = "upgrade",
  optionen?: FacilityUpgradeOptionen,
): FacilityUpgradePreview {
  const gameState = save.gameState;
  const team = gameState.teams.find((entry) => entry.teamId === teamId) ?? null;
  const facility = FACILITY_CATALOG_BY_ID[facilityId] ?? null;
  const teamFacilities = getTeamFacilityState(gameState, teamId);
  const storedLevel = Math.max(0, Math.min(5, Math.round(teamFacilities.facilities[facilityId]?.level ?? 0)));
  // WICHTIG: Für Upgrade/Downgrade IMMER den gespeicherten Level nehmen, NICHT getFacilityLevel() — das
  // liefert bei deaktivierter/verfallener (condition<=0) Facility 0, wodurch ein "Upgrade" auf eine
  // kaputte L5-Arena sie auf L1 zurücksetzen würde (Datenverlust). Der storedLevel erhält den echten Level;
  // der facility_disabled-Blocker unten (currentLevel>0 + disabledReason) greift dadurch korrekt und zwingt
  // stattdessen zur Reparatur (die den Level behält).
  const currentLevel = facility ? storedLevel : 0;
  const nextLevel = facility
    ? action === "downgrade"
      ? Math.max(currentLevel - 1, 0)
      : Math.min(currentLevel + 1, facility.maxLevel)
    : null;
  const currentDefinition = facility ? facilityLevelDefinitionFuer(teamFacilities, facilityId, currentLevel) : null;
  const nextDefinition = facility && nextLevel != null ? facilityLevelDefinitionFuer(teamFacilities, facilityId, nextLevel) : null;
  const downgradeRefundSourceDefinition = action === "downgrade" && facility ? facilityLevelDefinitionFuer(teamFacilities, facilityId, currentLevel) : null;
  const existingVariant = teamFacilities.facilities.specialist_wing?.activeVariant ?? null;
  const normalizedVariant =
    facilityId === "specialist_wing"
      ? currentLevel > 0
        ? normalizeVariant(existingVariant)
        : normalizeVariant(variant)
      : null;
  const nextTeamFacilities =
    facility && nextLevel != null && nextDefinition
      ? {
          ...buildNextFacilityState({
            current: teamFacilities,
            facilityId,
            nextLevel,
            seasonId: gameState.season.id,
            variant: facilityId === "specialist_wing" ? normalizedVariant : undefined,
          }),
          // GEBAEUDE_ARTEN (21.12.): der abgeleitete Fan-Faktor reist in die Vorschau mit (nur zum Rechnen, nie gespeichert).
          ...(teamFacilities.fanartikelFaktor != null ? { fanartikelFaktor: teamFacilities.fanartikelFaktor } : {}),
          // GELDGEBAEUDE (24.12.): dasselbe fuer die abgeleiteten Gebaeudewerte (neue Kosten, Fan-/Liga-/Wirtschaftsfaktor).
          ...(teamFacilities.gebaeudeWerte ? { gebaeudeWerte: teamFacilities.gebaeudeWerte } : {}),
        }
      : teamFacilities;
  const currentUpkeep = calculateFacilityUpkeep(teamFacilities);
  const newUpkeep = calculateFacilityUpkeep(nextTeamFacilities);
  const currentIncome = calculateFacilityIncome(teamFacilities);
  const newIncome = calculateFacilityIncome(nextTeamFacilities);
  const rawUpgradeCost = action === "upgrade" ? nextDefinition?.upgradeCost ?? null : 0;
  // Gezeigt = gebucht: dieselbe Rechenstelle wie die Gebaeude-Seite (`berechneAusbauKosten`).
  const upgradeCost =
    action === "upgrade" && team && nextLevel != null
      ? berechneAusbauKosten(gameState, teamId, facilityId, nextLevel) ?? rawUpgradeCost
      : rawUpgradeCost;
  const refundAmount =
    action === "downgrade" && downgradeRefundSourceDefinition
      ? roundValue(downgradeRefundSourceDefinition.upgradeCost * 0.25)
      : null;
  const cashBefore = team?.cash ?? null;
  const cashAfter =
    cashBefore != null && upgradeCost != null
      ? roundValue(cashBefore - upgradeCost + (refundAmount ?? 0))
      : cashBefore;
  const bauPlan = action === "upgrade" && facility && nextLevel != null && nextLevel > currentLevel ? planeBauzeit(gameState, nextLevel) : null;
  const laufenderBau = facility ? leseGebaeudeBau(gameState, teamId, facilityId) : null;
  const blockingReasons: string[] = [];

  if (save.status !== "active") blockingReasons.push("save_not_active");
  if (!team) blockingReasons.push("team_not_found");
  if (!facility) blockingReasons.push("facility_not_found");
  if (facility && action === "upgrade" && currentLevel >= facility.maxLevel) blockingReasons.push("facility_max_level");
  // BAUZEIT: je Gebaeude hoechstens ein Ausbau gleichzeitig; ein Rueckbau waehrend des Baus waere ein Widerspruch.
  if (laufenderBau) blockingReasons.push("facility_bau_laeuft");
  if (facility && action === "downgrade" && currentLevel <= 0) blockingReasons.push("facility_min_level");
  if (action === "upgrade" && teamFacilities.facilities[facilityId]?.disabledReason && currentLevel > 0) {
    blockingReasons.push("facility_disabled");
  }
  if (facilityId === "specialist_wing" && action === "upgrade" && currentLevel === 0 && !normalizedVariant) {
    blockingReasons.push("specialist_wing_variant_required");
  }
  if (facilityId === "specialist_wing" && action === "upgrade" && currentLevel > 0 && variant && variant !== existingVariant) {
    blockingReasons.push("specialist_wing_variant_switch_not_supported");
  }
  // ARENA (22.11.): mit den Platzarten ersetzt der Ausbau von Hand (Finanzen, Reiter Arena) das Gebaeude "Arena Upgrade".
  if (facilityId === "arena_upgrade" && action === "upgrade" && arenaAktiv(gameState)) blockingReasons.push("arena_ersetzt_durch_platzarten");
  // GEBAEUDE_ARTEN (21.12.): die Marketing-Zentrale gibt es nur in Spielen mit dem Stempel `gebaeudeArten` (nur neue Spiele).
  if (facilityId === "marketing_center" && action === "upgrade" && !gebaeudeArtenAktivFuer(gameState)) blockingReasons.push("marketing_zentrale_nur_neue_spiele");
  // KAUF_ZUSAGE: für zugesagte Neuzugänge festgehaltenes Geld wird nicht verbaut.
  if (cashAfter != null && cashAfter - (action === "upgrade" ? zusagenReserviert(gameState, teamId).kasse : 0) < 0) blockingReasons.push("insufficient_cash");
  // Finanzkonzept V2: Gebaeude zahlen aus dem Investitionstopf des Vorstands (hart, Mensch und KI gleich).
  // GEBAEUDE_UEBERSCHUSS (21.12.): die KI zahlt aus dem Ueberschuss, nicht aus dem Investitionstopf; die Sparauflage des Vorstands gilt weiter (hart, Mensch und KI gleich).
  if (action === "upgrade" && team && facility && upgradeCost != null && upgradeCost > 0 && optionen?.ausUeberschuss) {
    const vorstand = pruefeGebaeudeGegenVorstandFreigabe(gameState, teamId, 0);
    if (vorstand.stand.gedeckelt && vorstand.stand.stufe === "sparauflage" && !vorstand.stand.alleAufEineKarte.aktiv) blockingReasons.push("vorstand_gebaeude_sparauflage");
  } else if (action === "upgrade" && team && facility && upgradeCost != null && upgradeCost > 0) {
    const vorstand = pruefeGebaeudeGegenVorstandFreigabe(gameState, teamId, upgradeCost);
    if (!vorstand.ok && vorstand.reason) blockingReasons.push(vorstand.reason);
  }

  const confirmToken =
    blockingReasons.length === 0 && team && facility && nextLevel != null && upgradeCost != null && cashBefore != null
      ? buildConfirmToken({
          saveId: save.saveId,
          teamId,
          facilityId,
          currentLevel,
          nextLevel,
          upgradeCost,
          refundAmount: refundAmount ?? 0,
          cashBefore,
          action,
          variant: normalizedVariant,
          bauzeit: bauPlan?.spieltage ?? null,
        })
      : null;

  return {
    ok: blockingReasons.length === 0,
    dryRun: true,
    action,
    confirmToken,
    team: team ? { teamId: team.teamId, shortCode: team.shortCode, name: team.name } : null,
    facility: facility ? { facilityId, label: facility.label, variant: normalizedVariant } : null,
    currentLevel,
    nextLevel,
    currentEffect: currentDefinition ? effektMitReha(gameState, facilityId, currentLevel, facilityEffectText(teamFacilities, facilityId, currentLevel) ?? currentDefinition.effectDescription) : "Level 0: kein Effekt",
    nextEffect: nextDefinition ? effektMitReha(gameState, facilityId, nextLevel ?? 0, facilityEffectText(nextTeamFacilities, facilityId, nextLevel ?? 0) ?? nextDefinition.effectDescription) : (action === "downgrade" && nextLevel === 0 ? "Level 0: kein Effekt" : null),
    upgradeCost,
    refundAmount,
    currentUpkeep,
    newUpkeep,
    currentIncome,
    newIncome,
    cashBefore,
    cashAfter,
    bauzeit: bauPlan ? { spieltage: bauPlan.spieltage, fertigAn: bauPlan.fertigAn, fertigAnText: fertigAnText(gameState, bauPlan.fertigAn) } : null,
    warnings: buildWarnings({
      cashBefore,
      cashAfter,
      currentUpkeep,
      newUpkeep,
      currentIncome,
      newIncome,
      upgradeCost,
      isIncomeFacility: facility?.effectType === "season_income",
    }),
    blockingReasons,
    saveContext: {
      saveId: save.saveId,
      seasonId: gameState.season.id,
      saveStatus: save.status,
    },
  };
}

export function applyFacilityUpgrade(
  save: PersistedSaveGame,
  teamId: string,
  facilityId: FacilityId,
  confirmToken: string | null | undefined,
  variant?: string | null,
  actionOrPersistence: FacilityUpgradeAction | PersistenceService = "upgrade",
  persistenceOverride?: PersistenceService,
  optionen?: FacilityUpgradeOptionen,
): FacilityUpgradeApplyResult {
  const action = typeof actionOrPersistence === "string" ? actionOrPersistence : "upgrade";
  const persistence = typeof actionOrPersistence === "string" ? persistenceOverride ?? createPersistenceService() : actionOrPersistence;
  const preview = previewFacilityUpgrade(save, teamId, facilityId, variant, action, optionen);
  if (!preview.ok || !preview.confirmToken || confirmToken !== preview.confirmToken) {
    return {
      ...preview,
      dryRun: false,
      applied: false,
      facilityEventId: null,
      blockingReasons: [...preview.blockingReasons, confirmToken ? "facility_upgrade_preview_stale" : "confirm_token_required"],
    };
  }

  if (!preview.team || !preview.facility || preview.nextLevel == null || preview.upgradeCost == null) {
    return {
      ...preview,
      dryRun: false,
      applied: false,
      facilityEventId: null,
      blockingReasons: [...preview.blockingReasons, "facility_upgrade_preview_stale"],
    };
  }

  const currentFacilities = getTeamFacilityState(save.gameState, teamId);
  const bauPlan = action === "upgrade" && preview.bauzeit ? planeBauzeit(save.gameState, preview.nextLevel) : null;
  if (bauPlan && action === "upgrade") {
    // BAUZEIT: nur bezahlen und den Bau eintragen. Die Stufe im Bestand bleibt die alte bis zur Fertigstellung.
    const eventId = `facility-event-${randomUUID()}`;
    const now = new Date().toISOString();
    const mitBau = legeBauAn(
      {
        ...save.gameState,
        teams: save.gameState.teams.map((team) =>
          team.teamId === teamId ? { ...team, cash: roundValue(team.cash - preview.upgradeCost!) } : team,
        ),
      },
      teamId,
      {
        facilityId,
        vonStufe: preview.currentLevel,
        zielStufe: preview.nextLevel,
        bauzeit: bauPlan.spieltage,
        startPos: bauPlan.startPos,
        fertigPos: bauPlan.fertigPos,
        kosten: preview.upgradeCost,
        variante: preview.facility.variant,
        gestartetAm: now,
      },
    );
    const nextGameState: GameState = {
      ...mitBau,
      seasonState: {
        ...mitBau.seasonState,
        facilityEvents: [
          {
            eventId,
            seasonId: save.gameState.season.id,
            teamId,
            facilityId,
            // Stufe unveraendert: der Ereignis-Eintrag traegt die Kosten (Investitionstopf, Ledger), die Meldung kommt bei Fertigstellung.
            previousLevel: preview.currentLevel,
            nextLevel: preview.currentLevel,
            cost: preview.upgradeCost,
            timestamp: now,
            source: "facility_build_started",
            ...(optionen?.ausUeberschuss ? { ausUeberschuss: optionen.ausUeberschuss } : {}),
            previousConditionPct: getFacilityEfficiency(currentFacilities, facilityId).conditionPct,
            nextConditionPct: getFacilityEfficiency(currentFacilities, facilityId).conditionPct,
          },
          ...(save.gameState.seasonState.facilityEvents ?? []),
        ],
      },
    };
    const persistedSave = persistence.saveSingleplayerState(save.saveId, nextGameState);
    return { ...preview, dryRun: false, applied: true, facilityEventId: eventId, blockingReasons: [], save: persistedSave };
  }
  const nextFacilities = buildNextFacilityState({
    current: currentFacilities,
    facilityId,
    nextLevel: preview.nextLevel,
    seasonId: save.gameState.season.id,
    variant: preview.facility.variant,
  });
  const eventId = `facility-event-${randomUUID()}`;
  const nextGameState: GameState = {
    ...save.gameState,
    teams: save.gameState.teams.map((team) =>
      team.teamId === teamId
        ? {
            ...team,
            cash: roundValue(team.cash - preview.upgradeCost! + (preview.refundAmount ?? 0)),
          }
        : team,
    ),
    seasonState: {
      ...save.gameState.seasonState,
      teamFacilities: {
        ...(save.gameState.seasonState.teamFacilities ?? {}),
        [teamId]: nextFacilities,
      },
      facilityEvents: [
        {
          eventId,
          seasonId: save.gameState.season.id,
          teamId,
          facilityId,
          previousLevel: preview.currentLevel,
          nextLevel: preview.nextLevel,
          cost: action === "downgrade" ? -(preview.refundAmount ?? 0) : preview.upgradeCost,
          timestamp: new Date().toISOString(),
          source: action === "downgrade" ? "manual_facility_downgrade" : "manual_facility_upgrade",
          ...(optionen?.ausUeberschuss && action === "upgrade" ? { ausUeberschuss: optionen.ausUeberschuss } : {}),
          previousConditionPct: getFacilityEfficiency(currentFacilities, facilityId).conditionPct,
          nextConditionPct: FACILITY_CONDITION_FULL,
        },
        ...(save.gameState.seasonState.facilityEvents ?? []),
      ],
    },
  };

  const persistedSave = persistence.saveSingleplayerState(save.saveId, nextGameState);

  return {
    ...preview,
    dryRun: false,
    applied: true,
    facilityEventId: eventId,
    blockingReasons: [],
    save: persistedSave,
  };
}
