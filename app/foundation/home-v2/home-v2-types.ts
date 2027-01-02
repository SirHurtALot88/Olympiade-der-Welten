import type { ReactNode } from "react";
import type { StartseiteDaten } from "@/lib/foundation/startseite-modern";
import type { StartseiteNeu } from "@/lib/foundation/startseite-neu";
import type { LeaguePlayerHeatPools } from "@/lib/foundation/player-league-heat";
import type { FieldRaceLedgerEntry } from "@/lib/foundation/build-field-race-ledger";
import type { FoundationPlayerPortraitAxisPps } from "@/components/foundation/player-portrait-card/FoundationPlayerPortraitCard";

export type HomeV2TopPlayerCard = {
  playerId: string;
  name: string;
  portraitUrl: string | null;
  portraitPlaceholderUrl?: string | null;
  portraitInitials: string;
  rosterRank: number;
  playerOvr: number | null;
  playerPps: number | null;
  playerMvs: number | null;
  pow: number | null;
  spe: number | null;
  men: number | null;
  soc: number | null;
  contractLength: number | null;
  /** Letzte Vertragssaison (Anzeige „bis einschl. S4“). */
  vertragBisSaison?: number | null;
  /** Klasse und Volk aus dem Spielerprofil (Startseite zeigt „Hero · Lizard“). */
  className?: string | null;
  race?: string | null;
  marketValue: number | null;
  highlight?: "top" | "prospect" | null;
  ovrRank?: number | null;
  mvsRank?: number | null;
  ppsRank?: number | null;
  caRating: number | null;
  poRangeMin: number | null;
  poRangeMax: number | null;
  /**
   * CA/PO-Sterne für die "Neuer Look" Portraitkarte (`NlAbilityStars`) — 1:1 die Felder der
   * Kaderzeile (`buildRosterCaPoStarFields`), also dieselben Werte wie auf Kaderprofil/Teams.
   * `known` ist der echte Fog-of-War-Status der Zeile, kein hartkodiertes `true`.
   */
  starsKnown: boolean;
  caStars: number | null;
  poStarRange: { min: number; max: number } | null;
  caScore: number | null;
  poScoreRange: { min: number; max: number } | null;
  /**
   * Saison-PPs je Achse samt Ligarang — dieselbe Quelle wie die POW/SPE/MEN/SOC-Spalten
   * der Ranks-Seite (`PlayerRatingContractRow.ppPow/…`), hier wird nichts nachgerechnet.
   */
  axisPps?: FoundationPlayerPortraitAxisPps | null;
};

export const HOME_V2_TOP_PLAYER_COUNT = 6;

export type HomeV2FacilitySnapshot = {
  facilityId: string;
  label: string;
  level: number;
  maxLevel: number;
};

export type HomeV2ScheduleItem = {
  matchdayId: string;
  label: string;
  isCurrent: boolean;
  isPast: boolean;
};

export type HomeV2InboxItem = {
  id: string;
  title: string;
  detail: string;
  severity: "critical" | "warning" | "info";
  /** Zielansicht des Postfach-Eintrags (z. B. `matchdayArena`, `trainingCompact`). */
  targetView?: string | null;
};

export type HomeV2TodayCard = {
  key: string;
  kicker: string;
  title: string;
  detail: string;
  tone: "ready" | "warning" | "info";
};

/**
 * S1: Flow-Warnung als Chip MIT rohem Schlüssel. Der Schlüssel macht zwei Dinge
 * möglich, die mit dem fertig übersetzten Label allein nicht gehen: (a) Chips,
 * deren Inhalt bereits die Handlungszeile trägt (Einsatzliste), werden nicht
 * doppelt gezeigt, (b) Chips sind klickbar und führen zur passenden Ansicht.
 */
export type HomeV2WarningChip = {
  key: string;
  label: string;
};

/**
 * S1 (Mockup homeV2): Kapitän-Hinweis im Board-Ziele-Block — dieselbe Quelle wie
 * die Kapitänwahl im Office (`selectedTeamCaptainCandidates`), keine zweite
 * Leadership-Berechnung. `challenger*` nur gesetzt, wenn ein Kandidat spürbar
 * stärkere Führungswerte hat als der aktuelle Kapitän.
 */
export type HomeV2CaptainSummary = {
  captainName: string | null;
  captainLeadership: number | null;
  challengerName: string | null;
  challengerLeadership: number | null;
};

export type HomeV2BoardObjective = {
  objectiveId: string;
  label: string;
  status: string;
  currentValue: string | number | boolean | null;
  targetValue: string | number | boolean | null;
};

export type HomeV2ClientProps = {
  teamName: string;
  teamCode: string;
  teamLogoUrl: string | null;
  teamLogoInitials: string;
  seasonName: string;
  matchdayLabel: string;
  managerLabel: string;
  controlModeLabel: string;
  rank: number | null;
  points: number | null;
  cash: number | null;
  salaryTotal: number | null;
  guv: number | null;
  rosterCount: number;
  /**
   * Kredit-Kern (`lib/finance/loan-service.ts`): jährliche Kreditrate (Summe
   * `installmentPerSeason` über aktive Kredite) und Restschuld. Eigenes Team
   * only (Fog of War, siehe `lib/finance/kredite-seite-modell.ts`) — `null`/`0` bei
   * fehlenden Krediten, dann bleibt der Chip ausgeblendet.
   */
  loanInstallment: number | null;
  outstandingDebt: number | null;
  /**
   * Wave D · Feld-Rennen (fog-sicher, additiv, optional):
   * - `fieldRaceForm`: letzte bis zu 5 Spieltage des eigenen Teams (D1).
   * - `fieldRacePlayedMatchdays`: bereits gespielte Spieltage (Frühphasen-Zustand).
   * - `fieldRaceTotalTeams`: Feldgröße für die feld-relative Rang-KPI (D2).
   * - `fieldRaceRankMovement`: Δ Gesamtrang vs. letztem Spieltag (D4).
   */
  fieldRaceForm?: FieldRaceLedgerEntry[];
  fieldRacePlayedMatchdays?: number;
  fieldRaceTotalTeams?: number;
  fieldRaceRankMovement?: number | null;
  gmStoryLabel: string | null;
  gmStoryDetail: string | null;
  gmStoryTone: string | null;
  boardPressure: number | null;
  boardRating: number | null;
  nextStepLabel: string;
  nextStepStatus: string;
  nextStepDetail: string;
  nextStepBlocked?: boolean;
  /** Zielansicht des nächsten Spielschritts (GameFlow). */
  nextStepTargetView?: string | null;
  warnings: HomeV2WarningChip[];
  topPlayers: HomeV2TopPlayerCard[];
  /**
   * F4 (eine Quelle pro Größe): Achsen-Zusammenfassung des Teams — Ø Top-6
   * je Achse aus `computeTeamTopSixAxisStats`, dieselbe Zahl wie im
   * Office-Kopf und in der Markt-Impact-Vorschau. Das Radar rechnet NICHT
   * selbst aus den Portrait-Karten.
   */
  teamAxisAverages: { pow: number; spe: number; men: number; soc: number } | null;
  leagueHeatPools: LeaguePlayerHeatPools;
  facilities: HomeV2FacilitySnapshot[];
  scheduleItems: HomeV2ScheduleItem[];
  /**
   * Länge des ECHTEN Spielplans (`gameState.season.matchdayIds.length`).
   * `scheduleItems` ist nur das 4-Elemente-Fenster des Steppers — dessen Länge
   * darf NIE als Saisonlänge gerechnet werden (Durchklick-Test G3: „verbleibend
   * 3 Spieltage" vor Spieltag 1 einer Zehn-Spieltage-Saison).
   */
  seasonMatchdayTotal?: number | null;
  inboxItems: HomeV2InboxItem[];
  /**
   * F4 (eine Quelle pro Größe): Gesamtzahl der offenen Entscheidungen —
   * dieselbe Liste, die die Inbox zählt. `inboxItems` ist nur die gekappte
   * Anzeige (Top 5); ihre Länge darf NIE als Gesamtzahl gerendert werden.
   */
  inboxOpenCount: number;
  inboxCriticalCount?: number;
  todayCards: HomeV2TodayCard[];
  /** Daten der modernen Startseite (`baueStartseiteModern`); `null` ohne aktives Team. */
  startseite?: (StartseiteDaten & { neu?: StartseiteNeu | null }) | null;
  boardObjectives: HomeV2BoardObjective[];
  /** S1: Kapitän-Hinweis im Board-Block (optional — ohne Daten bleibt die Zeile weg). */
  captainSummary?: HomeV2CaptainSummary | null;
  /**
   * Friction fix (Generalprobe #2): true when no team is human-controlled yet
   * (fresh save) — surfaces a dedicated CTA instead of silently hiding the
   * generic `no_active_team` warning chip.
   */
  showTeamPickerCta?: boolean;
  onOpenTeamPicker?: () => void;
  onContinue: () => void;
  onOpenTeams: () => void;
  onOpenLineup: () => void;
  /** S1: Ziel der Handlungszeile, wenn die Einsatzliste steht („Arena öffnen"). */
  onOpenArena?: () => void;
  onOpenMarket: () => void;
  onOpenTraining: () => void;
  onOpenOffice: () => void;
  onOpenFacilities?: () => void;
  /** Finanzseite (Kachel „Finanzen“ auf der Startseite). */
  onOpenFinances?: () => void;
  onOpenSeason: () => void;
  onOpenInbox: () => void;
  onCompleteInboxItem?: (itemId: string) => void;
  onOpenBoardObjectives?: () => void;
  onOpenPlayer: (playerId: string) => void;
  /** Teamprofil (Klick auf einen Teamnamen der Startseite). */
  onOpenTeam?: (teamId: string) => void;
  /** Spiele mit Saisonkalender: die neue Startseite (P8) ersetzt `HomeModern`. */
  startKalender?: ReactNode;
  /** Die Zeile „Was ansteht“ ganz oben. */
  oben?: ReactNode;
};
