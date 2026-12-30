import type { PpTagesKurve } from "@/lib/resolve/pp-tages-kurve";
import type { VerletzungsQuote } from "@/lib/fatigue/fatigue-calibration";
import type { ErgebnisAnzeigeZahl } from "@/lib/resolve/ergebnis-anzeige-typen";
import type { FormMoralRegeln } from "@/lib/morale/form-moral-regeln";
import type { BelastungsRegelVersion } from "@/lib/fatigue/belastung-regel";
import type {
  AiLineupStrategy,
  DisciplineCategory,
  FormCardPlanRecord,
  FormCardColor,
  GameState,
  LineupDraftModifiers,
  SeasonDisciplineScheduleEntry,
  PlayerAttributeSheetStats,
  TeamPowerAttributeTag,
  TeamPowerCategory,
  TeamPowerConditionalTrigger,
  TeamPowerEffectType,
  TeamPowerTargetMode,
  TeamStrategyProfile,
} from "@/lib/data/olyDataTypes";
// `import type` -- wird beim Bauen vollstaendig entfernt (reine Typ-Information), zieht also
// NICHT die Playwright-/`node:fs`-Importe von arena-headless-runner.ts in irgendein Bundle, das
// diese Datei importiert (derselbe Grund, aus dem `seedZuZahl`/`buildArenaMatchSeed` als
// LAUFZEIT-Funktionen eigens nach arena-seed.ts verschoben wurden -- hier reicht der Typ).
import type { ArenaMomentEintrag } from "@/lib/battle/arena-headless-runner";
import type { ArenaAusfall } from "@/lib/resolve/legacy-matchday-resolve-types";
// `import type` -- zieht KEINE Laufzeitabhaengigkeit, s. Kommentar an `ArenaMomentEintrag` oben
// (mini-dm-pod-resolve.ts selbst ist zwar "rein", der Typ-Import ist hier trotzdem bewusst so
// markiert, falls das je aendert).
import type { BattlefieldPodRohdaten, MiniDmFfaPodRohdaten } from "@/lib/resolve/mini-dm-pod-resolve";
import type { BahnPodRohdaten } from "@/lib/resolve/bahn-pod-resolve";
import type { SupportWerte } from "@/lib/resolve/arena-support";
import type { Begegnung } from "@/lib/beziehungen/begegnungen";
import type { Karte } from "@/lib/resolve/schiri-karten";
import type { ArenaVorfall } from "@/lib/verletzung/verletzungs-moment";

export type DisciplineSide = "d1" | "d2";

export type LegacyLineupEntryInput = {
  disciplineId: string;
  disciplineSide: DisciplineSide;
  slotIndex: number;
  playerId: string;
  activePlayerId: string | null;
  isCaptain?: boolean;
};

export type LegacyActivePlayerRef = {
  id: string;
  saveId: string;
  seasonId: string;
  teamId: string;
  playerId: string;
  contractLength?: number | null;
  salary?: number | null;
  upkeep?: number;
  marketValue?: number | null;
};

/**
 * Vorberechnetes Einsatz-Verletzungsrisiko je Intensitaetsstufe (Schonen/Normal/Pushen).
 *
 * Alle drei Stufen werden serverseitig aus dem ECHTEN Modell berechnet
 * (`projectMatchdayInjuryRisk` in lib/fatigue/fatigue-injury-service.ts), damit die
 * Einsatzliste beim Umschalten der Intensitaet nur noch nachschlagen muss, statt die
 * Formel clientseitig nachzubauen — Nachbau war der Weg, auf dem Anzeige und Wurf
 * bisher auseinanderliefen (Anzeige auf aktueller Fatigue, Wurf auf Fatigue + Last).
 */
export type LegacyInjuryRiskProjectionRef = Record<
  "conserve" | "normal" | "push",
  {
    fatigueBeforeRoll: number;
    matchdayLoad: number;
    /**
     * Aktive Erholung, die im selben Zug gegengerechnet wird (0, solange
     * `OLY_FATIGUE_ACTIVE_RECOVERY` aus ist). `fatigueBeforeRoll` traegt sie bereits — das Feld
     * steht hier, damit eine Anzeige „Last 16, davon 11 erholt" aufmachen kann, ohne zu rechnen.
     */
    activeRecovery?: number;
    riskPercent: number;
    bandLabel: string;
  }
>;

export type LegacyBelastungsPauseRef = {
  /** Spieltags-Index (1-basiert), nach dem die Pause liegt. */
  nachSpieltag: number;
  nachMatchdayId: string;
  spieltageGesamt: number;
  gebucht: boolean;
  /** Nur wenn gebucht: Erholung dieses Teams im Schnitt und je Spieler. */
  eintraege?: Array<{ playerId: string; fatigueVorher: number; erholung: number; fatigueNachher: number; verletzt?: boolean }>;
};

/**
 * Was die Einsatzliste braucht, um die Last je Platz SELBST mit `berechneEinsatzLast` zu rechnen
 * (gezeigt = gebucht): Trait-Multiplikator, Einsatz-Multiplikatoren und aktive Erholung des Spielers.
 */
export type LegacyBelastungsBasisRef = {
  traitMultiplikator: number;
  einsatzMultiplikator: Record<"conserve" | "normal" | "push", number>;
  aktiveErholung: number;
  /** Grundlast der alten Regel (MATCHDAY_FATIGUE_LOAD). */
  altGrundlast: number;
  /** Nur für den Ausblick der Einsatzliste: Erholung eines spielfreien Spieltags (Reha-Zentrum, Trainingsmodus). */
  bankErholung?: number;
  /** Trainingsanteil in der Erschöpfung (bleibt beim Pausieren stehen) und sein Zuwachs je Spieltag. */
  trainingsSchicht?: number;
  trainingsZuwachs?: number;
};

export type LegacyRosterPlayerRef = {
  id: string;
  name: string;
  portraitUrl?: string | null;
  className?: string;
  race?: string;
  displayMarketValue?: number | null;
  displaySalary?: number | null;
  potential?: number | null;
  ovr?: number | null;
  pps?: number | null;
  fatigue?: number | null;
  injuryStatus?: "healthy" | "injured" | "recovering" | null;
  injuryUntilMatchday?: string | null;
  /**
   * Spieltag, an dem die Verletzung entstanden ist. Unterscheidet fuer die Aufstellungspruefung
   * die Verletzung WAEHREND des laufenden Spieltags (in D1 zugezogen, kein Fehler der Aufstellung)
   * von der Sperre aus einem Vorspieltag (echter Fehler) — s. `legacy-lineup-validator.ts`.
   */
  injuredAtMatchdayId?: string | null;
  injuryRiskPercent?: number | null;
  injuryRiskBand?: string | null;
  injuryRiskLabel?: string | null;
  injuryRiskProjection?: LegacyInjuryRiskProjectionRef | null;
  belastungsBasis?: LegacyBelastungsBasisRef | null;
  availabilityBlocker?: "player_injured_unavailable" | null;
  /** Karten-Sperre (16.12., lib/resolve/schiri-karten.ts): der Spieler ist wegen Rot oder fuenf Gelber gesperrt (nicht verletzt); der Blocker oben gilt trotzdem. Nur Anzeige und Texte. */
  gesperrt?: { grund: "rot" | "gelb5" | "bestechung" | "neuzugang" | "leiden" | "torwache" } | null;
  form?: number | null;
  traitsPositive?: string[];
  traitsNegative?: string[];
  attributeStats?: PlayerAttributeSheetStats | null;
  attributeRatings?:
    | Partial<Record<keyof PlayerAttributeSheetStats, string | null>>
    | null;
  coreStats: {
    pow: number;
    spe: number;
    men: number;
    soc: number;
  };
};

export type LegacyDisciplineScoreRef = {
  playerId: string;
  disciplineId: string;
  score: number;
};

export type LegacyLineupContext = {
  saveId: string;
  seasonId: string;
  matchdayId: string;
  teamId: string;
  entries: LegacyLineupEntryInput[];
  disciplinePlayerCounts: Record<string, number>;
  disciplineSidePlayerCounts?: Record<string, number>;
  disciplineSideCaptainCounts?: Record<string, number>;
  activePlayers: LegacyActivePlayerRef[];
  rosterPlayers?: LegacyRosterPlayerRef[];
  disciplineScores: LegacyDisciplineScoreRef[];
  moraleByPlayerId?: Record<string, LegacyMoralePerformanceRef> | null;
};

export type LegacyMoralePerformanceRef = {
  morale: number;
  multiplier: number;
  modifierPct: number;
  label: "boost" | "neutral" | "risk";
  contractDragPct?: number | null;
};

export type LegacyLineupEntryScore = {
  playerId: string;
  activePlayerId: string | null;
  disciplineId: string;
  disciplineSide: DisciplineSide;
  slotIndex: number;
  name?: string;
  score: number | null;
  baseDisciplineScore?: number | null;
  fatigueStatus?: "mapped" | "missing_source";
  fatigueCount?: number | null;
  fatigueMultiplier?: number | null;
  fatigueAdjustedScore?: number | null;
  injuryStatus?: "mapped" | "not_applied";
  injuryMultiplier?: number | null;
  injuryAdjustedScore?: number | null;
  moraleStatus?: "mapped" | "missing_source" | "not_applied";
  morale?: number | null;
  moraleMultiplier?: number | null;
  moraleModifierPct?: number | null;
  /** Spieler-Form (18.11.): Prozent auf den Spielerwert, nur mit aktivem Form + Moral. */
  formWirkungPct?: number | null;
  /** Punkte durch den Form-Multiplikator (eigener Schritt, nicht in `moraleModifier`). */
  formMultiplierPunkte?: number | null;
  /** Systematischer Form-Anteil (Multiplikator + flacher Kartenwert, ohne Tagesform-Zufall) — Grundlage der Form-Fortschreibung. */
  formSystematisch?: number | null;
  moraleModifier?: number | null;
  moraleAdjustedScore?: number | null;
  isCaptain?: boolean;
  captainMultiplier?: number | null;
  captainBonus?: number | null;
  mutatorBonus?: number | null;
  mutatorPpsBonus?: number | null;
  /**
   * MUTATOR ORGANISCH (29.09.): Trefferzahl dieses Spielers gegen den Spieltagswurf (0/1/2),
   * unabhaengig davon, ob der Treffer als flacher Bonus (`mutatorBonus`/`mutatorPpsBonus`) oder —
   * im Battle-Arena-Pfad — als Attributbonus IN der Simulation gewirkt hat.
   */
  mutatorHits?: number | null;
  formShare?: number | null; // pro Spieler angewandter Form-Anteil (flacher Kartenwert + Jitter)
  /** Sein eigener Intensitaets-Wurf (schonen/normal/pushen), seeded pro Spieler und Spieltag. */
  intensityShare?: number | null;
  /** Der Modifikator SEINER Slot-Rolle (Clutch Shot, Fastbreak und so weiter). */
  slotRoleShare?: number | null;
  /** Sein anteiliger Teil der echten Seiten-Effekte: Team-Power, Mutator-Rest, Rundung. */
  teamEffectShare?: number | null;
  /** Sein anteiliger Teil der Team-Power — eigenes Feld, damit die Buehne sie benennen kann. */
  teamPowerShare?: number | null;
  finalContribution?: number | null;
  sourceStatus?: "mapped" | "missing_source";
  warnings?: string[];
};

export type LegacyResolveMutatorMode = "legacy_selected_traits" | "mvp_forced_mutators";

export type LegacyMutatorSlotEffect = {
  slotKey: "mutator1" | "mutator2";
  label: string;
  hitCount?: number;
  scoreModifier: number;
  playerPpsModifier: number;
  teamPpsModifier: number | null;
  teamPpsStatus: "ready" | "missing_source";
  affectedPlayerIds: string[];
  sourceStatus: "ready" | "missing_source";
};

export type LegacyLineupScoreResult = {
  disciplineId?: string;
  disciplineSide?: DisciplineSide;
  requiredPlayers?: number | null;
  selectedPlayers?: number;
  missingPlayers?: number;
  isComplete?: boolean;
  entries: LegacyLineupEntryScore[];
  baseScore?: number;
  fatigueStatus?: "mapped" | "missing_source";
  fatigueModifier?: number | null;
  moraleStatus?: "mapped" | "missing_source" | "not_applied";
  moraleModifier?: number | null;
  intensity?: "conserve" | "normal" | "push" | null;
  intensityModifier?: number | null;
  slotRoleModifier?: number | null;
  captainStatus?: "mapped" | "missing_source";
  captainBonusTotal?: number | null;
  formCardsAvailable?: number | null;
  formCardsSelected?: number | null;
  formCardStatus?: "ready" | "missing_source";
  formCardLabel?: string | null;
  formModifier?: number | null;
  mutatorMode?: LegacyResolveMutatorMode;
  mutatorText?: string | null;
  mutatorModifier?: number | null;
  teamPowerSelected?: number | null;
  teamPowerStatus?: "ready" | "missing_source";
  teamPowerLabel?: string | null;
  teamPowerModifier?: number | null;
  teamPowerImpact?: number | null;
  teamPowerBasePct?: number | null;
  teamPowerConditionalPct?: number | null;
  teamPowerAttributeFitPct?: number | null;
  teamPowerEffectType?: TeamPowerEffectType | null;
  teamPowerTargetMode?: TeamPowerTargetMode | null;
  teamPowerTargetLimit?: number | null;
  mutatorSlots?: LegacyMutatorSlotEffect[];
  teamPpsModifier?: number | null;
  teamPpsStatus?: "ready" | "missing_source";
  finalPreviewScore?: number;
  modifierWarnings?: string[];
  totalScore: number;
  missingScores: string[];
  validationWarnings: string[];
};

export type LegacyLineupValidationResult = {
  isValid: boolean;
  errors: string[];
  warnings: string[];
};

export type LegacyLineupKeyParams = {
  saveId: string;
  seasonId: string;
  matchdayId: string;
  teamId: string;
};

export type LegacyLineupDraft = LegacyLineupKeyParams & {
  lineupId: string;
  status: "draft" | "submitted" | "locked" | "resolved";
  entries: LegacyLineupEntryInput[];
  modifiers: LineupDraftModifiers;
  createdAt: string;
  updatedAt: string;
};

export type LegacyFormCardOption = {
  id: string;
  playerId: string;
  playerName: string;
  color: FormCardColor;
  value: number;
  isUsed: boolean;
  usedByLineupId: string | null;
};

export type LegacyTeamPowerOption = {
  id: string;
  label: string;
  description: string;
  category: TeamPowerCategory;
  effectType: TeamPowerEffectType;
  targetMode: TeamPowerTargetMode;
  targetLimit: number;
  conditionalBonusPct: number;
  conditionalTrigger: TeamPowerConditionalTrigger | null;
  conditionalDescription: string | null;
  source: "team_identity" | "facility";
  sourceFacilityId: string | null;
  modifier: number;
  positiveAttributeTags: TeamPowerAttributeTag[];
  negativeAttributeTag: TeamPowerAttributeTag | null;
  chargesTotal: number;
  chargesUsed: number;
  chargesRemaining: number;
  selectedForSeason: boolean;
  isUsedUp: boolean;
  isPassive: boolean;
};

export type LegacyMutatorTraitOption = {
  label: string;
  value: string;
  polarity: "positive" | "negative";
};

export type LegacyModifierSelectionSourceStatus = "ready" | "missing_source";

export type LegacyModifierEffectStatus = "ready" | "pending_source" | "missing_source";

export type LegacyModifierSourceSummary = {
  selectionStatus: LegacyModifierSelectionSourceStatus;
  effectStatus: LegacyModifierEffectStatus;
  sourceLabel: string;
  warnings: string[];
};

export type LegacyLineupPreview = LegacyLineupDraft & {
  disciplineSideScores: LegacyLineupScoreResult[];
  scorePreview: LegacyLineupScoreResult;
  totalScore: number;
  validationWarnings: string[];
  missingScores: string[];
};

export type LegacyLineupSaveResult =
  | {
      ok: true;
      draft: LegacyLineupDraft;
      warnings: string[];
    }
  | {
      ok: false;
      errors: string[];
      warnings: string[];
    };

export type LegacyLineupRepositoryContext = LegacyLineupKeyParams & {
  entries: LegacyLineupEntryInput[];
  disciplinePlayerCounts: Record<string, number>;
  disciplineSidePlayerCounts?: Record<string, number>;
  disciplineSideCaptainCounts?: Record<string, number>;
  /**
   * REVIEW-FIX (PR #930, 14.09.): additiv, optional — dieselben Schluessel wie
   * `disciplineSidePlayerCounts` ("<disciplineId>::d1"/"::d2"), aber mit dem `playerCount`, das
   * NUR die legacy-PPS-Scoring-Lookup (`getRankToPointsValue()`) lesen darf. Fehlt der Schluessel
   * (jeder Aufrufer/Test vor diesem Fix), faellt der Leser auf `disciplineSidePlayerCounts`/
   * `disciplinePlayerCounts` zurueck — bit-identisch zum Stand davor. S.
   * `SeasonDisciplineScheduleSlot.legacyScorePlayerCount` fuer die volle Begruendung.
   */
  disciplineSideLegacyScorePlayerCounts?: Record<string, number>;
  activePlayers: LegacyActivePlayerRef[];
  disciplineScores: LegacyDisciplineScoreRef[];
};

export type LegacyLineupContextMeta = LegacyLineupKeyParams & {
  d1DisciplineId: string | null;
  d2DisciplineId: string | null;
};

export type LegacyLineupLoadedContext = LegacyLineupRepositoryContext & {
  gameState?: GameState;
  /**
   * BELASTUNGSREGEL DIESER SAISON (21.11., lib/fatigue/belastung-regel-stempel.ts): "v2" = Last je Platz aus
   * Stufe und Resistenz. Fehlt = "alt" (16 je Einsatz). Die Einsatzliste rechnet damit die Slot-Vorschau.
   */
  belastungsRegel?: BelastungsRegelVersion;
  /** Risikokurve der Verletzungen durch Erschoepfung (`verletzungsQuoteWirksam`), damit die Vorschau je Platz dieselbe wie der Wurf rechnet. */
  verletzungsQuote?: VerletzungsQuote;
  /** Pause nach Spieltag 10 (nur v2): wann sie liegt und ob sie schon gebucht ist. */
  belastungsPause?: LegacyBelastungsPauseRef | null;
  lineupStrategy?: AiLineupStrategy;
  save: {
    id: string;
    name: string;
    status: string;
  };
  season: {
    id: string;
    saveId: string;
    name: string;
    year: number;
    currentMatchday: number;
    status: string;
  };
  matchday: {
    id: string;
    seasonId: string;
    index: number;
    label: string;
    status: string;
  };
  team: {
    id: string;
    shortCode: string;
    name: string;
    logoPath?: string | null;
  };
  teamSeasonState: {
    id: string;
    saveId: string;
    seasonId: string;
    teamId: string;
    cash: number;
    budget: number;
    rosterLimit: number;
    playerOpt?: number;
  };
  teamIdentity: {
    pow: number;
    spe: number;
    men: number;
    soc: number;
  };
  teamStrategyProfile?: TeamStrategyProfile | null;
  allTeamIdentities?: Array<{
    teamId: string;
    teamCode: string;
    teamName: string;
    pow: number;
    spe: number;
    men: number;
    soc: number;
  }>;
  rosterPlayers: LegacyRosterPlayerRef[];
  disciplines: Array<{
    id: string;
    name: string;
    category: DisciplineCategory;
  }>;
  seasonDisciplineSchedule?: SeasonDisciplineScheduleEntry[];
  disciplineWeights: Array<{
    disciplineId: string;
    attributeKey: string;
    weightPct: number;
  }>;
  seasonDisciplineConfigs: Array<{
    disciplineId: string;
    originalOrder: number | null;
    displayOrder: number | null;
    playerCount: number | null;
    requiredCaptains?: number;
    mutator1: string | null;
    mutator2: string | null;
    sourceStatus?: string;
  }>;
  existingDraft: LegacyLineupDraft | null;
  contextMeta: LegacyLineupContextMeta;
  lineupContract?: Array<{
    disciplineId: string;
    displayName: string;
    order: number | null;
    requiredPlayers: number | null;
    requiredCaptains: number;
    category: string;
    scoringField: string;
    rankSource: string | null;
    rankSourceStatus: string;
    isSupported: boolean;
    sourceStatus: string;
  }>;
  matchdayContract?: {
    matchdayId: string;
    matchdayLabel: string;
    matchdayIndex: number;
    sourceStatus?: string;
    sourceNote?: string | null;
    discipline1: {
      disciplineId: string;
      displayName: string;
      requiredPlayers: number | null;
      requiredCaptains: number;
      category: string;
      rankSource: string | null;
      rankSourceStatus: string;
      sourceStatus: string;
      disciplineSide: DisciplineSide;
    } | null;
    discipline2: {
      disciplineId: string;
      displayName: string;
      requiredPlayers: number | null;
      requiredCaptains: number;
      category: string;
      rankSource: string | null;
      rankSourceStatus: string;
      sourceStatus: string;
      disciplineSide: DisciplineSide;
    } | null;
    seasonCaptainSlots: number;
    totalDisciplineSidesInSeason: number;
  };
  teamStatus?: {
    lineupFilledCount: number;
    totalLineupSides: number;
    captainUsedCount: number;
    captainUsedSides?: string[];
    /**
     * Kapitaens-Seiten der Saison OHNE den Entwurf des aktuellen Spieltags (s. `buildTeamStatus`).
     * Fehlt das Feld (aeltere Kontextquellen), faellt die KI auf das Abziehen aus `captainUsedSides` zurueck.
     */
    captainUsedSidesBeforeCurrentMatchday?: string[];
    captainSlots: number;
    displayLabel: string;
  };
  fatigueByPlayerId?: Record<string, { count: number; multiplier: number }> | null;
  injuryByPlayerId?: Record<string, { injuredThisMatchday: boolean; multiplier: number }> | null;
  injurySourceStatus?: "mapped" | "not_applied";
  moraleByPlayerId?: Record<string, LegacyMoralePerformanceRef> | null;
  fatigueSourceStatus?: "mapped" | "missing_source";
  teamDisciplineRanks?: Record<string, { rank: number | null; score?: number | null; sourceStatus: string; rankSource?: string | null }>;
  captainRule?: {
    seasonCaptainSlots: number;
    perDisciplineSideMaxCaptains: number;
    sourceStatus: string;
  };
  contextLoadMode?: "sqlite_local" | "prisma_reference";
  formCardSource?: LegacyModifierSourceSummary;
  mutatorSource?: LegacyModifierSourceSummary;
  teamPowerSource?: LegacyModifierSourceSummary;
  formCards?: LegacyFormCardOption[];
  formCardPlans?: FormCardPlanRecord[];
  /** Regelstand von Form + Moral + Farbregel, vom SERVER gesetzt (Review-Befund 3): Anzeige und lokale Vorschau lesen ihn statt `process.env`. */
  formMoralRegeln?: FormMoralRegeln;
  teamPowers?: LegacyTeamPowerOption[];
  teamPowerWindows?: Record<string, {
    disciplineId: string;
    rankSource: string;
    sourceStatus: string;
    top8Rivals: Array<{ teamId: string; teamName: string; rank: number; relationship: number }>;
  }>;
  mutatorTraitOptions?: LegacyMutatorTraitOption[];
};

export type LegacyLineupContextLoadResult =
  | {
      ok: true;
      context: LegacyLineupLoadedContext;
      warnings: string[];
    }
  | {
      ok: false;
      errors: string[];
      warnings: string[];
    };

export type LegacyLineupPreviewResult =
  | {
      ok: true;
      contextMeta: LegacyLineupContextMeta;
      validation: LegacyLineupValidationResult;
      disciplineSideScores: LegacyLineupScoreResult[];
      scorePreview: LegacyLineupScoreResult;
      warnings: string[];
    }
  | {
      ok: false;
      errors: string[];
      warnings: string[];
    };

export type LegacyLineupValidationOptions = {
  enforceCompleteness?: boolean;
  /**
   * Der Entwurf ist gesperrt — der Spieltag laeuft bereits oder ist gelaufen.
   *
   * Dann darf eine Verletzung die Aufstellung nicht mehr ungueltig machen: der Spieler war gesund,
   * als er aufgestellt wurde, und der Entwurf ist nicht mehr aenderbar. Siehe die Begruendung an
   * der Pruefung selbst (`legacy-lineup-validator.ts`).
   */
  lineupIsLocked?: boolean;
  /**
   * Die Eintraege des bisher gespeicherten Entwurfs — nur der Speicherweg einer Einsatzliste setzt
   * sie (`legacy-lineup-local-service.ts`, `buildValidationOptions`).
   *
   * Wer sich AN DIESEM Spieltag verletzt hat, darf im Entwurf stehen bleiben — aber nur auf dem
   * Platz, auf dem er gespielt hat (seine bereits gebuchte Seite). Ohne diese Liste konnte man ihn
   * beim Speichern aus D1 nehmen und in die noch offene D2 setzen: die Pruefung sah nur „heute
   * verletzt" und liess ihn mit einer Warnung durch (Chris, 18.11.: „gar nicht einsetzbar").
   * Fehlt die Liste (Bereitschaft, KI, Vorschau), gilt die bisherige Regel unveraendert.
   */
  bisherigeEintraege?: ReadonlyArray<{ playerId: string; disciplineId: string; disciplineSide: string }> | null;
  seasonCaptainLimit?: number;
  captainUsedBeforeCurrentDraft?: number;
  captainUsedBeforeCurrentDraftSides?: string[];
};

export type LegacyResolvePreviewOptions = {
  modifierMode?: LegacyResolveMutatorMode;
  captainMode?: "selected_captain" | "legacy_strongest_selected" | "missing_source";
  /**
   * WEG B (N-Team-Infrastruktur-Audit 13.09., Abschnitt 8 — Chris' ausdrueckliche Entscheidung
   * 15.09.): disziplin-bewusste Arena-Team-Punkte, `disciplineId -> teamId -> Override`. Ersetzt
   * die vorherigen flachen Felder `arenaTeamPointsByTeamId` + `arenaDisciplineId` aus dem B2-Fix
   * (Fund B2, selbes Audit-Dokument Abschnitt 4) durch EINE geschachtelte Map.
   *
   * WARUM DIE SCHACHTELUNG UND NICHT LAENGER EIN GUARD-FELD: `runBattleModeArenaMatchday()`
   * (lib/resolve/battle-mode-arena-team-points.ts) lief bis WEG B fuer HOECHSTENS EINE Disziplin
   * je Spieltag — `kickoffArenaMatchdayApply()` (lib/season/arena-matchday-resolve-service.ts)
   * liess bei ZWEI arena-aufgeloesten Disziplinen (D1 UND D2, gemessen 41 % aller Battle-Mode-
   * Spieltage, Audit Abschnitt 3) den GESAMTEN Spieltag auf den PPS-Pfad zurueckfallen
   * (`mehrdeutig`-Wache). Seit WEG B laeuft die Arena fuer BEIDE, wenn beide arena-aufgeloest
   * sind — zwei unabhaengige Zwei-Team-Duelle, eins je Disziplin (kein Vierer-/N-Team-Event, s.
   * Kommentar an `ArenaTeamPointsOverride`). Eine flache teamId-Map plus ein separates
   * `arenaDisciplineId`-Guard-Feld (der B2-Fix) haette hier zwei parallele Ergebnisse nicht mehr
   * tragen koennen, ohne dass eines das andere ueberschreibt — GENAU DAS beschreibt Fund B2. Mit
   * `disciplineId` als aeusserem Map-Schluessel ist die Identitaet STRUKTURELL statt durch ein
   * Guard-Feld erzwungen: `buildLegacyMatchdayResolvePreview()` liest fuer eine Disziplin NUR
   * `get(disciplineId)` — es gibt keine flache Map mehr, die versehentlich fuer die falsche
   * Disziplin gelesen werden koennte. Eine Disziplin ohne Eintrag hier (kein Arena-Duell gelaufen,
   * weil sie selbst nicht arena-aufgeloest ist ODER — heute nur noch bei einem Playwright-Fehler
   * fuer genau diese eine Disziplin — kein Ergebnis vorlag) bleibt unveraendert beim PPS-Pfad.
   *
   * `undefined`/leer/kein Eintrag fuer die aktuelle Disziplin aendert nichts am PPS-Pfad.
   */
  arenaTeamPointsByDisciplineId?: ReadonlyMap<
    string,
    ReadonlyMap<
      string,
      {
        teamPoints: number;
        arenaMatchSeed: string;
        momente?: ArenaMomentEintrag[];
        /** ANZEIGE-ZAHL (21.11., Spieltagswertung): Zeitsumme bzw. besiegte Gegner, s. `ErgebnisAnzeigeZahl`. */
        anzeige?: ErgebnisAnzeigeZahl;
        /**
         * Tasks #116/#118/#119/#126/#127 (Fechten/Showcase/Eiskunstlauf/Tennis/Schach
         * sequenziell+Reveal, Chris 13.10.): die Team-ID des Gegners in GENAU diesem
         * Zwei-Team-Duell -- durchgereicht aus `ArenaTeamPointsOverride.opponentTeamId`
         * (lib/resolve/battle-mode-arena-team-points.ts), das dieses Feld schon immer trug. Bis
         * hierher wurde es an dieser engen Zwischenstelle STILL fallengelassen (dieselbe Lücke
         * wie bei `momente`, bevor es hier ergänzt wurde) -- reine Typ-Erweiterung, keine
         * Laufzeitänderung: das Objekt trug das Feld schon, nur ungenutzt. Erlaubt der Bühne,
         * Board-für-Board-Paare für JEDE arena-aufgelöste Disziplin zu sequenzieren statt alle
         * Teams im Gleichschritt zu enthüllen (`prim === "lamps"` / `"klassen"` / `"stage"`).
         */
        opponentTeamId?: string;
        /**
         * PUNKTEVERHAELTNIS (docs/design/pps-duell-bruecke-punkteverhaeltnis-16-10.md): der
         * Seitenstand [dieses Team, Gegner] und der Ausgang des Arena-Duells — durchgereicht aus
         * `ArenaTeamPointsOverride.seiten`/`outcome`, das beide Felder schon immer trug ("fuer
         * Anzeige/Tie-Breaking"). Daraus rechnet der Resolve `marge`/`verhaeltnis`. Fehlt `seiten`,
         * gibt es fuer diese Zeile kein Verhaeltnis (0), die Punkte bleiben unberuehrt.
         */
        seiten?: readonly [number, number];
        outcome?: "win" | "draw" | "loss";
      }
    >
  > | null;
  /**
   * BOXSCORE-AN-PPS (docs/design/boxscore-an-pps.md, Nachtrag zu PR7) — SEIT
   * docs/design/pps-skalierung-umsetzung.md auf V2 umgestellt, seit WEG B (s. Kommentar an
   * `arenaTeamPointsByDisciplineId`) disziplin-bewusst geschachtelt: `disciplineId -> playerId ->
   * PPs`, berechnet ueber eine Impact-Kurve gegen eine feste, je Feldgroesse gezogene Referenz
   * (nicht mehr ein Perzentilrang gegen den Spieltags-Pool — s.
   * lib/resolve/battle-mode-arena-team-points.ts, `computeIndividualBoxscorePpsFromFixtureResults()`
   * und `BASKETBALL_INDIVIDUAL_PPS_MAX`/`BASKETBALL_PPS_ANTEIL_MITTE`). `buildLegacyMatchdayResolvePreview`
   * setzt `pointsAwarded` fuer einen Spieler NUR aus dieser Map, wenn (a) `isBattleModeSave(gameState)`
   * UND (b) die fuer die GERADE GEWERTETE Disziplin geschachtelte Map einen Eintrag fuer genau
   * diesen Spieler enthaelt — jeder andere Spieler (auch derselben Seite/desselben Teams) und
   * jede Disziplin ohne eigenen Eintrag bleiben unveraendert beim bisherigen PPS-Pfad.
   * `undefined`/leer/fehlender Eintrag aendert nichts.
   */
  arenaIndividualBoxscorePpsByDisciplineId?: ReadonlyMap<string, ReadonlyMap<string, number>> | null;
  /**
   * PP-TAGESANKER: dieselbe Form, aber die C2-PP VOR dem Tagesanker (gedeckelt wie kalibriert). NUR die
   * Ergebnisskala E1 liest sie (Niveau, Zeitfahren-Abstand); gebucht und gezeigt werden die PP aus
   * `arenaIndividualBoxscorePpsByDisciplineId`. Fehlt der Eintrag (kein Tagesanker, Ausfall-Rueckfall),
   * liest E1 wie bisher `pointsAwarded`.
   */
  arenaIndividualBoxscorePpsVorAnkerByDisciplineId?: ReadonlyMap<string, ReadonlyMap<string, number>> | null;
  /** Rohwert -> gebuchte PP je Disziplin (lib/resolve/pp-tages-kurve.ts), nur fuer die laufende Arena-Anzeige. */
  arenaPpTagesKurveByDisciplineId?: ReadonlyMap<string, PpTagesKurve> | null;
  /** SUPPORT (Teamhilfe, 13.12., lib/resolve/arena-support.ts): Hilfen je Spieler je Disziplin, reine Statistik, beruehrt keine Wertung. */
  arenaSupportByDisciplineId?: ReadonlyMap<string, ReadonlyMap<string, SupportWerte>> | null;
  /** BEZIEHUNGEN (B2, 15.12., lib/beziehungen/begegnungen.ts): Koerperkontakte je Disziplin aus dem Arena-Lauf (Zeitfahren), reine Nachlese, beruehrt keine Wertung. */
  arenaBegegnungenByDisciplineId?: ReadonlyMap<string, readonly Begegnung[]> | null;
  /** KARTEN (16.12., lib/resolve/schiri-karten.ts): Karten der Schiedsrichter je Disziplin aus dem Arena-Lauf (Zeitfahren, TDM), reine Nachlese, beruehrt keine Wertung. */
  /** VERLETZUNG ALS MOMENT (23.12.): Vorfaelle je Disziplin aus dem Arena-Vorlauf (Nachlese fuers Buchen). */
  arenaVerletzungenByDisciplineId?: ReadonlyMap<string, readonly ArenaVorfall[]> | null;
  arenaKartenByDisciplineId?: ReadonlyMap<string, readonly Karte[]> | null;
  /** EINSATZ-PP (lib/resolve/einsatz-pp.ts): gelungene harte Aktionen je Disziplin und Spieler. */
  arenaEinsatzByDisciplineId?: ReadonlyMap<string, ReadonlyMap<string, number>> | null;
  /**
   * SICHTBARE ARENA-AUSFÄLLE (Plan `docs/design/battle-arena-auto-run-anbindung-plan-16-10.md`
   * Abschnitt 3.2 Punkt 4, PR 1): ein explizit ÜBERGEBENER Ausfallgrund je Disziplin — so kann ein
   * Aufrufer (z.B. der künftige Arena-Vorlauf-Service, PR 3) "Chromium ist abgestürzt" melden,
   * statt dass die Engine das stillschweigend als `"nicht_ausgefuehrt"` liest. Kein heutiger
   * Aufrufer setzt dieses Feld (die Engine-Strukturprüfung greift deshalb ÜBERALL, wo eine
   * arena-aufgelöste Disziplin kein Arena-Ergebnis UND keinen expliziten Grund hat — genau die
   * heutige K1-Lücke). `undefined`/leer/kein Eintrag für die aktuelle Disziplin aendert nichts.
   */
  arenaAusfallByDisciplineId?: ReadonlyMap<string, ArenaAusfall> | null;
  /**
   * MINI-DM-FFA-ROHDATEN (PR 4 eines 6-PR-Opus-Plans, 21.10.) -- `disciplineId -> podId ->
   * Rohdaten`, dieselbe Schachtelungsidee wie `arenaTeamPointsByDisciplineId` oben. Liegt fuer
   * einen Mini-DM-Pod ein Eintrag vor, bucht die Engine ihn ueber `berechneMiniDmFfaPodOverride()`
   * (mini-dm-pod-resolve.ts) statt ueber den bisherigen PPS-Pod-Pfad; fehlende/unvollstaendige
   * Rohdaten fallen defensiv auf den PPS-Pod-Pfad zurueck.
   *
   * KEIN HEUTIGER AUFRUFER SETZT DIESES FELD -- das ist PR 5 ("Vorlauf-Verdrahtung") desselben
   * Plans. `undefined`/leer/kein Eintrag fuer den aktuellen Pod aendert NICHTS am PPS-Pod-Pfad:
   * diese PR fuegt nur toten, aber vollstaendig getesteten Code hinzu.
   */
  miniDmFfaPodRohdatenByDisciplineId?: ReadonlyMap<string, ReadonlyMap<string, MiniDmFfaPodRohdaten>> | null;
  /**
   * BATTLEFIELD-GEFECHT (02.11. abends, docs/design/battlefield-pod-ffa-02-11.md Abschnitt 7) --
   * `podId -> Rohdaten` des gebuchten Gefechts je Ort (`runBattlefieldPodMatchday()`, vom Arena-
   * Vorlauf geliefert). Liegt fuer einen Battlefield-Pod ein Eintrag vor, bucht die Engine ihn ueber
   * `berechneBattlefieldPodOverride()` (mini-dm-pod-resolve.ts) statt ueber den PPS-Pod; fehlende
   * oder kaputte Rohdaten fallen defensiv auf den PPS-Pod zurueck. `undefined`/leer aendert nichts.
   */
  battlefieldPodRohdatenByPodId?: ReadonlyMap<string, BattlefieldPodRohdaten> | null;
  /**
   * BAHN-POD-ROHDATEN (Liga-Verdrahtung 02.11., docs/design/bahn-pod-vier-teams-01-11.md Abschnitt 6)
   * -- `disciplineId -> podId -> Rohdaten` des ECHTEN Vier-Team-Rennens fuer Takeshi's Castle und
   * Staffel (`lib/resolve/bahn-pod-matchday.ts`, gesetzt vom Arena-Vorlauf). Liegt fuer einen Pod ein
   * Eintrag vor, bucht die Engine ihn ueber `berechneBahnPodOverrides()` (bahn-pod-resolve.ts,
   * `quelle: "bahn"`); ein Pod ohne Eintrag faellt auf den PPS-Pod zurueck.
   */
  bahnPodRohdatenByDisciplineId?: ReadonlyMap<string, ReadonlyMap<string, BahnPodRohdaten>> | null;
};
