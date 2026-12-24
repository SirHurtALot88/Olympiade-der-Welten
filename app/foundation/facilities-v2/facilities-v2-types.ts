import type { GameState, GebaeudeWerteKontext, Team } from "@/lib/data/olyDataTypes";
import type { ArenaAktionFn } from "@/lib/arena/arena-aktion-typen";
import type { FacilityId, SpecialistWingVariant } from "@/lib/facilities/facility-catalog";

export type FacilityRowView = {
  id: FacilityId;
  name: string;
  description: string;
  effect: string;
  level: number;
  nextLevel: number;
  upgradeCost: number | null;
  /** Gebuchter Ausbaupreis je Stufe 1..max (Index 0 = Stufe 1), aus `berechneAusbauLeiter`. */
  stufenKosten: Array<number | null>;
  currentUpkeep: number;
  nextUpkeep: number;
  currentIncome: number;
  nextIncome: number;
  /** GEBAEUDE_ARTEN (21.12.): gesetzt, wenn der Fanshop ein Fanartikel-Gebaeude ist (Fan-Faktor des Teams); sonst `null`. */
  fanartikelFaktor?: number | null;
  /** GEBAEUDE_WERTE (24.12.): gesetzt, wenn die neuen Trainingsgebäude-Werte gelten (Wirkungstexte der Stufen); sonst `null`. */
  gebaeudeWerte?: GebaeudeWerteKontext | null;
  conditionPct: number;
  efficiencyPct: number;
  conditionStatus: string;
  maintenanceCost: number;
  sourceStatus: string;
  currentEffect: string;
  nextLevelEffect: string;
  /** Gebaute Variante des Specialist Wing (nur ab Stufe 1), aus dem Facility-State; sonst `null`. */
  variant?: string | null;
  /** BAUZEIT (07.12.): laeuft gerade ein Ausbau? Die Stufe `level` gilt bis zur Fertigstellung weiter. */
  bau?: {
    zielStufe: number;
    bauzeit: number;
    /** Noch zu buchende Spieltage. */
    noch: number;
    /** 0..1 */
    fortschritt: number;
    fertigAnText: string;
  } | null;
  /** BAUZEIT: Bauzeit des naechsten Ausbaus, wenn er jetzt beginnt (`null` = Regel aus, hoechste Stufe oder Arena). */
  nextBauzeit?: { spieltage: number; fertigAnText: string } | null;
  /** BAUZEIT: hat die Regel fuer diesen Spielstand Bauzeit? */
  bauzeitAktiv?: boolean;
  /** REHA_VERLETZUNG (21.12.): rechnet dieser Spielstand die Reha-Minderung von Verletzungsdauer und -chance? Dann zeigt die Stufenleiter sie. */
  rehaAktiv?: boolean;
};

export type FacilityUpgradePreviewView = {
  ok: boolean;
  action?: "upgrade" | "downgrade";
  confirmToken: string | null;
  facility: { facilityId: FacilityId; label: string; variant: string | null } | null;
  currentLevel: number;
  nextLevel: number | null;
  currentEffect: string;
  nextEffect: string | null;
  upgradeCost: number | null;
  refundAmount?: number | null;
  /** BAUZEIT: gesetzt, wenn dieser Ausbau Bauzeit hat. */
  bauzeit?: { spieltage: number; fertigAnText: string } | null;
  currentUpkeep: number;
  newUpkeep: number;
  currentIncome: number;
  newIncome: number;
  cashAfter: number | null;
  warnings: string[];
  blockingReasons: string[];
} | null;

export type FacilityMaintenancePreviewView = {
  ok: boolean;
  confirmToken: string | null;
  facility: { facilityId: FacilityId; label: string } | null;
  conditionPct: number;
  nextConditionPct: number;
  efficiencyPct: number;
  nextEfficiencyPct: number;
  maintenanceCost: number;
  cashAfter: number | null;
  warnings: string[];
  blockingReasons: string[];
} | null;

export type FacilitiesV2ClientProps = {
  /** Spielstand: Vorstands-Freigabe, Arena-Stand und Delegation werden daraus gelesen (nie geschrieben). */
  gameState: GameState;
  /** Aktiver Spielstand: damit rechnet der Server die Wirkung der Trainingsgebäude auf den Kader. */
  saveId?: string | null;
  /** Schreibweg der Arena (`POST /api/arena`), derselbe wie auf der Finanzseite. */
  onArenaAktion?: ArenaAktionFn;
  /** Sprung zur Finanzseite (Dauerkarten, Ereignisse, „Alles auf eine Karte“). */
  onOpenFinances?: () => void;
  source: "sqlite" | "prisma";
  managementLocked?: boolean;
  managementLockedReason?: string | null;
  selectedTeam: Team;
  selectedTeamControlMode?: string | null;
  seasonLabel: string;
  onOpenTraining?: () => void;
  onOpenTeams?: () => void;
  facilityPanelTarget?: { facilityId: FacilityId; action: "upgrade" | "downgrade" | "maintenance" } | null;
  onCloseFacilityPanel?: () => void;
  summary: {
    cashCurrent: number;
    netFacilityResult: number;
    recoveryAfterTraining: number;
  };
  /**
   * Beliebtheitsfaktor des Teams (real, echte Liga-Werte) — treibt die
   * Arena-Einnahme (Basis × Beliebtheit). Optional: fehlt der Liga-Kontext im
   * jeweiligen Render, bleibt der KPI-Chip ausgeblendet (kein Fake-Wert).
   */
  beliebtheit?: {
    value: number;
    erfolg: number;
    favShare: number;
    starpower: number;
  } | null;
  trainingFacilityEffectPreview?: {
    trainingXp: {
      before: number;
      modifierPct: number;
      after: number;
    };
    recovery: {
      before: number;
      modifierPct: number;
      flatBonus: number;
      after: number;
    };
    recoveryAfterTraining: number;
    scouting: { level: number; label: string };
    analytics: { level: number; label: string };
    warnings: string[];
  } | null;
  facilityRows: FacilityRowView[];
  specialistWingVariant: SpecialistWingVariant;
  specialistWingOptions: Array<{ value: SpecialistWingVariant; label: string }>;
  onSetSpecialistWingVariant: (variant: SpecialistWingVariant) => void;
  facilityUpgradeBusy: boolean;
  facilityUpgradePreview: FacilityUpgradePreviewView;
  facilityUpgradeError: string | null;
  facilityUpgradeSuccess: string | null;
  facilityMaintenanceBusy: boolean;
  facilityMaintenancePreview: FacilityMaintenancePreviewView;
  facilityMaintenanceError: string | null;
  facilityMaintenanceSuccess: string | null;
  onRunFacilityUpgradePreview: (facilityId: FacilityId, action?: "upgrade" | "downgrade") => void;
  onConfirmFacilityUpgrade: () => void;
  onRunFacilityMaintenancePreview: (facilityId: FacilityId) => void;
  onConfirmFacilityMaintenance: () => void;
};
