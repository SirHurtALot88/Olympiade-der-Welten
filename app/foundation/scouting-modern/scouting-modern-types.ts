import type { PlayerPotentialBand } from "@/lib/data/olyDataTypes";
import type { GescouteterSpieler } from "@/lib/scouting/scout-uebersicht-gescoutet";
import type { ScoutVerdict } from "@/lib/scouting/scout-verdict-service";
import type { ScoutingReportData } from "@/lib/scouting/scouting-report-service";
import type { ScoutingWishlistQueueState } from "@/lib/scouting/scouting-wishlist-slots";

/** Eine Zeile der Wunschliste (Reihenfolge = Prioritaet). */
export type ScoutingQueueRow = {
  playerId: string;
  playerName: string;
  className: string;
  race: string;
  certainty: number;
  effectiveScoutingLevel: number;
  isActiveSlot: boolean;
  isFocusTarget: boolean;
  isFullyScouted: boolean;
  /** Seit 11.11.: aktiv / fertig / wartend. Fehlt = aus isActiveSlot/isFullyScouted abgeleitet. */
  queueState?: ScoutingWishlistQueueState;
  /** Scout-Urteil fuer den Bewertungskreis; fehlt = kein Kreis. */
  verdict?: ScoutVerdict | null;
  /** Team, in dem der Spieler jetzt spielt; `null` = ohne Team. */
  teamName?: string | null;
};

export type ScoutingHubV2WatchTarget = {
  playerId: string;
  playerName: string;
  className: string;
  marketValue: string;
  baseInfoSummary: string;
  pow?: number | null;
  spe?: number | null;
  men?: number | null;
  soc?: number | null;
  caOverall?: number | null;
  caPow?: number | null;
  caSpe?: number | null;
  caMen?: number | null;
  caSoc?: number | null;
  caDisplay?: string | null;
  poDisplay?: string | null;
  poMin?: number | null;
  poMax?: number | null;
  poPow?: number | null;
  poSpe?: number | null;
  poMen?: number | null;
  poSoc?: number | null;
  potentialGap?: number | null;
  potentialScore?: number | null;
  potentialBand?: PlayerPotentialBand | null;
  scoutStatus?: "active" | "bookmarked";
  scoutCertainty?: number | null;
  scoutSourceLabel?: string | null;
  scoutMilestone?: string | null;
};

export type ScoutingHubV2PipelineRecord = {
  playerId: string;
  playerName: string;
  source: string;
  certainty: number;
};

export type ScoutingHubV2PipelineSummary = {
  facilityLevel: number;
  occupiedSlots: number;
  maxSlots: number;
  tickGain: number;
  passiveActive: number;
  passiveSlots: number;
  focusTickGain: number;
  wishlistTickGain: number;
  passiveTickGain: number;
  draftSuspended?: boolean;
  records: ScoutingHubV2PipelineRecord[];
};

export type ScoutingHubV2TabId = "overview" | "reports" | "recommended";

export type ScoutingHubV2ClientProps = {
  teamName: string;
  scoutingFacilityLevel: number;
  scoutingFacilityLabel: string;
  recruitmentBudget: string;
  rosterCount: number;
  rosterMinimum: number | null;
  rosterOptimum: number | null;
  draftContextNote: string;
  disclosureLevel: number;
  visibleAtTier: string[];
  hiddenAtTier: string[];
  baseInfoAlwaysVisible: string[];
  activeScoutTargets: ScoutingHubV2WatchTarget[];
  bookmarkedTargets?: ScoutingHubV2WatchTarget[];
  /** @deprecated use activeScoutTargets */
  watchTargets?: ScoutingHubV2WatchTarget[];
  scoutPipeline?: ScoutingHubV2PipelineSummary | null;
  activeTab?: ScoutingHubV2TabId;
  onActiveTabChange?: (tab: ScoutingHubV2TabId) => void;
  hideSubNav?: boolean;
  /** Scouting-Nebel fuer diesen Spielstand aus (Testschalter): alle Werte exakt, Slots und Tempo ohne Wirkung. */
  scoutingNebelAus?: boolean;
  onOpenMarket: () => void;
  onOpenFacilities?: () => void;
  onOpenPlayer: (playerId: string) => void;
  queueEntries?: ScoutingQueueRow[];
  focusEtaLabel?: string | null;
  wishlistSlotLimit?: number | null;
  onReorderQueue?: (playerId: string, targetIndex: number) => void;
  onRemoveFromQueue?: (playerId: string) => void;
  report?: ScoutingReportData | null;
  /** Sieben-Stufen-Grenzen je Spalte (pow bis soc, `d:<disziplin>`) aus den Kadern der eigenen Liga: `lib/scouting/scout-stufen-grenzen.ts`. */
  stufenGrenzen?: Readonly<Record<string, readonly number[]>>;
  /** Vom Scout gesichtete Spieler außerhalb der Wunschliste (Funde, Kurzberichte, allgemein) mit Quelle und Team (21.12., Chris). */
  gescoutete?: GescouteterSpieler[];
  selectedReportPlayerId?: string | null;
  onSelectReportPlayer?: (playerId: string) => void;
};
