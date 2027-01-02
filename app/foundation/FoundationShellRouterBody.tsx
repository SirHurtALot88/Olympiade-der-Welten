"use client";
/* eslint-disable */
// AUTO-GENERATED render body extracted from the Foundation page component.
// Contains the real Foundation shell UI (previously the monolith return block).
import { istAuslandKlubId } from "@/lib/market/ausland-direktkauf";
import ZuschauVorhang from "@/app/foundation/ZuschauVorhang";
import { AngebotsTischHost } from "@/app/foundation/verhandlung/AngebotsTisch";
import { KlubGespraechHost } from "@/app/foundation/verhandlung/KlubGespraech";
import { LeiheHost } from "@/app/foundation/leihe/LeihFenster";
import { scoutBerichtReiterFuer } from "@/lib/scouting/scout-bericht-reiter";
import { AbschlussBewertungenProvider } from "@/app/foundation/abschluss/AbschlussBewertungen";
import { persoenlichkeitsRegelFuer } from "@/lib/resolve/persoenlichkeits-regel";
import { saisonstandPlayoff } from "@/lib/season/playoff-anzeige";
import { playoffEinsatzlisteSpieltag } from "@/lib/season/playoff-lage";
import { getManualControlTeamIds } from "@/lib/foundation/team-control-settings";
import { pronomen } from "@/lib/text/pronomen";
import { fordereOfficeReiterAn } from "@/lib/foundation/office-reiter-anfrage";
import { freigabeRueckfrage } from "@/lib/contracts/freigabe-text";
import { geldKreislaufFuer } from "@/lib/resolve/geld-kreislauf";
import { isScoutingNebelAus } from "@/lib/market/transfermarkt-nebel-einstellung";
import { scoutKraftAktivFuer } from "@/lib/resolve/scout-kraft";
import { scoutAuftraegeAktivFuer } from "@/lib/scouting/scout-auftraege";
import { scoutStufenGrenzen } from "@/lib/scouting/scout-stufen-grenzen";
import { baueGescoutetUebersicht } from "@/lib/scouting/scout-uebersicht-gescoutet";
import { useTrainingLook } from "@/lib/training/training-look";
import dynamic from "next/dynamic";
import { getSeasonEndPayoutStatus } from "@/lib/season/season-end-sponsor-payout-status";
import { isSeasonEndPhase } from "@/lib/season/season-transition-chain";
import { karriereendenZeigen } from "@/lib/alter/karriere-ende";
import { FoundationShellRouterCockpit, FoundationShellRouterHistoryV2, FoundationShellRouterMarketSell, FoundationShellRouterMarketV2, FoundationShellRouterPrize, FoundationShellRouterSeasonPreview, FoundationShellRouterTeams, FoundationShellRouterTraining } from "@/app/foundation/FoundationShellRouter";
import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { formatNlMoney, formatNlCoins } from "@/components/foundation/new-look/nl-format";
import { KiMittelrundeHinweis } from "@/components/foundation/KiMittelrundeHinweis";
import { VeloPendingRanking } from "@/components/foundation/velo-ui";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { useLigaDraftTor } from "@/app/foundation/draft-modern/draft-tor";
import { merkeBrettAufMerkliste } from "@/app/foundation/draft-modern/brett-merkliste";
import { lesBudgetVereinbarung, teamsOhneVereinbarung } from "@/lib/finance/vorstand-budget-gespraech";
import TutorialHost from "@/app/foundation/tutorial/TutorialHost";
import { toepfeAbSaison1 } from "@/lib/resolve/wirtschafts-regeln";
import { DraftHinweis } from "@/app/foundation/draft-modern/DraftHinweis";
import { SaisonstartFortschritt } from "@/app/foundation/saisonstart/SaisonstartFortschritt";
import StartZielLeiste from "@/app/foundation/start-ziele/StartZielLeiste";
import { useLigaGeldGesehen } from "@/app/foundation/liga-geld/liga-geld-gesehen";
import { startSchritteStand } from "@/lib/board/start-schritte";
import SaisonstartSammel from "@/app/foundation/saisonstart/SaisonstartSammel";
import TrainingSaisonstartLeiste from "@/app/foundation/saisonstart/TrainingSaisonstartLeiste";
import { aktiveWochenSeite } from "@/app/foundation/saison-woche/wochen-seiten";
import { abonniereWochenKopf, getWochenKopf } from "@/lib/foundation/saison-woche/wochen-kopf-store";
import { wochenKopfDaten, WOCHEN_PHASE_NAME } from "@/lib/foundation/saison-woche/wochen-modell";
import { kalenderFuer } from "@/lib/season/saison-kalender";
import { offenerSaisonstartSchritt, type SaisonstartSchritt, type SaisonstartWahl } from "@/lib/foundation/saisonstart-wahlen";
import { fordereSeitenReiterAn, hoereAufSeitenReiter } from "@/lib/foundation/seiten-reiter-anfrage";
import { HISTORIE_REITER, TAKTIK_REITER, scoutingReiterFuer } from "@/lib/foundation/suche-ziele";
import { sponsorWahlVorSpieltagEinsOffen } from "@/lib/foundation/game-flow-controller";
import { sponsorNachDraftFuer } from "@/lib/resolve/sponsor-nach-draft";
import { SCHRITT_NAME, anderesOffenesTeam, eigeneOffenText, startOffen, wartetAufText, type StartSchrittOffen } from "@/app/foundation/draft-modern/start-offen";
import SaisonInfoModern from "@/app/foundation/season-briefing/SaisonInfoModern";
import { waehleTaktQuelle } from "@/lib/foundation/takt-auswahl";
import type { DraftTaktZustand } from "@/app/foundation/draft-modern/LigaDraftSeite";
const BudgetGespraech = dynamic(() => import("@/app/foundation/office/BudgetGespraech"), { ssr: false });
const LigaDraftSeite = dynamic(() => import("@/app/foundation/draft-modern/LigaDraftSeite"), { ssr: false });
const LigaGeldAnsicht = dynamic(() => import("@/app/foundation/liga-geld/LigaGeldAnsicht"), { ssr: false });
import { baueVertragsAktionen } from "@/app/foundation/spielerprofil/vertrags-aktionen";
import { TransferlisteDialog } from "@/app/foundation/transferliste/TransferlisteDialog";
import type { ForderungsAnzeige } from "@/lib/morale/forderungs-anzeige";
import { abonniereArenaTakt, getArenaTakt } from "@/lib/foundation/arena-takt-store";
import { abonniereBestenKopf, getBestenKopf } from "@/lib/foundation/nach-dem-spieltag/besten-kopf-store";
import { useStartKalender } from "@/app/foundation/start-kalender/use-start-kalender";
import WasAnsteht from "@/app/foundation/start-kalender/WasAnsteht";
import { baueWasAnsteht } from "@/lib/foundation/was-ansteht";
import { AssistentinEinblendung } from "@/app/foundation/assistentin/AssistentinEinblendung";
import { OHNE_ASSISTENTIN } from "@/lib/assistent/einblendung";
import { ansageOffen } from "@/lib/ansage/ansage";
import { useAnsageSchluss } from "@/app/foundation/start-kalender/use-ansage-schluss";
import { setzePostfachFokus } from "@/lib/foundation/postfach-fokus-store";
import { abonniereEinsatzlisteAbgabe, getEinsatzlisteAbgabe } from "@/lib/foundation/einsatzliste-abgabe-store";
import {
  buildTeamShellThemeVars,
  buildTeamVoidVars,
  TEAM_VOID_VAR_PRIMARY,
  TEAM_VOID_VAR_SECONDARY,
} from "@/lib/foundation/team-shell-theme";
import { getTeamAnnualLoanInstallment, getTeamOutstandingDebt } from "@/lib/finance/loan-service";
import { groupGameEncyclopediaEntriesByCategory } from "@/lib/ui/game-encyclopedia";
import { getFoundationBreadcrumb } from "@/lib/foundation/foundation-breadcrumb";
import { baueMenueKurzinfo } from "@/lib/foundation/menue-kurzinfo";
import { RanksRankCell } from "@/components/foundation/RanksRankCell";
import { RivalTag } from "@/components/foundation/RivalTag";
import { getActiveTeamRivalTeamIds } from "@/lib/rivalries/team-rivalries";
import ArenaSeiteLaedt from "@/app/foundation/discipline-stage/ArenaSeiteLaedt";
import FoundationPanelSkeleton from "@/components/foundation/FoundationPanelSkeleton";
import { FoundationRoomFlowBar } from "@/components/foundation/FoundationRoomFlowBar";
import type { FoundationShellRouterBodyProps } from "@/app/foundation/foundation-shell-router-body-props";
import { findOwnRoomParticipant } from "@/lib/room/online-room-model";
import RaumSpieltagVorbei from "@/app/foundation/discipline-stage/RaumSpieltagVorbei";
import { zeigtDieBesten } from "@/lib/foundation/nach-dem-spieltag/besten-modell";
import { canFoundationNavigateBack, foundationNavigateBack } from "@/lib/foundation/foundation-navigation-history";
import { SPIELER_PROFIL_EREIGNIS, TEAM_SEITE_EREIGNIS } from "@/lib/foundation/profil-ruf";
import { merkeSprung, SPRUNG_EREIGNIS, type SprungZiel } from "@/lib/foundation/sprung";
import {
  FACILITY_CATALOG,
  FoundationShell,
  FoundationSubNav,
  GAME_ENCYCLOPEDIA_ENTRIES,
  GameTerm,
  sichtbareProfilReiter,
  SPECIALIST_WING_VARIANTS,
  SortableHeader,
  TooltipHeading,
  buildResolvedTeamIdentities,
  buildScenarioWarning,
  buildTeamControlSettingsMap,
  buildTeamIdentityDraftMap,
  buildTeamStrategyProfileMap,
  clampBiasValue,
  clampIdentityValue,
  deriveChrisFrankyTeamIdsFromSettings,
  formatCockpitReason,
  formatCsvList,
  formatDisciplineCategoryLabel,
  formatFoundationSaveModeLabel,
  formatHomeWarningLabel,
  formatIdentityWeight,
  formatLocalePoints,
  formatMoney,
  formatScenarioTypeLabel,
  formatShortSaveId,
  formatTeamControlModeLabel,
  formatTransfermarktCurrency,
  foundationSecondaryViews,
  getFoundationViewScrollTarget,
  getGameFlowStatusLabel,
  getOwnerTeamHighlightClass,
  getPlayerDisplayMarketValue,
  getPlayerDisplayMarketValueDelta,
  getRankHeatClass,
  getRanksMetricToneClass,
  getRosterEntryDisplayMarketValue,
  getRosterEntryDisplaySalary,
  getRosterEntrySalaryDelta,
  getTeamLogoModel,
  getTransfermarktScoutingDisclosure,
  getViewSourceBadgeLabel,
  HOME_HIDDEN_WARNING_KEYS,
  getScoutingWishlistSlotLimit,
  isTeamSetupDraftWishlistPhase,
  joinClassNames,
  normalizeFoundationSaveMode,
  normalizeTeamStrategyLevel,
  parseCsvList,
  prefetchFoundationPanel,
  resolveFoundationSaveMode,
  resolveScenarioMetaLabel,
  scrollToFoundationTarget,
  setFoundationView,
  syncFoundationViewInUrl,
  teamIdentityFieldLabels,
  teamStrategyBiasFieldLabels,
  teamStrategyIdentityListFieldLabels,
  teamStrategyLevelFieldLabels,
  teamStrategyListFieldLabels,
  teamStrategySportsBiasAxisMap,
  teamStrategySportsBiasFieldLabels,
  withSynchronizedStrategyAliases,
} from "@/app/foundation/foundation-page-client-exports";
import type {
  FacilityId,
  FoundationView,
  FoundationViewId,
  GameFlowView,
  PlayerProfileTabId,
  PlayerTableScope,
  SpecialistWingVariant,
} from "@/app/foundation/foundation-page-client-exports";
import type {
  AdminSeasonSimulationRunSummary,
  FoundationCommandItem,
  FoundationFlowCoachAction,
  FoundationFlowLoopStage,
  PreSeasonWorkflowStepSummaryResponse,
} from "@/lib/foundation/tabs/foundation-page-types";
import type { FoundationWarningInboxItem } from "@/lib/foundation/tabs/use-foundation-cross-tab-game-flow";
import type { useFoundationCrossTabSeasonBriefing } from "@/lib/foundation/tabs/use-foundation-cross-tab-season-briefing";
import type {
  FoundationDisciplineLeaderEntry,
  FoundationDisciplineRankRow,
} from "@/lib/foundation/tabs/use-foundation-cross-tab-discipline-ranks";
import type { SeasonOverviewOption } from "@/lib/foundation/tabs/use-season-v2-panel-derivations";
import type { buildContextStatusChips } from "@/lib/foundation/tabs/foundation-format-render-helpers";
import type { FoundationTableColumn } from "@/lib/foundation/foundation-table-ui-types";
import type { Discipline, GameInboxItem, GameState, Player, PlayerScoutIntelRecord, Team } from "@/lib/data/olyDataTypes";
import { gelesenIdsFuer, inboxBesitzerFuerTeam, setzeInboxGelesen } from "@/lib/foundation/inbox-gelesen";
import { zaehleUngelesenFuerTeams } from "@/lib/foundation/inbox-postfach";
import { Rueckfrage } from "@/app/foundation/shared/Rueckfrage";
import { abrechnungNichtGebuchtText } from "@/app/foundation/season-v2/FoundationSeasonFinalePanel";
import { canAdvanceMatchdayFromStep } from "@/lib/foundation/resolve-game-flow-action-step";
import { getSeasonDisciplineSchedule } from "@/lib/season/season-discipline-schedule";
import { disziplinReihenfolgeAusSpielplan } from "@/lib/season/saisonstand-modern-logik";
import { eigenesKopfzeilenTeamId, kopfzeilenKasse } from "@/lib/foundation/shell-kasse";
import FoundationKopfKennzahlen from "@/app/foundation/shell/FoundationKopfKennzahlen";
import FoundationKopfLage from "@/app/foundation/shell/FoundationKopfLage";
import { merkeRanksEinsprung } from "@/lib/foundation/ranks-einsprung";
import { merkeTeamLigaEinsprung } from "@/lib/foundation/team-liga-einsprung";
import { vkWegAktivFuer } from "@/lib/resolve/vk-weg";
import { laufzeitAuswahlText, laufzeitKlammerText } from "@/lib/contracts/vertragsende";

// Perf/DX (#57): these view panels used to come in eagerly through the
// `foundation-page-client-exports` barrel (or, for the last five, a direct
// top-level import), which forced Next/webpack to compile every large view's
// full dependency graph just to render the /foundation shell once — this is
// the main cause of the ~15s+ cold compile. Every one of these components is
// only ever mounted behind a single `activeView === "…"` (or equivalent)
// gate below, so lazy-loading them via next/dynamic lets each view's chunk
// compile on demand instead of all up front. ssr:false is used throughout:
// this shell only ever renders client-side (see the "use client" pragma
// above and the `gameState.season.id === "loading"` bootstrap gate), so
// there is no server-rendered markup for these panels to
// match — ssr:false simply skips a wasted server render of code that would
// never produce visible output pre-hydration anyway. `prefetchFoundationPanel`
// (lib/foundation/foundation-panel-prefetch.ts) already calls `import(...)`
// against these same real module paths ahead of navigation, independent of
// this wrapping, so hover/focus prefetch keeps warming these exact chunks.
const FoundationHomeV2Panel = dynamic(() => import("@/app/foundation/home-v2/FoundationHomeV2Panel"), {
  ssr: false,
  loading: () => <FoundationPanelSkeleton variant="homeV2" label="Home wird geladen…" />,
});
const SpielerprofilSeite = dynamic(() => import("@/app/foundation/spielerprofil/SpielerprofilSeite"), {
  ssr: false,
  loading: () => <FoundationPanelSkeleton label="Spielerprofil wird geladen…" />,
});
const SpielerKurzprofilHost = dynamic(() => import("@/app/foundation/spielerprofil/SpielerKurzprofilHost"), {
  ssr: false,
  loading: () => null,
});
const VerkaufsEinschaetzung = dynamic(() => import("@/app/foundation/transfermarkt-modern/VerkaufsEinschaetzung"), {
  ssr: false,
  loading: () => null,
});
const AuslandTeamProfil = dynamic(() => import("@/app/foundation/team-profile/AuslandTeamProfil"), { ssr: false });
const TeamProfileClient = dynamic(() => import("@/app/foundation/team-profile/TeamProfileClient"), {
  ssr: false,
  loading: () => <FoundationPanelSkeleton label="Teamprofil wird geladen…" />,
});
const FacilitiesV2Client = dynamic(() => import("@/app/foundation/facilities-v2/FacilitiesV2Client"), {
  ssr: false,
  loading: () => <FoundationPanelSkeleton label="Gebäude werden geladen…" />,
});
const ScoutAuftraegeSeite = dynamic(() => import("@/app/foundation/scouting-auftraege/ScoutAuftraegeSeite"), {
  ssr: false,
  loading: () => <FoundationPanelSkeleton />,
});
const ScoutPlanSeite = dynamic(() => import("@/app/foundation/scouting-plan/ScoutPlanSeite"), {
  ssr: false,
  loading: () => <FoundationPanelSkeleton label="Scout-Plan wird geladen…" />,
});
const ScoutingModern = dynamic(() => import("@/app/foundation/scouting-modern/ScoutingModern"), {
  ssr: false,
  loading: () => <FoundationPanelSkeleton label="Scouting wird geladen…" />,
});
const PostfachModern = dynamic(() => import("@/app/foundation/inbox-v2/PostfachModern"), {
  ssr: false,
  loading: () => <FoundationPanelSkeleton label="Inbox wird geladen…" />,
});
const PlayerGeneratorPanel = dynamic(() => import("@/app/foundation/PlayerGeneratorPanelNewLook"), {
  ssr: false,
  loading: () => <FoundationPanelSkeleton label="Player Generator wird geladen…" />,
});
const PlayoffSpieltag = dynamic(() => import("@/app/foundation/season-v2/PlayoffSpieltag"), { ssr: false });
const FoundationLineupPanel = dynamic(() => import("@/app/foundation/legacy-lineup-lab/FoundationLineupPanel"), {
  ssr: false,
  loading: () => <FoundationPanelSkeleton variant="lineup" label="Taktik wird geladen…" />,
});
const FoundationSeasonFinalePanel = dynamic(
  () => import("@/app/foundation/season-v2/FoundationSeasonFinalePanel"),
  { ssr: false },
);
/** Karriereenden (21.12.): der Schritt nach der Spielerentwicklung, erst beim Oeffnen geladen. */
const KarriereendenUebersicht = dynamic(() => import("@/app/foundation/karriereenden/KarriereendenUebersicht"), { ssr: false });
/** Das eine Verhandlungsfenster fuer Verlaengerungen (Chris 28.11.), erst beim Oeffnen geladen. */
const VerlaengerungsTischHost = dynamic(() => import("@/app/foundation/transfermarkt-modern/VerlaengerungsTischHost"), { ssr: false });
const VertragsentscheidungNachholen = dynamic(
  () => import("@/app/foundation/season-v2/VertragsentscheidungNachholen"),
  { ssr: false },
);
const FoundationSeasonV2Panel = dynamic(() => import("@/app/foundation/season-v2/FoundationSeasonV2Panel"), {
  ssr: false,
  loading: () => <FoundationPanelSkeleton variant="seasonV2" label="Saisonstand wird geladen…" />,
});
const SpielerModern = dynamic(
  () => import("@/app/foundation/spieler-modern/SpielerModern"),
  {
    ssr: false,
    loading: () => <FoundationPanelSkeleton label="Spielerliste wird geladen…" />,
  },
);
const EinstellungenModern = dynamic(() => import("@/app/foundation/einstellungen-modern/EinstellungenModern"), {
  ssr: false,
  loading: () => <FoundationPanelSkeleton label="Team-Einstellungen werden geladen…" />,
});
const FoundationRanksHost = dynamic(() => import("@/app/foundation/ranks-v2/FoundationRanksHost"), {
  ssr: false,
  loading: () => <FoundationPanelSkeleton label="Rangliste wird geladen…" />,
});
const FoundationLeagueLeadersHost = dynamic(() => import("@/app/foundation/league-leaders-v2/FoundationLeagueLeadersHost"), {
  ssr: false,
  loading: () => <FoundationPanelSkeleton label="Liga-Leader werden geladen…" />,
});
const FoundationRecordsLegendsHost = dynamic(() => import("@/app/foundation/league-leaders-v2/FoundationRecordsLegendsHost"), {
  ssr: false,
  loading: () => <FoundationPanelSkeleton label="Rekorde werden geladen…" />,
});
const FoundationAllTimeTableHost = dynamic(() => import("@/app/foundation/all-time-table-v2/FoundationAllTimeTableHost"), {
  ssr: false,
  loading: () => <FoundationPanelSkeleton label="Ewige Tabelle wird geladen…" />,
});
const FoundationSeasonArchiveHost = dynamic(() => import("@/app/foundation/historie/FoundationSeasonArchiveHost"), {
  ssr: false,
  loading: () => <FoundationPanelSkeleton label="Saison-Archiv wird geladen…" />,
});
const SaisonendeFeier = dynamic(() => import("@/app/foundation/saisonende-feier/SaisonendeFeier"), {
  ssr: false,
  loading: () => <FoundationPanelSkeleton label="Saisonende-Feier wird geladen…" />,
});
const FoundationMerklisteHost = dynamic(() => import("@/app/foundation/merkliste-v2/FoundationMerklisteHost"), {
  ssr: false,
  loading: () => <FoundationPanelSkeleton label="Merkliste wird geladen…" />,
});
const FormBilanzModern = dynamic(() => import("@/app/foundation/form-bilanz/FormBilanzModern"), {
  ssr: false,
  loading: () => <FoundationPanelSkeleton label="Form-Bilanz wird geladen…" />,
});
const SpielplanModern = dynamic(() => import("@/app/foundation/spielplan-modern/SpielplanModern"), {
  ssr: false,
  loading: () => <FoundationPanelSkeleton label="Spielplan wird geladen…" />,
});
const ArenaboteSeite = dynamic(() => import("@/app/foundation/zeitung/ArenaboteSeite"), {
  ssr: false,
  loading: () => <FoundationPanelSkeleton label="Der Arenabote wird geladen…" />,
});
const FoundationDisciplineStageHost = dynamic(() => import("@/app/foundation/discipline-stage/FoundationDisciplineStageHost"), {
  ssr: false,
  loading: () => <ArenaSeiteLaedt />,
});
const FoundationFinancesHost = dynamic(() => import("@/app/foundation/finances/FoundationFinancesHost"), {
  ssr: false,
  loading: () => <FoundationPanelSkeleton label="Finanzen werden geladen…" />,
});
const FoundationMarketingHost = dynamic(() => import("@/app/foundation/marketing/FoundationMarketingHost"), {
  ssr: false,
  loading: () => <FoundationPanelSkeleton label="Marketing wird geladen…" />,
});
const FoundationAusruestungHost = dynamic(() => import("@/app/foundation/ausruestung/FoundationAusruestungHost"), {
  ssr: false,
  loading: () => <FoundationPanelSkeleton label="Ausrüstung wird geladen…" />,
});
const FoundationBattleArenaHost = dynamic(() => import("@/app/foundation/battle-arena/FoundationBattleArenaHost"), {
  ssr: false,
  loading: () => <FoundationPanelSkeleton label="Entwurf wird geladen…" />,
});

const NachDemSpieltagHost = dynamic(() => import("@/app/foundation/nach-dem-spieltag/NachDemSpieltag"), {
  ssr: false,
  loading: () => <FoundationPanelSkeleton label="Nach dem Spieltag wird geladen…" />,
});

const FoundationChangelogHost = dynamic(() => import("@/app/foundation/changelog/FoundationChangelogHost"), {
  ssr: false,
  loading: () => <FoundationPanelSkeleton label="Changelog wird geladen…" />,
});

const KlubAkteSeite = dynamic(() => import("@/app/foundation/klub-akte/KlubAkteSeite"), {
  ssr: false,
  loading: () => <FoundationPanelSkeleton label="Klub-Akte wird geladen…" />,
});

const WeltkarteSeite = dynamic(() => import("@/app/foundation/weltkarte/WeltkarteSeite"), {
  ssr: false,
  loading: () => <FoundationPanelSkeleton label="Weltkarte wird geladen…" />,
});

/**
 * Was gerade laeuft, in Worten — fuer Ablaeufe, die spuerbar Zeit brauchen.
 *
 * Bewusst nur die langen: Ein Hinweis fuer jede Kleinigkeit waere Rauschen. Aufgenommen
 * ist, was den Spieler sonst vor einer stillen Oberflaeche sitzen laesst. Der Saisonende-
 * Schritt rechnet die Entwicklung von rund 3000 Spielern durch — gemessen etwa 13 der
 * insgesamt 17 Sekunden. Das ist echte Arbeit und soll auch so benannt werden, statt
 * wegoptimiert oder verschwiegen zu werden.
 *
 * Schluessel sind die `cockpitBusyKey`-Werte aus `cockpit-handlers.ts`.
 */
const FOUNDATION_BUSY_NOTICES: Record<string, { title: string; detail: string } | undefined> = {
  "season-transition-open-transfer-window": {
    title: "Saisonende wird gerechnet",
    detail: "Spielerentwicklung für alle Teams, danach öffnet das Transferfenster. Das dauert einen Moment.",
  },
  "season-transition-advance": {
    title: "Nächster Saisonende-Schritt",
    detail: "Der Assistent rechnet den Schritt durch.",
  },
  "season-transition-start": {
    title: "Season-Wechsel wird gestartet",
    detail: "Saisonabschluss wird vorbereitet.",
  },
  "whole-season-dryrun": {
    title: "Saison wird durchsimuliert",
    detail: "Alle Spieltage werden probeweise gerechnet.",
  },
  "matchday-auto-run-execute": {
    title: "Spieltag wird gewertet",
    detail: "Ergebnisse werden geschrieben und der Saisonstand aktualisiert.",
  },
};

const FoundationDebugGameStatePanel = dynamic(
  () => import("@/app/foundation/debug/FoundationDebugGameStatePanel"),
  {
    ssr: false,
    loading: () => <FoundationPanelSkeleton label="Debug-Ansicht wird geladen…" />,
  },
);

// Derived render-only types for callback params below. These mirror the real
// producer shapes (leaf hooks under lib/foundation/tabs/*) even though the
// props destructured into this component are typed as `Record<string, any>`
// by design (see foundation-shell-router-body-props.ts, Phase 5.8 boundary).
type SeasonBriefingScope = ReturnType<typeof useFoundationCrossTabSeasonBriefing>;
type SeasonBriefingData = SeasonBriefingScope["seasonBriefingData"];
type ContextStatusChip = ReturnType<typeof buildContextStatusChips>[number];

// W1 · Ranks-Matrix: Tooltips der Aggregat-Spalten. Die Disziplin-Spalten
// bekommen ihren vollen Namen direkt aus `discipline.name`; nur die fünf
// Aggregat-Kürzel brauchen eine feste Erklärung (vorher sagte der Hover nur
// "Nach GEW sortieren", SCH bekam sogar den falschen Achsen-Tooltip).
const RANKS_AGGREGATE_COLUMN_TOOLTIPS: Record<string, string> = {
  rosterSize: "# — Spieler im Kader dieses Teams. Kein Rang, sondern die Kadergröße: ein guter Rang bei kleinem Kader heißt etwas anderes als bei vollem.",
  totalRank: "TOT — Gesamtrang: Teamstärke über alle Disziplinen summiert und ligaweit gerankt. Rang 1 = stärkstes Team.",
  powRank: "POW — Teamrank der Power-Achse (Summe der Power-Disziplinen).",
  speRank: "SPE — Teamrank der Speed-Achse (Summe der Speed-Disziplinen).",
  menRank: "MEN — Teamrank der Mental-Achse (Summe der Mental-Disziplinen).",
  socRank: "SOC — Teamrank der Social-Achse (Summe der Social-Disziplinen).",
};

export function FoundationShellRouterBody(props: FoundationShellRouterBodyProps) {
  const [profilStartDisziplin, setProfilStartDisziplin] = useState<string | null>(null);
  // Transferliste (22.12.): EIN Fenster fuer Profil, Kurzprofil, Teamansicht und Verkaufs-Ansicht.
  const [transferlisteSpielerId, setTransferlisteSpielerId] = useState<string | null>(null);
  const {
  activeContextMeta,
  activeContextStatusChips,
  activeFlowCoach,
  activeFlowLoopIndex,
  activeManagerTeamId,
  activeOwner,
  activeSaveId,
  activeSaveName,
  activeTeamCriticalInboxItems,
  activeTeamDecisionInboxItems,
  activeTeamOpenInboxItems,
  activeView,
  activeViewSourceBadge,
  adminSimulationBusy,
  adminSimulationError,
  adminSimulationFullChurn,
  adminSimulationInjuries,
  adminSimulationMode,
  adminSimulationRun,
  adminSimulationSeasonCount,
  bootstrapError,
  bulkAiPicksRefillBusy,
  bulkAiPicksRefillMessage,
  bulkAiPicksProgress,
  runBulkAiTeamsRefill,
  underFilledAiTeamIds,
  canonicalSeasonLabel,
  closeCommandPalette,
  closeFacilityPanel,
  closeFoundationDrilldownPanel,
  closeMarketSellModal,
  closeSeasonBriefing,
  closeTeamProfile,
  cockpitBusyKey,
  commandSearch,
  commandSearchInputRef,
  commitPlayerGeneratorDraft,
  completeSeasonBriefingAndContinue,
  confirmFacilityMaintenance,
  confirmFacilityUpgrade,
  confirmTransfermarktSell,
  vormerkenTransfer,
  contractRenewalBusy,
  contractRenewalError,
  contractRenewalNegotiation,
  currentMatchdayDisplayLabel,
  disciplineRanksColumns,
  effectiveActiveOwnerId,
  facilityMaintenanceBusy,
  facilityMaintenanceError,
  facilityMaintenancePreview,
  facilityMaintenanceSuccess,
  facilityUpgradeBusy,
  facilityUpgradeError,
  facilityUpgradePreview,
  facilityUpgradeSuccess,
  foundationActionFeedback,
  foundationActivities,
  foundationFacilityTarget,
  foundationFlowLoopStages,
  foundationManageableTeamIds,
  foundationNavAttention,
  foundationPanel,
  foundationCockpitHostProps,
  foundationPrizeFinanceShellHostProps,
  foundationRanksHostProps,
  foundationLeagueLeadersHostProps,
  foundationAllTimeTableHostProps,
  foundationSeasonArchiveHostProps,
  foundationMerklisteHostProps,
  spielplanModernProps,
  arenaboteProps,
  foundationMarketV2ShellHostProps,
  foundationNachDemSpieltagProps,
  foundationHistoryV2HostProps,
  foundationSeasonPreviewHostProps,
  foundationTeamsViewHostProps,
  foundationSpielerModernProps,
  saisonendeFeierProps,
  withRoomBody,
  foundationTrainingCompactHostProps,
  foundationWarningInboxItems,
  gameFlowActionStep,
  taktPlan,
  matchdayAdvanceStep,
  gameState,
  getTableColumnWidth,
  getTableHeaderDragProps,
  getViewClass,
  globalNextLabel,
  globalNextStatusClass,
  globalNextDisabled,
  globalNextTitle,
  handleFormCardPlanSaved,
  handleHumanLineupSaved,
  arenaFolgtNachAbgabe,
  handleManagerTeamSelect,
  homeActiveTeamLogo,
  homeNextMatchdayStatus,
  homeOpenTaskCount,
  homeTodayCards,
  homeV2BoardObjectives,
  homeV2Facilities,
  homeV2InboxItems,
  homeV2ScheduleItems,
  homeV2Tab,
  homeV2TopPlayers,
  homeWarnings,
  hqContractExpiringCount,
  hqTrainingFocusCount,
  hqTransferSellMarkers,
  hqTransferWishlistEntries,
  inboxCategoryFilter,
  inboxIncludeDismissed,
  inboxIncludeDone,
  inboxV2SelectedItemId,
  isMarketSellPanelOpen,
  isPending,
  isSaveBusy,
  isSelectedTeamManagementLocked,
  isTableColumnVisible,
  isTeamSwitchPending,
  isTransferMarketViewActive,
  isViewingArchivedSeason,
  leaguePlayerHeatPools,
  leagueSetupStatus,
  arenaMatchdayResolveStatus,
  leagueSetupRetryBusy,
  leagueSetupRetryError,
  retryLeagueSetup,
  retryMarketSellPreview,
  lineupDraftBoardView,
  lineupFocusRequestKey,
  playoffAnsichtOffen,
  setPlayoffAnsichtOffen,
  managerTeamOptions,
  manualTeams,
  marketSellBusy,
  marketSellError,
  marketSellPreview,
  marketSellRiskAcknowledged,
  marketSellSubject,
  marketSellSuccess,
  navigateHomeTab,
  navigatePrizeFinanceTab,
  navigateToGameFlowStep,
  navigateToInboxItem,
  markiereInboxGelesen,
  speichereKartenMerker,
  speichereAnsage,
  weiterImKalender,
  gameInboxItems,
  navigateToPrizeFinanceViewFromRouting,
  navigateToTeamPicker,
  openFoundationViewCommand,
  openPlayerDrawerById,
  openPrizeFinanceView,
  openTeamDrawerById,
  openTeamProfileById,
  openTrainingPlayerTarget,
  onOpenLeagueLeaders,
  orderedDisciplines,
  originateLoanForActiveTeam,
  vorstandBudgetAktion,
  ausruestungAktion,
  arenaAktion,
  marketingAktion,
  saisonstartUebernehmen,
  openMarketOfferPanel,
  kannVerwaltenAktivesTeam,
  repayLoanEarlyForActiveTeam,
  antworteKiKreditAnfrage,
  antworteEreignisBrief,
  antworteAuslandsAngebot,
  antworteAngebot,
  bieteFuerSpieler,
  schreibeTransferliste,
  ladeListenVorschau,
  spielerGespraechAktion,
  vorvertragAktion,
  freigabeAktion,
  wunschFuerSpieler,
  persistenceError,
  playerBracketCounts,
  playerClassFilter,
  playerClassOptions,
  playerGeneratorTeamContexts,
  playerProfileData,
  playerProfileHydrationSequenceRef,
  playerProfileLoading,
  playerProfileTab,
  playerProfileTrainingReadOnly,
  playerProfileTrainingRow,
  kopfRatingsById,
  playerRatingsById,
  playerScope,
  playerSeasonPerformanceMap,
  playerTeamFilter,
  postAdminSeasonSimulation,
  preSeasonWorkflowBusy,
  preSeasonWorkflowError,
  preSeasonWorkflowFeed,
  rankLeaderCards,
  rankLeagueFilter,
  setRankLeagueFilter,
  isLeagueSplitActiveForRanks,
  ranksArchiveMissing,
  isViewingArchivedRanksSeason,
  readMeta,
  readOnlyBannerMessage,
  readSourceLabel,
  reloadSeasonStandingsOverview,
  removeTransferWishlistEntry,
  resetTableColumnWidth,
  resetTableLayout,
  resolvedTeamControlSettings,
  roomActivityNotice,
  setRoomActivityNotice,
  roomContext,
  roomLiveState,
  rosterPlayers,
  runFacilityMaintenancePreview,
  runFacilityUpgradePreview,
  commitArenaDiscipline,
  prepareArenaDiscipline,
  finishMatchdayAndAdvance,
  runCockpitCashApply,
  runContractRenewalAction,
  runPreSeasonWorkflowPreview,
  runPreSeasonNextSeasonSetup,
  reloadAfterMarketRosterApply,
  runAiPreseasonBackground,
  aiPreseasonBusy,
  runSeasonTransition,
  runFoundationCommand,
  savePlayerGeneratorDrafts,
  saveSyncError,
  scoutingCenterTab,
  scoutingHubV2TargetSections,
  scoutingHubV2Visibility,
  scoutingQueueEntries,
  scoutingFocusSummary,
  scoutingReport,
  scoutingReportSelectedPlayerId,
  setScoutingReportSelectedPlayerId,
  reorderTransferWishlist,
  screenPrimaryAction,
  seasonBriefingData,
  seasonBriefingOpen,
  seasonBriefingScheduleReady,
  seasonBriefingTeamAxes,
  seasonBriefingTeamCash,
  seasonOverviewOptions,
  seasonOverviewSeasonId,
  seasonOverviewSourceLabel,
  seasonStandingsLoading,
  seasonV2ArchiveRows,
  seasonV2DisciplineLeaders,
  seasonV2GmRows,
  seasonV2LeaderTeam,
  seasonV2MomentumTeam,
  seasonV2PlayerRows,
  seasonV2PressureTeam,
  seasonV2SelectedTeamSummary,
  seasonV2Spieltage,
  seasonV2StandingsRows,
  seasonV2TeamTopPlayersByColumn,
  seasonV2FormCardBonusByTeamId,
  seasonV2FormCardStrafeByTeamId,
  seasonV2AreaVerhaeltnisByTeamId,
  seasonV2TeamBilanzByTeamId,
  seasonV2TeamStrengthRankByTeamId,
  seasonV2TeamStrengthValueByTeamId,
  seasonV2Verlauf,
  homeStartseiteModern,
  seasonV2Matchwinner,
  seasonV2TopPlayers,
  selectedBoardConfidence,
  selectedEncyclopediaEntry,
  selectedHqAxisSummary,
  selectedHqFinanceWarnings,
  selectedHqGmStory,
  selectedHqInboxItems,
  selectedHqMoraleSummary,
  selectedOpenObjectives,
  selectedRoster,
  selectedRosterTableRows,
  selectedSeasonOverviewLabel,
  selectedStandingRow,
  selectedTeamFieldRaceForm,
  fieldRacePlayedMatchdayCount,
  fieldRaceTotalTeams,
  homeFieldRaceRankMovement,
  selectedTeam,
  selectedTeamTopSixAxisStats,
  selectedTeamCanManage,
  selectedTeamCaptainProfile,
  selectedTeamCaptainCandidates,
  selectedTeamCaptainPlayerId,
  assignTeamCaptainBusy,
  assignTeamCaptainForSelectedTeam,
  captainEffectsTooltip,
  selectedTeamControl,
  selectedTeamGeneralManager,
  selectedTeamId,
  selectedTeamPlayerDemands,
  selectedTeamPowers,
  selectedTeamScoutPipeline,
  setActiveManagerTeam,
  setActiveView,
  setAdminSimulationFullChurn,
  setAdminSimulationInjuries,
  setAdminSimulationMode,
  setAdminSimulationSeasonCount,
  setCommandSearch,
  setContractRenewalNegotiation,
  setFoundationActionFeedback,
  setInboxCategoryFilter,
  setInboxIncludeDismissed,
  setInboxIncludeDone,
  setInboxV2SelectedItemId,
  setLineupDraftBoardView,
  setMarketSellRiskAcknowledged,
  setPlayerClassFilter,
  setPlayerProfileData,
  setPlayerProfileTab,
  setPlayerScope,
  setPlayerTeamFilter,
  setPlayerTrainingMode,
  setPlayerTrainingsZiele,
  setScoutingCenterTab,
  setSeasonOverviewSeasonId,
  setSelectedEncyclopediaEntryId,
  setShowCommandPalette,
  setSpecialistWingVariantDraft,
  setTableColumnVisible,
  showCommandPalette,
  showCompactFlowCoach,
  showCompactHeader,
  showFlowCoach,
  sortedDisciplineRankRows,
  sortedPlayersTableRows,
  specialistWingVariantDraft,
  startAdminSeasonSimulationRun,
  startTableColumnResize,
  tableSorts,
  teamProfileData,
  teamProfileTeamId,
  teamProfileCanManage,
  teamProfileControl,
  teamBeliebtheit,
  toggleTableSort,
  trainingFacilityEffectPreview,
  trainingFacilityRows,
  trainingFacilitySeasonEndFinance,
  trainingForecastSummary,
  trainingV2ModeOptions,
  triggerGlobalNext,
  updateInboxItemStatus,
  visibleDisciplineRanksColumns,
  visibleFoundationCommandItems,
  visibleInboxItems,
  } = props;
  // Aus Scout-Mappe und Scouting führt ein Klick direkt auf den Reiter „Bericht“ (bei eigenen Spielern zeigt das Profil dann den Überblick).
  const oeffneScoutBericht = (playerId: string) => void props.openPlayerProfileById?.(playerId, null, { tab: "report", push: true });

  // Zahl an der Icon-Schiene = ungelesene Meldungen über alle eigenen Teams (Chris 21.11., Entscheidung 6); die Glocke bleibt
  // beim „hält den Spieltag auf“. Sie erscheint dort, wo das Postfach ohnehin berechnet wird.
  const inboxSchienenZahl = (() => {
    const besitzer = inboxBesitzerFuerTeam(gameState, activeManagerTeamId);
    if (!besitzer || !Array.isArray(gameInboxItems) || gameInboxItems.length === 0) {
      return 0;
    }
    const settingsMap = buildTeamControlSettingsMap(gameState.teams, gameState.seasonState.teamControlSettings);
    const eigeneTeamIds = gameState.teams
      .filter((team: Team) => settingsMap[team.teamId]?.controlMode === "manual" && settingsMap[team.teamId]?.ownerId === besitzer)
      .map((team: Team) => team.teamId);
    return zaehleUngelesenFuerTeams(gameInboxItems as GameInboxItem[], eigeneTeamIds, gelesenIdsFuer(gameState, besitzer));
  })();

  /**
   * FORDERUNGEN SICHTBAR (O21): Annehmen und Ablehnen im Spielerprofil und im Kurzprofil rufen nur vorhandene Wege auf:
   * Trainingsmodus setzen (`/api/training` ueber die Shell), Kapitaen ernennen (Weg der Team-Seite, nur fuer das gewaehlte Team),
   * Trainingswunsch ablehnen = Postfach-Meldung erledigen (der Wunsch bleibt bestehen). Es entsteht keine neue Spielregel.
   */
  /** ANGEBOT AN EIN ANDERES TEAM (20.12.): Profil und Kurzprofil bieten ueber den Weg der Shell (aktives Team als Kaeufer). */
  const angebotWeg = {
    meinTeamId: activeManagerTeamId ?? null,
    abschluss: activeManagerTeamId
      ? {
          kontext: {
            saveId: activeSaveId,
            teamId: activeManagerTeamId,
            controlMode: buildTeamControlSettingsMap(gameState.teams, gameState.seasonState.teamControlSettings)[activeManagerTeamId]?.controlMode ?? null,
            roomContext,
          },
          onFertig: () => void foundationMarketV2ShellHostProps.loadSave(activeSaveId),
        }
      : undefined,
    freigabe: freigabeAktion,
    vorvertrag: (playerId: string, aktion: "vorvertrag_lesen" | "vorvertrag_bieten" | "vorvertrag_zurueck", daten?: { gehalt?: number; laufzeit?: number; angebotId?: string; handgeldAufschlag?: number }) =>
      vorvertragAktion(playerId, aktion, daten),
    biete: (playerId: string, betrag: number, raten?: { raten: number; sofort: number }, klauseln?: import("@/lib/data/olyDataTypes").AngebotKlauseln | null) => bieteFuerSpieler(playerId, betrag, raten, klauseln),
    wunsch: (playerId: string, probe?: { klauseln: import("@/lib/data/olyDataTypes").AngebotKlauseln | null; betrag?: number | null }) => wunschFuerSpieler(playerId, probe),
    spieler: (angebotId: string, aktion: "spieler_lesen" | "spieler_bieten" | "spieler_gegen_annehmen" | "spieler_standard", daten?: { gehalt: number; laufzeit: number; rolle: string; form?: string; klausel?: boolean; klauselVielfaches?: number }) =>
      spielerGespraechAktion(angebotId, aktion, daten),
    antworte: (angebotId: string, antwort: "gegen_annehmen" | "gegen_ablehnen" | "zuruecknehmen" | "nachbessern", betrag?: number, raten?: { raten: number; sofort: number }, klauseln?: import("@/lib/data/olyDataTypes").AngebotKlauseln | null) =>
      antworteAngebot(angebotId, antwort as never, betrag, raten, klauseln),
  };
  /** Postfach: Status setzen; eine Trainingswunsch-Antwort (`marke`) geht mit derselben Speicherung in die Gelesen-Liste (23.12.). */
  const antworteInboxStatus = (item: GameInboxItem, status: GameInboxItem["status"], marke?: { teamId: string; id: string }) => {
    const besitzer = marke ? inboxBesitzerFuerTeam(gameState, marke.teamId) : null;
    updateInboxItemStatus(item, status, marke && besitzer ? (stand: GameState) => setzeInboxGelesen(stand, besitzer, [marke.id], true) : undefined);
    // Im Online-Raum ist die Ganz-Speicherung gesperrt, die Gelesen-Route nicht.
    if (marke && roomContext) void markiereInboxGelesen(marke.teamId, [marke.id], true);
  };

  const forderungsWege = {
    annehmen: (spielerId: string, teamId: string | null | undefined, f: ForderungsAnzeige) => {
      if (f.demand.type === "training_mode" && typeof f.demand.targetValue === "string") {
        setPlayerTrainingMode(spielerId, f.demand.targetValue as "leicht" | "mittel" | "hart");
      } else if (f.demand.type === "captaincy" && teamId != null && teamId === selectedTeamId) {
        void assignTeamCaptainForSelectedTeam(spielerId);
      }
    },
    ablehnen: (spielerId: string, teamId: string | null | undefined, f: ForderungsAnzeige) => {
      if (f.demand.type !== "training_mode") return;
      const meldung = (gameInboxItems as GameInboxItem[]).find(
        (item) => item.source === "player_training_wish" && item.playerId === spielerId && item.teamId === teamId && item.status !== "done",
      );
      if (meldung) updateInboxItemStatus(meldung, "done");
    },
  };

  /**
   * VERLÄNGERN ODER FREIGEBEN (Chris 19.11.), für Saisonfinale und Nachhol-Karte: Verlängern öffnet die normale
   * Gehaltsverhandlung (Modal unten), Freigeben verkauft zum aktuellen Verkaufspreis über denselben Vertragsweg wie im Kader.
   * Danach wird die Saisonwechsel-Vorschau neu geholt, damit die Sperre sofort stimmt.
   */
  const [freigabeFrage, setFreigabeFrage] = useState<{ name: string; text: string; antworte: (ja: boolean) => void } | null>(null);
  const vertragVerlaengern = (input: { playerId: string; playerName: string; contractLength: number | null }) => {
    if (!activeManagerTeamId) return;
    void props.openContractRenewalNegotiation({
      teamId: activeManagerTeamId,
      playerId: input.playerId,
      playerName: input.playerName,
      contractLength: input.contractLength,
    });
  };
  const vertragFreigeben = (input: { playerId: string; playerName: string }) => {
    if (!activeManagerTeamId) return;
    const anrede = pronomen(gameState.players.find((spieler: { id: string }) => spieler.id === input.playerId));
    // Erst die Vorschau, dann die Rückfrage mit dem Betrag, der wirklich gebucht wird (W2).
    const bestaetigen = (vorschau: { exitValue?: number | null }) =>
      new Promise<boolean>((antworte) =>
        setFreigabeFrage({
          name: input.playerName,
          text: freigabeRueckfrage({ name: input.playerName, er: anrede.Er, sein: anrede.sein(), betrag: vorschau.exitValue, geldKreislaufNeu: geldKreislaufFuer(gameState) === "neu" }),
          antworte: (ja) => {
            setFreigabeFrage(null);
            antworte(ja);
          },
        }),
      );
    void (async () => {
      const ok = await runContractRenewalAction({
        teamId: activeManagerTeamId,
        playerId: input.playerId,
        playerName: input.playerName,
        action: "release",
        bestaetigen,
      });
      if (ok && isSeasonEndPhase(gameState.gamePhase)) void runPreSeasonWorkflowPreview();
    })();
  };

  // Draft-Neubau (18.11.): mit `OLY_LIGA_DRAFT_MODUS=einzelschritt` zeigt die Shell statt des Schildes
  // „Liga wird erstellt …“ die Draft-Seite; ohne Schalter antwortet die Probe „kein Draft“ und nichts ändert sich.
  const ligaDraftTor = useLigaDraftTor({ gameState, saveId: activeSaveId, leagueSetupStatus });
  // Gibt es schon einen offenen Draft dieser Saison, heißt das Schild nicht „Liga wird erstellt“, solange die Probe noch wartet (24.12.).
  const draftImSpielstand = gameState.seasonState.ligaDraft?.saisonId === gameState.season.id && gameState.seasonState.ligaDraft.status !== "fertig";
  // BUDGET-GESPRAECH (23.11.): vor dem ersten Pick (Saison 1) unterschreibt jeder Mensch, der selbst verhandelt; der Draft wartet auf alle.
  // Je Team quittiert: nach dem Wechsel zum naechsten eigenen Team steht dessen Gespraech wieder da.
  const [budgetTorQuittiert, setBudgetTorQuittiert] = useState<string | null>(null);
  const budgetOffeneTeams = teamsOhneVereinbarung(gameState);
  const budgetEigeneFertig = Boolean(activeManagerTeamId) && lesBudgetVereinbarung(gameState, activeManagerTeamId ?? "") != null;
  const budgetWartetAuf = budgetOffeneTeams.filter((id) => id !== activeManagerTeamId).map((id) => gameState.teams.find((t: { teamId: string; name?: string }) => t.teamId === id)?.name ?? id);
  const budgetTorOffen = gameState.season.id === "season-1" && toepfeAbSaison1(gameState) && budgetTorQuittiert !== (activeManagerTeamId ?? "") && (gameState.seasonState.ligaDraft?.verlauf?.length ?? 0) === 0;
  const [draftTakt, setDraftTakt] = useState<DraftTaktZustand | null>(null);
  /** Laufender Schritt des Saisonstarts (`SaisonstartFortschritt`), sonst `null`. */
  const [saisonstartSchritt, setSaisonstartSchritt] = useState<string | null>(null);
  // START-ZIELE (22.12.): Vorstand, Sponsor und Scouting vor dem Draft (`docs/regeln/start-ziele.md`).
  const startStand = startSchritteStand(gameState, activeManagerTeamId);
  // Vorstand und Sponsor erledigt: kein zweites Mal durchs Gespraech, „Zum Draft“ fuehrt direkt ans Brett.
  const startErledigt = startStand != null && !startStand.vorstandOffen && !startStand.sponsorOffen;
  // Nach der Unterschrift fuehrt der grosse Knopf (und damit die Leertaste) erst ins Scouting, von dort zum Draft.
  const startSchluessel = `${activeSaveId}:${activeManagerTeamId}`;
  const [startScoutingGesehen, setStartScoutingGesehen] = useState<string | null>(null);
  if (startErledigt && activeView === "scoutingCenterV2" && startScoutingGesehen !== startSchluessel) setStartScoutingGesehen(startSchluessel);
  const geheZuStartSchritt = (schritt: "vorstand" | "sponsor" | "scouting" | "draft") => {
    if (schritt === "vorstand" || schritt === "draft") {
      // Kopfzeile nicht auf der Sponsoren- oder Scouting-Seite stehen lassen.
      if (activeView === "prize" || activeView === "scoutingCenterV2") navigateHomeTab("overview", false);
      ligaDraftTor.oeffnen();
      return;
    }
    ligaDraftTor.schliessen();
    if (schritt === "sponsor") openPrizeFinanceView();
    else setFoundationView("scoutingCenterV2", setActiveView, { push: true });
  };

  // GELD IN DER LIGA (24.12., Chris): erster Schritt der Reihenfolge, einmal je Spielstand und Team, vor dem Vorstand.
  const [geldGesehen, merkeGeldGesehen] = useLigaGeldGesehen(startSchluessel);
  // Solange das Budget-Gespraech oder der Sponsor-Hinweis das Draft-Tor fuellt, ist jede andere Ansicht verdeckt: der grosse Knopf oben
  // darf dann keinen Schritt nennen, zu dem er nicht fuehrt.
  // SPONSOR_NACH_DRAFT (24.12.): nach der Unterschrift beim Vorstand kommt gleich das Scouting. Ohne Sponsor-Schritt waere mit der
  // Unterschrift alles erledigt und das Gespraech sofort weg: wer hier unterschrieben hat, bleibt stehen bis „Weiter zum Scouting“.
  const scoutingFolgt = startStand?.sponsorNachDraft === true && startScoutingGesehen !== startSchluessel;
  const [budgetImGespraech, setBudgetImGespraech] = useState<string | null>(null);
  if (ligaDraftTor.aktiv && budgetTorOffen && startStand?.vorstandOffen && budgetImGespraech !== startSchluessel) setBudgetImGespraech(startSchluessel);
  const budgetNochZeigen = !startErledigt || (scoutingFolgt && budgetImGespraech === startSchluessel);
  const budgetGespraechImTor = ligaDraftTor.aktiv && budgetTorOffen && budgetNochZeigen && Boolean(activeManagerTeamId);
  const geldImTor = budgetGespraechImTor && Boolean(startStand?.vorstandOffen) && !geldGesehen;
  const budgetTorFertig = budgetEigeneFertig
    ? () => {
        setBudgetTorQuittiert(activeManagerTeamId ?? "");
        if (startStand?.sponsorOffen) geheZuStartSchritt("sponsor");
        else if (scoutingFolgt) geheZuStartSchritt("scouting");
      }
    : undefined;
  const torTakt = geldImTor
    ? { label: "Zum Vorstand", title: "Erst der Überblick, dann das Budget", statusClass: "is-ready", onClick: merkeGeldGesehen }
    : budgetGespraechImTor
    ? budgetTorFertig
      ? { label: startStand?.sponsorOffen ? "Sponsor wählen" : scoutingFolgt ? "Zum Scouting" : "Zum Draft", title: "Kommt vor dem Draft", statusClass: "is-ready", onClick: budgetTorFertig }
      : { label: "Budget unterschreiben", title: "Erst mit dem Vorstand einig werden", statusClass: "is-blocked", onClick: () => {} }
    : ligaDraftTor.aktiv && startStand?.sponsorOffen
      ? { label: "Sponsor wählen", title: "Kommt vor dem Draft", statusClass: "is-ready", onClick: () => geheZuStartSchritt("sponsor") }
      : null;

  // SAISONSTART-WAHLEN (25.12.): Fenster je Sammelschritt (über „Weiter“) und Halt vor der Arena, solange vor Spieltag 1 etwas offen ist.
  const [saisonstartFenster, setSaisonstartFenster] = useState<SaisonstartSchritt | null>(null);
  useEffect(() => hoereAufSeitenReiter("saisonstart", setSaisonstartFenster), []);
  // SpielerLink/TeamLink (02.01.): ein Ohr für alle Seiten, darum braucht keine Seite eigene onOpen-Props.
  const profilRufRef = useRef({ openPlayerDrawerById, openTeamProfileById });
  profilRufRef.current = { openPlayerDrawerById, openTeamProfileById };
  useEffect(() => {
    const spieler = (e: Event) => void profilRufRef.current.openPlayerDrawerById((e as CustomEvent<{ playerId: string }>).detail.playerId);
    const team = (e: Event) => profilRufRef.current.openTeamProfileById((e as CustomEvent<{ teamId: string }>).detail.teamId);
    window.addEventListener(SPIELER_PROFIL_EREIGNIS, spieler);
    window.addEventListener(TEAM_SEITE_EREIGNIS, team);
    return () => {
      window.removeEventListener(SPIELER_PROFIL_EREIGNIS, spieler);
      window.removeEventListener(TEAM_SEITE_EREIGNIS, team);
    };
  }, []);
  // Sprung-Karte (02.01.): ein Ohr für alle Klicks auf Zahlen. Gleiches Profil: nur der Reiter wechselt, mit eigenem
  // History-Eintrag, damit „Zurück“ wieder zur Ausgangsstelle führt.
  const sprungRef = useRef<(ziel: SprungZiel) => void>(() => {});
  sprungRef.current = (ziel) => {
    merkeSprung(ziel);
    if (ziel.art === "training") {
      setFoundationView("trainingCompact", setActiveView, { push: true });
    } else if ((activeView as string) === "playerProfile" && playerProfileData?.playerId === ziel.playerId) {
      setPlayerProfileTab(ziel.reiter);
      syncFoundationViewInUrl("playerProfile", ziel.reiter, ziel.playerId, { push: true });
    } else {
      void props.openPlayerProfileById?.(ziel.playerId, null, { tab: ziel.reiter, push: true });
    }
  };
  useEffect(() => {
    const sprung = (e: Event) => sprungRef.current((e as CustomEvent<SprungZiel>).detail);
    window.addEventListener(SPRUNG_EREIGNIS, sprung);
    return () => window.removeEventListener(SPRUNG_EREIGNIS, sprung);
  }, []);
  const arenaHaltSchritt = !roomContext && kannVerwaltenAktivesTeam ? offenerSaisonstartSchritt(gameState, activeManagerTeamId) : null;
  const saisonstartSelbstWaehlen = (art: SaisonstartWahl) => {
    setSaisonstartFenster(null);
    switch (art) {
      case "dauerkarten":
        fordereSeitenReiterAn("finanzen", "arena");
        return setFoundationView("finances", setActiveView, { push: true });
      case "werbesatz":
      case "botschafter":
        fordereSeitenReiterAn("marketing", art === "werbesatz" ? "marketing" : "botschafter");
        return setFoundationView("marketing", setActiveView, { push: true });
      case "kapitaen":
        return navigateToGameFlowStep("teams", activeManagerTeamId, "captain-picker");
      case "training":
        return navigateToGameFlowStep("trainingCompact", activeManagerTeamId, "training-plan");
      case "praemien":
        fordereOfficeReiterAn("praemien");
        return navigateHomeTab("office");
    }
  };

  // SPONSOR_NACH_DRAFT (24.12.): nach dem Draft fuehrt „Weiter“ auf die Sponsorenseite, solange dort noch nicht unterschrieben ist.
  const sponsorNachDraftOffen = sponsorNachDraftFuer(gameState) === "neu" && sponsorWahlVorSpieltagEinsOffen(gameState, activeManagerTeamId);
  const draftAbschliessen = async (ziel: "sponsor" | "raenge" | null) => {
    try {
      await foundationMarketV2ShellHostProps.loadSave(activeSaveId);
    } finally {
      // Chris 01.01.: nach dem Draft einmal auf „Ränge“ (wie gut habe ich im Vergleich gepickt?); von dort führt der große „Weiter“-Knopf weiter.
      if (ziel === "raenge") {
        merkeRanksEinsprung({ sicht: "teams" });
        setFoundationView("ranks", setActiveView, { push: true });
      }
      ligaDraftTor.schliessen();
      if (ziel === "sponsor") openPrizeFinanceView();
    }
  };

  // „Erledigt“ im Saison-Einstieg: vor dem Startdraft in der Reihenfolge Vorstand, Sponsor, Scouting, Draft; sonst der normale Ablauf.
  const saisonEinstiegErledigt = () => {
    if (!startStand) return completeSeasonBriefingAndContinue();
    closeSeasonBriefing(true);
    // Mehrere eigene Teams: fehlt bei einem anderen noch Budget oder Sponsor, geht es dort weiter (wie beim grossen Knopf).
    if (anderesTeamWeiter) return anderesTeamWeiter.onClick();
    // Der Einstieg geht oft erst ueber der Scouting-Seite auf: dann dort bleiben, sonst waere das Scouting uebersprungen.
    if (startErledigt && activeView === "scoutingCenterV2") return;
    const naechster = startStand.vorstandOffen ? "vorstand" : startStand.sponsorOffen ? "sponsor" : startScoutingGesehen === startSchluessel ? "draft" : "scouting";
    geheZuStartSchritt(naechster);
  };

  // 23.12.: wer mehrere Teams steuert, wird zum naechsten eigenen Team mit offener Unterschrift gefuehrt (`start-offen.ts`).
  const startOffenStand = startOffen(gameState, effectiveActiveOwnerId, activeManagerTeamId);
  const anderesStartTeam = ligaDraftTor.aktiv || ligaDraftTor.hinweis ? anderesOffenesTeam(startOffenStand, activeManagerTeamId) : null;
  const geheZuTeamSchritt = (teamId: string, schritt: StartSchrittOffen) => {
    setActiveManagerTeam(teamId, "manual_select");
    setBudgetTorQuittiert(null);
    geheZuStartSchritt(schritt);
  };
  const anderesTeamWeiter = anderesStartTeam
    ? {
        label: `Weiter: ${anderesStartTeam.kuerzel} ${SCHRITT_NAME[anderesStartTeam.fehlt[0]!]}`,
        onClick: () => geheZuTeamSchritt(anderesStartTeam.teamId, anderesStartTeam.fehlt[0]!),
      }
    : null;

  // Rivalen-Hervorhebung (additiv): Team-IDs aller Rivalen des aktiven Teams.
  // Leeres Set, wenn kein aktives Team oder keine Rivalität existiert (graceful).
  const activeTeamRivalIds = getActiveTeamRivalTeamIds(gameState, activeManagerTeamId);

  const foundationTeamSettingsHostProps = {
    ...props,
    normalizeFoundationSaveMode,
    withSynchronizedStrategyAliases,
    buildResolvedTeamIdentities,
    buildScenarioWarning,
    buildTeamControlSettingsMap,
    buildTeamIdentityDraftMap,
    buildTeamStrategyProfileMap,
    clampBiasValue,
    clampIdentityValue,
    deriveChrisFrankyTeamIdsFromSettings,
    formatCsvList,
    parseCsvList,
    normalizeTeamStrategyLevel,
    resolveFoundationSaveMode,
    setFoundationView,
    teamIdentityFieldLabels,
    teamStrategyBiasFieldLabels,
    teamStrategyIdentityListFieldLabels,
    teamStrategyLevelFieldLabels,
    teamStrategyListFieldLabels,
    teamStrategySportsBiasAxisMap,
    teamStrategySportsBiasFieldLabels,
    formatScenarioTypeLabel,
    formatFoundationSaveModeLabel,
    formatTeamControlModeLabel,
    formatMoney,
    formatLocalePoints,
    formatIdentityWeight,
    formatShortSaveId,
    formatTransfermarktCurrency,
    formatCockpitReason,
  };


  // #81 — Ansichts-Titel + Breadcrumb (nur Neuer Look). Labels stammen aus der
  // bestehenden Nav-Konfiguration; Team-Kontext nur wenn wirklich vorhanden.
  // Abgabe der Einsatzliste als Hauptaktion des Taktgebers (statt zweitem Knopf im Dock der Einsatzliste).
  const einsatzlisteAbgabe = useSyncExternalStore(abonniereEinsatzlisteAbgabe, getEinsatzlisteAbgabe, () => null);
  const arenaTakt = useSyncExternalStore(abonniereArenaTakt, getArenaTakt, () => null);
  // „Die Besten“ (Saisonkalender): die eine Kopfzeile trägt Titel, Woche und „Weiter zur Startseite“.
  const bestenKopfRoh = useSyncExternalStore(abonniereBestenKopf, getBestenKopf, () => null);
  const bestenKopf = activeView === "nachDemSpieltag" ? bestenKopfRoh : null;
  const [trainingLook] = useTrainingLook();
  // Den Reiter „Office“ aus der Adresse kennt erst der Browser: der Server rendert „Start“, sonst bricht die Hydration.
  const imBrowser = useSyncExternalStore(() => () => {}, () => true, () => false);
  const officeKopf = imBrowser && activeView === "homeV2" && homeV2Tab === "office";
  // WOCHEN OHNE SPIEL (Preseason, Winterpause, Saisonende): solange eine dran ist, ist ihre Seite die Startseite und die Kopfzeile trägt ihren Weg.
  const wochenSeite =
    activeManagerTeamId && kannVerwaltenAktivesTeam && !readMeta.readOnly ? aktiveWochenSeite(gameState, roomContext ? roomLiveState : null) : null;
  const zeigtWochenSeite = imBrowser && wochenSeite != null && activeView === "homeV2" && homeV2Tab === "overview";
  const wochenKopfRoh = useSyncExternalStore(abonniereWochenKopf, getWochenKopf, () => null);
  const wochenKopf = zeigtWochenSeite ? wochenKopfRoh : null;
  // Startseite mit Kalender (P8, nur neue Spiele): eigenes Team, Reiter „Start“. Sonst bleibt `HomeModern`.
  // „Was ansteht“ oben auf beiden Startseiten (Chris, 02.01.): ein Sprung je Anliegen.
  const wasAnsteht = useMemo(
    () => (activeView === "homeV2" && homeV2Tab === "overview" && kannVerwaltenAktivesTeam ? baueWasAnsteht(gameState, activeManagerTeamId, gameInboxItems) : null),
    [activeView, homeV2Tab, kannVerwaltenAktivesTeam, gameState, activeManagerTeamId, gameInboxItems],
  );
  const wasAnstehtZeile = wasAnsteht ? (
    <WasAnsteht
      eintraege={wasAnsteht}
      onZiel={(ziel) => {
        if (ziel.art === "spieler") return openPlayerDrawerById(ziel.playerId);
        if (ziel.art === "brief") setzePostfachFokus(ziel.item.itemId);
        setFoundationView((ziel.art === "brief" ? "inboxV2" : ziel.ansicht) as FoundationView, setActiveView, { push: true });
      }}
    />
  ) : null;
  const startKalender = useStartKalender({
    oben: wasAnstehtZeile,
    offen: imBrowser && !zeigtWochenSeite && activeView === "homeV2" && homeV2Tab === "overview" && kannVerwaltenAktivesTeam && selectedTeam?.teamId === activeManagerTeamId,
    gameState,
    teamId: activeManagerTeamId ?? null,
    saveId: activeSaveId,
    roomContext,
    schreibgeschuetzt: Boolean(readMeta.readOnly) || readMeta.source === "prisma",
    startseite: homeStartseiteModern,
    verlauf: seasonV2Verlauf,
    items: gameInboxItems,
    weiter: weiterImKalender,
    speichereMerker: (teamId, merker) => void speichereKartenMerker(teamId, merker),
    speichereAnsage,
    wege: {
      onTrainingModus: (playerId, modus, marke) => setPlayerTrainingMode(playerId, modus, marke),
      onStatus: (item, status, marke) => antworteInboxStatus(item, status, marke),
      onKreditAntwort: (anfrageId, antwort) => antworteKiKreditAnfrage(anfrageId, antwort),
      onAuslandsAntwort: (angebotId, antwort, betrag) => antworteAuslandsAngebot(angebotId, antwort, betrag),
      onAngebotAntwort: (angebotId, antwort, betrag) => antworteAngebot(angebotId, antwort, betrag),
      onEreignisAntwort: (eintragId, optionId) => antworteEreignisBrief(eintragId, optionId),
      onGelesen: (teamId, itemIds) => void markiereInboxGelesen(teamId, itemIds, true),
      onPostfach: (item) => {
        setzePostfachFokus(item.itemId);
        setFoundationView("inboxV2", setActiveView, { push: true });
      },
    },
    onAnsicht: (ansicht) => setFoundationView(ansicht as FoundationView, setActiveView, { push: true }),
    onSponsor: () => navigatePrizeFinanceTab("sponsors"),
    onSpieler: (playerId) => openPlayerDrawerById(playerId),
    onTeam: (teamId) => openTeamProfileById(teamId),
    onNeuLaden: () => foundationMarketV2ShellHostProps.loadSave(activeSaveId),
  });
  // Ansage vor dem Spieltag: wer die Arena öffnet, sieht das Spiel; ab da ist die Wahl zu.
  const arenaOffen = ["matchdayArena", "battleArena", "disciplineStage"].includes(activeView);
  useAnsageSchluss({
    arenaOffen,
    schluessel: activeSaveId && activeManagerTeamId && kannVerwaltenAktivesTeam && gameState.matchdayState?.matchdayId ? `${activeSaveId}:${activeManagerTeamId}` : null,
    offen: Boolean(activeManagerTeamId) && ansageOffen(gameState, activeManagerTeamId ?? ""),
    schliesse: () => void (activeManagerTeamId && speichereAnsage(activeManagerTeamId, null)),
  });
  // Wochen ohne Spiel (Preseason, Winterpause, Postseason): jede Seite zeigt im Kopf die Woche, nicht den alten Spieltag.
  const pausenKopf = useMemo(() => {
    const kalender = imBrowser ? kalenderFuer(gameState) : null;
    return kalender ? wochenKopfDaten(kalender, Number(/(\d+)\s*$/.exec(gameState.season.id)?.[1] ?? 1)) : null;
  }, [imBrowser, gameState]);
  const breadcrumbBasis = getFoundationBreadcrumb(activeView as FoundationViewId);
  // Entwicklung (21.11.): Training und Gebäude sind im Mockup EIN Bereich; die neue Seite trägt den Titel im Band.
  const newLookBreadcrumbData =
    bestenKopf
      ? { group: bestenKopf.spieltag != null ? `Spieltag ${bestenKopf.spieltag} ist vorbei` : "Der Spieltag ist vorbei", view: "Die Besten" }
      : wochenKopf
      ? { group: wochenKopf.group, view: wochenKopf.view }
      : startKalender
      ? startKalender.breadcrumb
      : // Während des Drafts heißt die Seite „Draft“, nicht nach dem Menüpunkt dahinter.
    ligaDraftTor.aktiv
      ? { group: "Markt", view: "Draft" }
      : activeView === "trainingCompact" && trainingLook === "modern" && breadcrumbBasis
      ? { group: "Mannschaft · Training und Gebäude", view: "Entwicklung" }
      : // Fremdes Team (Überblick, F1): der Seitentitel heißt „Teamprofil“, nicht nur „Team“.
        activeView === "teamProfile" && breadcrumbBasis && !teamProfileCanManage
        ? { ...breadcrumbBasis, view: "Teamprofil" }
        : // Office (22.12.): eigene Überschrift, die sechs Kacheln darunter sind die Reiter.
          officeKopf && breadcrumbBasis
          ? { group: "Verein", view: "Vorstand" }
          : breadcrumbBasis;
  // Regieband (18.11.): goldene Kopfzeile (Gruppe, bei Teamseiten das Team) über dem Seitentitel.
  const newLookBreadcrumb = newLookBreadcrumbData ? (
    <nav className="foundation-shell-breadcrumb nl-breadcrumb" aria-label="Brotkrumen-Navigation" data-testid="foundation-breadcrumb">
      <span className="foundation-shell-breadcrumb-crumb is-root">
        {newLookBreadcrumbData.group}
        {activeView === "teams" && selectedTeam ? <> · {selectedTeam.name}</> : null}
      </span>
      {/* Die Spalte ist auf jeder Seite gleich breit (Kennzahlen an fester Stelle): lange Seitennamen werden kleiner, nie abgeschnitten. */}
      <strong className={`foundation-shell-breadcrumb-crumb is-view${newLookBreadcrumbData.view.length > 14 ? " is-lang" : ""}`}>{newLookBreadcrumbData.view}</strong>
    </nav>
  ) : undefined;

  // Cleanup: "AKTIVES TEAM"-Picker lebt jetzt kompakt in der Sidebar (neben dem
  // Neuer-Look-Toggle) statt im großen Context-Banner auf jeder Ansicht.
  // Value/onChange/Optionsliste bleiben unverändert aus dem Router-Body-Scope —
  // hier wird die Kontrolle nur einmal gebaut und an FoundationShell durchgereicht.
  const activeTeamPickerNode = selectedTeam ? (
    <div className="foundation-manager-team" data-testid="active-manager-team">
      {(() => {
        const logo = getTeamLogoModel(selectedTeam);
        return (
          <OptimizedMediaImage
            className="foundation-manager-team-logo"
            src={logo.src}
            alt={`${selectedTeam.name} Logo`}
            loading="eager"
            fetchPriority="high"
            fallbackLabel={selectedTeam.shortCode}
            fallback={
              <span className="foundation-manager-team-logo team-logo-placeholder">{selectedTeam.shortCode}</span>
            }
          />
        );
      })()}
      <label className="foundation-manager-team-select">
        <span>Aktives Team</span>
        <select
          className="input"
          value={selectedTeam.teamId}
          aria-label="Aktives Manager-Team"
          onChange={(event) => handleManagerTeamSelect(event.target.value)}
        >
          <option value="__all_teams__">Alle Teams anzeigen</option>
          {managerTeamOptions.map((team: Team) => (
            <option key={team.teamId} value={team.teamId}>
              {team.shortCode} · {team.name}
            </option>
          ))}
        </select>
      </label>
      {isTeamSwitchPending ? <span className="pill foundation-context-tag">Teamwechsel...</span> : null}
    </div>
  ) : null;

  // Team-Shell-Theme: die Akzent-Tokens der ganzen Shell folgen dem aktiven
  // Manager-Team (Primär-/Sekundärfarbe aus team-colors.ts). Ohne gewähltes
  // Team ("Alle 32 Teams anzeigen") bleibt der Standard-Look — vars ist dann
  // null und <main> bekommt weder style noch data-team-theme.
  const teamThemeCode = selectedTeam?.shortCode ?? null;
  const teamShellThemeVars = useMemo(() => buildTeamShellThemeVars(teamThemeCode), [teamThemeCode]);
  // Mitspieler im Online-Raum: Gastgeber-Knöpfe sind gesperrt und sagen warum. Nur bei bekannter Rolle (ohne Raum-Stand nichts behaupten).
  const istRaumGast = roomContext ? findOwnRoomParticipant(roomLiveState, roomContext.participantId)?.role === "player" : false;
  // Laeuft die Wertung, sagt es in der Arena-Vollflaeche der Endknopf selbst (arena-hud-erlebnis.css).
  useEffect(() => {
    if (cockpitBusyKey !== "matchday-auto-run-execute") return;
    const wurzel = document.documentElement;
    wurzel.dataset.olyWertungLaeuft = "1";
    return () => {
      delete wurzel.dataset.olyWertungLaeuft;
    };
  }, [cockpitBusyKey]);
  useEffect(() => {
    // Der Body-Void (Fläche neben dem Shell auf breiten Monitoren) liegt
    // außerhalb von <main> — die body:has()-Regel in globals.css liest diese
    // beiden Variablen mit neutralem Rückfall.
    const voidVars = buildTeamVoidVars(teamThemeCode);
    const body = document.body;
    if (voidVars) {
      body.style.setProperty(TEAM_VOID_VAR_PRIMARY, voidVars.primary);
      body.style.setProperty(TEAM_VOID_VAR_SECONDARY, voidVars.secondary);
    } else {
      body.style.removeProperty(TEAM_VOID_VAR_PRIMARY);
      body.style.removeProperty(TEAM_VOID_VAR_SECONDARY);
    }
    return () => {
      body.style.removeProperty(TEAM_VOID_VAR_PRIMARY);
      body.style.removeProperty(TEAM_VOID_VAR_SECONDARY);
    };
  }, [teamThemeCode]);

  // ===== W1 · Ranks-Matrix: Achsen-Gruppen, Gruppenband, gepinnte eigene Zeile =====
  // Chris' Entscheidung: Spalten werden nach POW/SPE/MEN/SOC gruppiert und je
  // Gruppe ein-/ausgeblendet — der px-Spalten-Manager entfällt (bewusster Tausch
  // Feinsteuerung gegen Klarheit). Sichtbarkeit läuft weiter über den
  // bestehenden Tabellen-Store (isTableColumnVisible/setTableColumnVisible),
  // damit die Wahl wie bisher pro Save erhalten bleibt.
  const ranksCategoryLabels: Record<string, string> = {
    power: "Power",
    speed: "Speed",
    mental: "Mental",
    social: "Social",
  };
  const ranksAxisGroups = (() => {
    const groups: Array<{
      category: string;
      label: string;
      columns: FoundationTableColumn[];
      anyVisible: boolean;
    }> = [];
    for (const column of disciplineRanksColumns as FoundationTableColumn[]) {
      const discipline = orderedDisciplines.find((entry: Discipline) => entry.id === column.id);
      if (!discipline) {
        continue;
      }
      let group = groups.find((candidate) => candidate.category === discipline.category);
      if (!group) {
        group = {
          category: discipline.category,
          label: ranksCategoryLabels[discipline.category] ?? discipline.category,
          columns: [],
          anyVisible: false,
        };
        groups.push(group);
      }
      group.columns.push(column);
      if (isTableColumnVisible("disciplineRanksTable", column.id, column.visibleByDefault)) {
        group.anyVisible = true;
      }
    }
    return groups;
  })();
  // Gruppenband über den sichtbaren Spalten: Achsenfarbe lebt NUR noch hier —
  // die Zellen darunter färben ausschließlich nach Rang (Legende darüber).
  const ranksHeaderGroups = (() => {
    const cells: Array<{ key: string; category: string; label: string; span: number }> = [];
    for (const column of visibleDisciplineRanksColumns as FoundationTableColumn[]) {
      const discipline = orderedDisciplines.find((entry: Discipline) => entry.id === column.id);
      const category = column.id === "team" ? "team" : (discipline?.category ?? "base");
      const last = cells[cells.length - 1];
      if (last && last.category === category) {
        last.span += 1;
      } else {
        cells.push({
          key: `ranks-group-${category}-${column.id}`,
          category,
          label:
            category === "team"
              ? ""
              : category === "base"
                ? "Teamranks"
                : (ranksCategoryLabels[category] ?? category),
          span: 1,
        });
      }
    }
    return cells;
  })();
  // GEMELDET VON CHRIS: „kannst du oben das eigene team entfernen? das irritiert auf jeden fall
  // wenn man mal 4 teams zb steuern würde."
  //
  // Hier stand eine Kopie der eigenen Zeile, oben an die Tabelle gepinnt. Sie setzte GENAU EIN
  // eigenes Team voraus: gepinnt wurde `activeManagerTeamId`, also das gerade ausgewählte. Wer
  // mehrere Teams steuert, sieht dann eins davon doppelt und die anderen nicht — eine Auszeichnung,
  // die je nach Auswahl auf ein anderes Team springt und über die Ligatabelle nichts aussagt.
  //
  // Die eigenen Teams bleiben trotzdem auffindbar, und zwar auf einem Weg, der mit jeder Anzahl
  // funktioniert: jede gesteuerte Zeile trägt weiter den „Dein Team"-Chip, die Akzentlinie über
  // `is-active-team-row` und die Besitzer-Tönung aus `getOwnerTeamHighlightClass`.

  // Auf-/Abstiegs-Playoff: steht es an, zeigt die Einsatzliste den Extra-Spieltag des Duells.
  const playoffSpieltag = playoffEinsatzlisteSpieltag(gameState, activeManagerTeamId);

  /** KLUBGESPRÄCH (KM5): ein Weg für Fenster und Klub-Akte; nach einer Änderung wird der Stand neu geladen. */
  const sendeKlubGespraech = async (daten: Record<string, unknown>) => {
    if (!activeManagerTeamId || readMeta.readOnly || readMeta.source === "prisma") return { success: false, error: "In diesem Stand kann man nicht anrufen." };
    const antwort = await fetch("/api/klub/gespraech", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(withRoomBody({ saveId: activeSaveId, teamId: activeManagerTeamId, ...daten })),
    });
    const ergebnis = await antwort.json();
    if (ergebnis.geaendert) await foundationMarketV2ShellHostProps.loadSave(activeSaveId);
    return ergebnis;
  };

  /** LEIHE (KM6): wie das Klubgespraech, nach einer Aenderung wird der Stand neu geladen. */
  const sendeLeihe = async (daten: Record<string, unknown>) => {
    if (!activeManagerTeamId || readMeta.readOnly || readMeta.source === "prisma") return { success: false, error: "In diesem Stand kann man nicht leihen." };
    const antwort = await fetch("/api/klub/leihe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(withRoomBody({ saveId: activeSaveId, teamId: activeManagerTeamId, ...daten })),
    });
    const ergebnis = await antwort.json();
    if (ergebnis.geaendert) await foundationMarketV2ShellHostProps.loadSave(activeSaveId);
    return ergebnis;
  };

  return (
    // OVR und PPs der Abschluss-Karten kommen aus denselben Bewertungen wie die Kopfzeile.
    <AbschlussBewertungenProvider gameState={gameState} teamId={selectedTeam?.teamId ?? null} ratingsById={kopfRatingsById}>
    <main
      className="app-shell foundation-shell foundation-app is-new-look"
      data-view-width="cinema"
      data-team-theme={teamShellThemeVars ? teamThemeCode ?? undefined : undefined}
      style={teamShellThemeVars ? (teamShellThemeVars as CSSProperties) : undefined}
    >
      {bootstrapError && gameState?.season?.id === "loading" ? (
        <div className="foundation-persistence-banner transfer-callout is-warning" role="status">
          <strong>{bootstrapError}</strong>
          <button className="secondary-button inline-button" type="button" onClick={() => window.location.reload()}>
            Neu laden
          </button>
        </div>
      ) : null}
      {gameState?.season?.id === "loading" && !bootstrapError ? (
        <div className="foundation-bootstrap-overlay" role="status" aria-live="polite">
          <div className="foundation-bootstrap-overlay-card">
            <strong>Foundation lädt</strong>
            <span>Spielstand wird vorbereitet …</span>
          </div>
        </div>
      ) : null}
      {persistenceError || saveSyncError ? (
        <div className="foundation-persistence-banner transfer-callout is-warning" role="status">
          <strong>{persistenceError ?? saveSyncError}</strong>
        </div>
      ) : null}
      {/* Ganz oben und damit in JEDER Ansicht (auch Draft, der den Rest ersetzt): das Nachladen des Stands ist gescheitert. */}
      {foundationActionFeedback?.neuLaden ? (
        <div className="foundation-action-feedback is-toast is-warning" role="alert" data-testid="foundation-stand-veraltet">
          <div className="foundation-ai-preseason-copy">
            <strong>{foundationActionFeedback.title}</strong>
            <span className="muted">{foundationActionFeedback.detail}</span>
          </div>
          <button className="table-link-button" type="button" data-testid="foundation-neu-laden" onClick={() => window.location.reload()}>
            Neu laden
          </button>
        </div>
      ) : null}
      {/* „Neue Saison starten": Schritte sichtbar, auch nach Neuladen, solange die KI-Klubs rechnen. */}
      <SaisonstartFortschritt
        saveId={activeSaveId}
        seasonId={gameState.season.id}
        anstoss={aiPreseasonBusy}
        wochenErledigt={gameState.seasonState.kalender?.erledigtBis}
        onFertig={reloadAfterMarketRosterApply}
        onErneut={runAiPreseasonBackground}
        onSchritt={setSaisonstartSchritt}
      />
      {/* Die Assistentin als Einblendung (27.12.). Nicht im laufenden Spiel, im Draft und wo sie schon fest auf der Seite steht. */}
      {imBrowser && activeManagerTeamId && kannVerwaltenAktivesTeam && !readMeta.readOnly && !ligaDraftTor.aktiv && !ligaDraftTor.hinweis &&
      !startKalender && !zeigtWochenSeite && !OHNE_ASSISTENTIN.has(activeView) ? (
        <AssistentinEinblendung
          gameState={gameState}
          teamId={activeManagerTeamId}
          saveId={activeSaveId}
          roomContext={roomContext}
          ansicht={activeView}
          gesperrt={readMeta.source === "prisma"}
          onAnsicht={(ansicht) => setFoundationView(ansicht as FoundationView, setActiveView, { push: true })}
          onSpieler={(playerId) => openPlayerDrawerById(playerId)}
          onTeam={(teamId) => openTeamProfileById(teamId)}
          onGespeichert={() => foundationMarketV2ShellHostProps.loadSave(activeSaveId)}
        />
      ) : null}
      {ligaDraftTor.hinweis ? (
        // 19.11.: statt „Liga wird erstellt …“ der Draft-Hinweis — überall sichtbar, mit Rückweg und der Startwahl.
        <DraftHinweis
          saveId={activeSaveId}
          teamId={activeManagerTeamId ?? null}
          roomContext={roomContext}
          onOeffnen={ligaDraftTor.oeffnen}
          gameState={gameState}
          onSchritt={geheZuStartSchritt}
          ownerId={effectiveActiveOwnerId}
          onTeamSchritt={geheZuTeamSchritt}
          // Solange das Saison-Briefing offen ist, legt sich kein zweiter Dialog darueber (sonst ist „Später“ nicht klickbar, 23.12.).
          ohneDialog={seasonBriefingOpen || (Boolean(startStand) && (activeView === "prize" || activeView === "scoutingCenterV2"))}
          nurBalken={(activeView as string) === "playerProfile"}
        />
      ) : null}
      {(leagueSetupStatus === "in_progress" && ligaDraftTor.aktiv) || ligaDraftTor.hinweis ? null : leagueSetupStatus === "in_progress" ? (
        <div
          className="foundation-persistence-banner transfer-callout is-info"
          role="status"
          aria-live="polite"
          data-testid="foundation-league-setup-banner"
          data-league-setup-status="in_progress"
        >
          <strong>{draftImSpielstand ? "Draft wird geladen …" : "Liga wird erstellt … (KI-Teams werden befüllt)"}</strong>
          {/* GEMESSEN, nicht geschaetzt: „rund eine Minute" stand hier seit der ersten Fassung. Vier
              Raumstarts am 18.08. brauchten 126 s, 172 s und (mit dauernden Schreibvorgaengen
              nebenher) 317 s. Wer nach 60 Sekunden auf ein fertiges Feld schaut, haelt eine
              richtige Anzeige fuer einen Fehler. */}
          <span>
            {draftImSpielstand
              ? "Dein Draft liegt im Spielstand. Die Seite holt ihn, sobald der Server antwortet."
              : "Das dauert ein bis zwei Minuten. Du kannst schon andere Ansichten öffnen — wir aktualisieren automatisch."}
          </span>
          {/* CHRIS: „wobei seinen sponsor picken und einkaufen könnte man eigentlich ja schon".
              Stimmt — im Raum nachgemessen: `/api/sponsor/choose` und `/api/transfermarkt/buy`
              antworten waehrend des Drafts mit 200/success. Der Satz steht nur im Raum, weil nur
              dort gemessen wurde; im Solo-Fall behaupten wir es deshalb nicht. */}
          {roomContext ? (
            gameState.seasonState.ligaDraft?.saisonId !== gameState.season.id ||
            gameState.seasonState.ligaDraft.status !== "laeuft" ? (
              <span data-testid="foundation-league-setup-banner-schon-moeglich">
                Sponsor wählen und einkaufen geht bereits — beides wartet nicht auf die KI-Kader. Erst
                der Spieltag braucht sie.
              </span>
            ) : (
              // Liga-Draft im Einzelschritt (nur mit OLY_LIGA_DRAFT_MODUS=einzelschritt angelegt, Review #1619 A8): in
              // der geordneten Phase lehnt /api/transfermarkt/buy echte Kaeufe ab (`liga_draft_laeuft`) — der Satz
              // oben waere dann falsch. Ohne Liga-Draft (Schalter aus) bleibt er unveraendert.
              <span data-testid="foundation-league-setup-banner-liga-draft">
                Liga-Draft läuft — gekauft wird jetzt nur im Draft, Pick für Pick. Sponsor wählen geht bereits.
              </span>
            )
          ) : null}
        </div>
      ) : leagueSetupStatus === "failed" && !ligaDraftTor.aktiv && !ligaDraftTor.hinweis ? (
        // Bei laufendem Liga-Draft gibt es keinen „Erneut versuchen“: der Knopf liefe über /api/ai/picks-run und bekäme
        // 409 `liga_draft_laeuft`. Die Draft-Seite setzt den Draft stattdessen über `ki_hintergrund` fort.
        <div
          className="foundation-persistence-banner transfer-callout is-warning"
          role="alert"
          data-testid="foundation-league-setup-banner"
          data-league-setup-status="failed"
        >
          <strong>Liga-Setup fehlgeschlagen</strong>
          <span>
            {leagueSetupRetryError ?? "Die KI-Team-Kader konnten nicht automatisch befüllt werden."} Ohne KI-Kader kann Matchday 1 nicht gespielt werden.
          </span>
          <button
            className="secondary-button inline-button"
            type="button"
            data-testid="foundation-league-setup-retry-button"
            onClick={() => void retryLeagueSetup()}
            disabled={leagueSetupRetryBusy}
          >
            {leagueSetupRetryBusy ? "Wird erneut versucht …" : "Erneut versuchen"}
          </button>
        </div>
      ) : null}
      {arenaMatchdayResolveStatus === "in_progress" ? (
        <div
          className="foundation-persistence-banner transfer-callout is-info"
          role="status"
          aria-live="polite"
          data-testid="foundation-arena-matchday-resolve-banner"
          data-arena-matchday-resolve-status="in_progress"
        >
          <strong>Arena-Spieltag wird simuliert …</strong>
          <span>
            {/* FUND F6 (Plan docs/design/battle-arena-auto-run-anbindung-plan-16-10.md Abschnitt 3.3):
                hiess bis zur PPS-Duell-Bruecke (#1266) fest "Die Basketball-Duelle …", obwohl
                Basketball seither gar nicht mehr arena-gewertet ist (laeuft ueber die Bruecke) --
                generisch auf die arena-gewerteten Disziplinen dieses Spieltags statt auf eine. */}
            Die Arena-Duelle dieses Spieltags laufen gerade. Das dauert ein paar Sekunden bis unter
            einer Minute — wir aktualisieren automatisch, sobald das Ergebnis steht.
          </span>
        </div>
      ) : arenaMatchdayResolveStatus === "failed" ? (
        <div
          className="foundation-persistence-banner transfer-callout is-warning"
          role="alert"
          data-testid="foundation-arena-matchday-resolve-banner"
          data-arena-matchday-resolve-status="failed"
        >
          <strong>Arena-Spieltag fehlgeschlagen</strong>
          <span>Die Arena-Duelle dieses Spieltags konnten nicht simuliert werden. Bitte den Spieltag erneut simulieren.</span>
        </div>
      ) : null}
      <FoundationShell
        bandHinweis={
          readMeta.source === "sqlite" ? (
            <KiMittelrundeHinweis
              saveId={activeSaveId}
              gameState={gameState}
              onFertig={() => void foundationMarketV2ShellHostProps.loadSave(activeSaveId)}
            />
          ) : null
        }
        inhaltSchluessel={ligaDraftTor.aktiv ? "liga-draft" : null}
        activeView={activeView as FoundationViewId}
        attentionByViewId={foundationNavAttention}
        zahlByViewId={inboxSchienenZahl > 0 ? { inboxV2: inboxSchienenZahl } : undefined}
        onOpenStart={() => {
          navigateHomeTab("overview");
          setFoundationView("homeV2", setActiveView, { push: true });
        }}
        officeAktiv={activeView === "homeV2" && homeV2Tab === "office"}
        menueKurzinfo={() => {
          const kasse = kopfzeilenKasse({ gameState, selectedTeamId: selectedTeam?.teamId, activeOwnerId: effectiveActiveOwnerId, ausStandRow: selectedStandingRow?.cash ?? null });
          const teamId = eigenesKopfzeilenTeamId(gameState, selectedTeam?.teamId, effectiveActiveOwnerId);
          return baueMenueKurzinfo({ gameState, teamId, ungelesen: inboxSchienenZahl, kasseLabel: kasse != null ? formatNlCoins(kasse) : null });
        }}
        menueTastenAus={ligaDraftTor.aktiv}
        seasonLabel={canonicalSeasonLabel}
        matchdayDisplayLabel={currentMatchdayDisplayLabel}
        currentMatchday={gameState.season.currentMatchday}
        spieltageGesamt={gameState.season.matchdayIds?.length}
        saisonKopf={
          bestenKopf
            ? {
                klein: `Saison ${bestenKopf.saisonNr}${bestenKopf.spieltag != null ? ` · Spieltag ${bestenKopf.spieltag}` : ""}`,
                gross: `Woche ${bestenKopf.woche} / ${bestenKopf.wochen.length}`,
                striche: bestenKopf.wochen.map((w) => `${w.pause ? "is-pause " : ""}${w.nr < bestenKopf.woche ? "is-gespielt" : w.nr === bestenKopf.woche ? "is-jetzt" : ""}`),
              }
            : wochenKopf ?? startKalender?.saisonKopf ?? pausenKopf
        }
        onNavigate={(view) => {
          if (view === "prize") {
            openPrizeFinanceView();
            return;
          }
          // 23.12.: während des Drafts führt „Scouting“ zur Scout-Mappe statt wieder nur auf die Draft-Seite; „Zum Draft“ oben bringt zurück.
          if (view === "scoutingCenterV2" && ligaDraftTor.aktiv && scoutKraftAktivFuer(gameState)) ligaDraftTor.schliessen();
          setFoundationView(view as FoundationView, setActiveView, { push: true });
        }}
        onPrefetchView={prefetchFoundationPanel}
        isPending={isPending}
        activities={foundationActivities}
        breadcrumb={newLookBreadcrumb}
        /* D1: dieselbe Quelle wie der Breadcrumb — der Ansichtsname wird nicht zweimal
           bestimmt, nur zweimal verwendet (sichtbar als Krume, semantisch als h1). */
        viewTitle={newLookBreadcrumbData?.view ?? null}
        teamPicker={activeTeamPickerNode}
        nurAnsicht={readOnlyBannerMessage ? String(readOnlyBannerMessage) : null}
        takt={(() => {
          const quelle = waehleTaktQuelle({
            draftSeiteOffen: ligaDraftTor.aktiv,
            draftMeldetTakt: draftTakt != null,
            draftHinweis: ligaDraftTor.hinweis,
            einsatzlisteAnsicht: activeView === "lineup" || activeView === "lineupV2",
            einsatzlisteMeldetAbgabe: einsatzlisteAbgabe != null,
            arenaAnsicht: activeView === "matchdayArena",
            arenaMeldetTakt: arenaTakt != null,
          });
          // Die KI-Klubs der neuen Saison sind noch am Zug: „Weiter" (Knopf und Leertaste) wartet und nennt den Schritt.
          if (saisonstartSchritt) {
            return { label: saisonstartSchritt, title: "Die KI-Klubs stellen ihre Kader auf", statusClass: "is-blocked", onClick: () => {}, busy: true, gesperrt: true };
          }
          if (wochenKopf) {
            const { takt } = wochenKopf;
            return { label: takt.label, title: takt.title, statusClass: takt.gesperrt ? "is-blocked" : "is-ready", onClick: takt.onClick, busy: takt.busy, gesperrt: takt.gesperrt, statusText: takt.status };
          }
          if (anderesTeamWeiter && anderesStartTeam) {
            // Der Knopf schreibt selbst „Weiter“ davor.
            return { ...anderesTeamWeiter, label: `${anderesStartTeam.kuerzel} ${SCHRITT_NAME[anderesStartTeam.fehlt[0]!]}`, title: eigeneOffenText(startOffenStand), statusClass: "is-ready" };
          }
          if (torTakt) return torTakt;
          // „Die Besten“: ein Knopf, er führt nach Hause (Mockup saison-26-12). Die Leertaste nimmt denselben Weg.
          if (bestenKopf) {
            return { label: "zur Startseite", title: "Der Spieltag ist gewertet, weiter zur Startseite", statusClass: "is-ready", onClick: bestenKopf.onWeiter };
          }
          if (quelle === "draft" && draftTakt) {
            return { label: draftTakt.label, title: draftTakt.title, statusClass: draftTakt.statusClass, onClick: draftTakt.onClick };
          }
          if (quelle === "draft-hinweis" && (startStand?.vorstandOffen || startStand?.sponsorOffen)) {
            const schritt = startStand.vorstandOffen ? "vorstand" : "sponsor";
            return { label: schritt === "vorstand" ? "Zum Vorstand" : "Sponsor wählen", title: "Kommt vor dem Draft", statusClass: "is-ready", onClick: () => geheZuStartSchritt(schritt) };
          }
          if (quelle === "draft-hinweis" && startErledigt && activeView !== "scoutingCenterV2" && startScoutingGesehen !== startSchluessel) {
            return { label: "Zum Scouting", title: "Kommt vor dem Draft", statusClass: "is-ready", onClick: () => geheZuStartSchritt("scouting") };
          }
          if (quelle === "draft-hinweis") {
            return { label: "Zum Draft", title: "Der Draft wartet auf dich", statusClass: "is-ready", onClick: startErledigt ? () => geheZuStartSchritt("draft") : ligaDraftTor.oeffnen };
          }
          if (quelle === "einsatzliste" && einsatzlisteAbgabe) {
            return { label: einsatzlisteAbgabe.label, title: einsatzlisteAbgabe.title, statusClass: einsatzlisteAbgabe.statusClass, onClick: einsatzlisteAbgabe.onClick, busy: einsatzlisteAbgabe.busy, plan: taktPlan };
          }
          if (quelle === "arena-vorspiel" && arenaTakt) {
            return { label: arenaTakt.label, title: arenaTakt.title, statusClass: arenaTakt.statusClass, onClick: arenaTakt.onClick, busy: arenaTakt.busy, plan: taktPlan };
          }
          // Startseite mit Kalender: erst die Karten, dann der nächste Schritt; liegengelassene Meldungen halten ihn nicht auf.
          if (startKalender?.takt) {
            const { zuKarten, ...knopf } = startKalender.takt;
            return { ...knopf, plan: zuKarten ? { ...taktPlan, kritisch: [] } : taktPlan, istGlobal: !zuKarten };
          }
          // Außerhalb der Startseite führt „Weiter“ während einer Woche ohne Spiel dorthin zurück, nicht am Block vorbei.
          if (wochenSeite) {
            const phase = WOCHEN_PHASE_NAME[wochenSeite.halt.woche.art === "spieltag" ? "preseason" : wochenSeite.halt.woche.art];
            return {
              label: `Zur ${phase}`,
              title: "Diese Woche ist noch nicht abgeschlossen",
              statusClass: "is-ready",
              onClick: () => {
                navigateHomeTab("overview");
                setFoundationView("homeV2", setActiveView, { push: true });
              },
            };
          }
          return { label: globalNextLabel, title: globalNextTitle, statusClass: globalNextStatusClass, onClick: triggerGlobalNext, plan: taktPlan, gesperrt: globalNextDisabled, istGlobal: true };
        })()}
        onSearch={() => setShowCommandPalette(true)}
        kasseLabel={(() => {
          const kasse = kopfzeilenKasse({ gameState, selectedTeamId: selectedTeam?.teamId, activeOwnerId: effectiveActiveOwnerId, ausStandRow: selectedStandingRow?.cash ?? null });
          return kasse != null ? formatNlCoins(kasse) : null;
        })()}
        kopfKennzahlen={(() => {
          // ALLGEMEINE Kennzahlen der ersten Zeile (Chris 21.12.): immer das Team, das der angemeldete Manager steuert.
          const eigenesId = eigenesKopfzeilenTeamId(gameState, selectedTeam?.teamId, effectiveActiveOwnerId);
          if (!eigenesId) return null;
          const kasse = kopfzeilenKasse({ gameState, selectedTeamId: selectedTeam?.teamId, activeOwnerId: effectiveActiveOwnerId, ausStandRow: selectedStandingRow?.cash ?? null });
          return (
            <>
              <FoundationKopfKennzahlen
                gameState={gameState}
                teamId={eigenesId}
                playerRatingsById={kopfRatingsById}
                kasseLabel={kasse != null ? formatNlCoins(kasse) : null}
                onOpenFinanzen={() => setFoundationView("finances", setActiveView, { push: true })}
                onOpenRanks={() => {
                  merkeRanksEinsprung({ sicht: "spieler" });
                  setFoundationView("ranks", setActiveView, { push: true });
                }}
                onOpenAlleTeams={(key, richtung) => {
                  merkeTeamLigaEinsprung({ key, richtung });
                  setFoundationView("teams", setActiveView, { push: true });
                  foundationTeamsViewHostProps.setSelectedTeamDetailTab?.("liga");
                  syncFoundationViewInUrl("teams", "liga");
                }}
              />
              <FoundationKopfLage
                gameState={gameState}
                teamId={eigenesId}
                saveId={activeSaveId}
                playerRatingsById={kopfRatingsById}
                onOpenSaisonstand={() => setFoundationView("seasonV2", setActiveView, { push: true })}
                onOpenTeam={(teamId) => openTeamProfileById(teamId)}
                onOpenKader={() => setFoundationView("teams", setActiveView, { push: true })}
              />
            </>
          );
        })()}
        onOpenSeason={() => setFoundationView("diszis", setActiveView, { push: true })}
        teamName={selectedTeam?.name ?? null}
        teamCrest={
          selectedTeam ? (
            <OptimizedMediaImage
              className="foundation-rail-wappen-bild"
              src={getTeamLogoModel(selectedTeam).src}
              alt={`${selectedTeam.name} Wappen`}
              loading="eager"
              fallbackLabel={selectedTeam.shortCode}
              fallback={<span className="foundation-rail-wappen-bild team-logo-placeholder">{selectedTeam.shortCode}</span>}
            />
          ) : null
        }
        onOpenOffice={() => navigateHomeTab("office")}
        meldungen={homeV2InboxItems}
        onOpenMeldungen={() => setFoundationView("inboxV2", setActiveView, { push: true })}
        subNavUnten={
          // Der Pfad „Markt / Vertragsangebot“ lag neben den Kennzahlen auf der Cash-Kachel (Rundgang 3, W7): er bekommt seine eigene Zeile.
          activeView === "marketV2" ||
          activeView === "playerProfile" ||
          activeView === "seasonArchive" || activeView === "erinnerungsfotos" || activeView === "historyV2" || activeView === "history" || activeView === "allTimeTable" || activeView === "recordsLegends"
        }
        subNav={
          activeView === "marketV2" ? (
            // Eine Reiterzeile (Chris): Markt/Verkauf/Verträge/Vorgemerkt wohnen im Seiten-Slot (TransfermarktModern);
            // die Shell zeigt nur dann einen Pfad, wenn ein Angebots- oder Verkaufsfenster offen ist.
            foundationPanel === "offer" || foundationPanel === "sell" ? (
            <FoundationSubNav
              className="foundation-shell-subnav"
              items={[
                { id: "browse", label: "Markt" },
                ...(foundationPanel === "offer" ? [{ id: "offer", label: "Vertragsangebot" }] : []),
                ...(foundationPanel === "sell" ? [{ id: "sell", label: "Verkauf" }] : []),
              ]}
              activeId={
                foundationPanel === "offer" ? "offer" : foundationPanel === "sell" ? "sell" : "browse"
              }
              onSelect={(id) => {
                if (id === "browse") {
                  closeFoundationDrilldownPanel();
                }
              }}
            />
            ) : null
          ) : activeView === "homeV2" && !officeKopf ? (
            <FoundationSubNav
              className="foundation-shell-subnav"
              items={[
                { id: "overview", label: "Übersicht" },
                { id: "office", label: "Office" },
              ]}
              activeId={homeV2Tab}
              onSelect={(id) => navigateHomeTab(id === "office" ? "office" : "overview")}
            />
          ) : /* S5/S5 (Audit Spieltag): die Sidebar-Kopie "Datenansicht"/"Manager"
                 kontrollierte hier nichts — `viewMode`/`onViewModeChange` wurden
                 zwar bis in SeasonStandingsV2Client.tsx durchgereicht, aber nie
                 gelesen. Der SICHTBARE Umschalter war "Daten"/"Board"/"Vereine"
                 IM Panel (SeasonStandingsNewLook.tsx, eigener localStorage-
                 Zustand) — zwei Tab-Ebenen, von denen nur eine echt etwas tat.
                 Klick auf "Manager" hier änderte sichtbar gar nichts (Befund).
                 Statt beide Ebenen zu synchronisieren (Race-Risiko zwischen zwei
                 Zustandsquellen für dieselbe Frage), fällt die tote Ebene weg —
                 "Vereine" im Panel selbst zeigt exakt denselben Manager-Inhalt. */
          activeView === "playerProfile" ? (
            <FoundationSubNav
              className="foundation-shell-subnav"
              items={sichtbareProfilReiter(
                Boolean(gameState?.seasonState?.spielerBeziehungen),
                gameState ? persoenlichkeitsRegelFuer(gameState) === "neu" : false,
                scoutBerichtReiterFuer(gameState, activeManagerTeamId, playerProfileData?.playerId),
              ).map((tab) => ({ id: tab.id, label: tab.label }))}
              activeId={playerProfileTab === "report" && !scoutBerichtReiterFuer(gameState, activeManagerTeamId, playerProfileData?.playerId) ? "overview" : playerProfileTab}
              onSelect={(id) => {
                merkeSprung(null);
                setPlayerProfileTab(id as PlayerProfileTabId);
                if (playerProfileData) {
                  syncFoundationViewInUrl("playerProfile", id, playerProfileData.playerId);
                }
              }}
            />
          ) : activeView === "seasonArchive" || activeView === "erinnerungsfotos" || activeView === "historyV2" || activeView === "history" || activeView === "allTimeTable" || activeView === "recordsLegends" ? (
            // Historie (Mockup 18.11.): drei Reiter im Regieband statt zwei Schienenpunkten unter Markt und Team.
            <FoundationSubNav
              className="foundation-shell-subnav"
              items={HISTORIE_REITER.map(({ id, label }) => ({ id, label }))}
              activeId={activeView === "erinnerungsfotos" ? "fotos" : activeView === "seasonArchive" ? "archiv" : activeView === "allTimeTable" ? "ewig" : activeView === "recordsLegends" ? "rekorde" : "transfers"}
              onSelect={(id) =>
                setFoundationView(
                  id === "ewig" ? "allTimeTable" : id === "rekorde" ? "recordsLegends" : id === "transfers" ? "historyV2" : id === "fotos" ? "erinnerungsfotos" : "seasonArchive",
                  setActiveView,
                  { push: true },
                )
              }
            />
          ) : activeView === "lineup" || activeView === "lineupV2" ? (
            <FoundationSubNav
              className="foundation-shell-subnav"
              items={TAKTIK_REITER}
              activeId={lineupDraftBoardView}
              onSelect={(id) => {
                const nextView = id === "formBilanz" ? "formBilanz" : "lineup";
                setLineupDraftBoardView(nextView);
                syncFoundationViewInUrl("lineup", nextView === "formBilanz" ? "formbilanz" : "lineup", null, { push: true });
              }}
            />
          ) : activeView === "inboxV2" ? (
            // EIN Filtersystem (Audit I1): Die äußeren Kategorie-Reiter sind weg — sie
            // konkurrierten mit den Pills in der Inbox selbst und boten Kategorien an
            // („Warnungen", „Finanzen"), die als leere „Alles erledigt"-Seiten neben
            // „11 offen" endeten (Audit I2). Gefiltert wird nur noch in der Inbox.
            null
          ) : activeView === "scoutingCenterV2" ? (
            // S3 (Audit „markt"): der separate "Empfehlungen"-Reiter bestand am Saisonstart aus
            // einer einzigen Karte plus Erklärtext — in die Übersicht gefaltet
            // (ScoutingModern rendert den Inhalt jetzt unter "overview"; ein alter
            // `?tab=recommended`-Deep-Link fällt dort weiterhin auf denselben Inhalt zurück).
            // Mit Scout-Kraft stehen alle Reiter des Scoutings in EINER Zeile auf der Seite selbst.
            scoutKraftAktivFuer(gameState) ? null : (
            <FoundationSubNav
              tasten
              className="foundation-shell-subnav"
              items={scoutingReiterFuer(gameState)}
              activeId={scoutKraftAktivFuer(gameState) && scoutingCenterTab !== "merkliste" ? "overview" : scoutingCenterTab}
              onSelect={(id) => {
                setScoutingCenterTab(id as typeof scoutingCenterTab);
                syncFoundationViewInUrl("scoutingCenterV2", id, null, { push: true });
              }}
            />
            )
          ) : activeView === "trainingCompact" ? (
            // Steuerung/Forecast-Subnav entfernt (Audit TR4): „Forecast" war kein eigener
            // Inhalt, sondern nur ein Scroll-Anker auf die Entwicklungsfilter derselben
            // Seite — zwei Reiter, die dieselbe Kartenwand zeigten. Seit der Steuer-Tabelle
            // (Paket T5) stehen Steuerung UND Forecast in einer Tabelle; ein Umschalter,
            // der nichts umschaltet, verspricht nur einen Unterschied, den es nicht gibt.
            null
          ) : activeView === "prize" ? (
            // LEGACY: Der "Preisgeld"-Untertab ist entfernt — Preisgeld wird nicht
            // mehr ausgezahlt/genutzt. Es gibt nur noch Sponsoren, daher kein
            // Sponsoren/Preisgeld-Umschalter mehr (die View rendert direkt die
            // Sponsoren-Seite über den Default `prizeFinanceTab === "sponsors"`).
            null
          ) : activeView === "teams" && selectedTeam ? (
            // Team-Seite (28.11.): die Reiter Kader · Depth Chart · Verträge · Transfers · Profil stehen im Kopf der Seite selbst (TeamModern).
            null
          ) : activeView === "trainingV2" || activeView === "facilitiesOverviewV2" ? (
            foundationPanel === "facility" && foundationFacilityTarget ? (
              <FoundationSubNav
                className="foundation-shell-subnav"
                items={[
                  { id: "overview", label: "Gebäude" },
                  {
                    id: "facility",
                    label:
                      foundationFacilityTarget.action === "maintenance"
                        ? "Wartung"
                        : foundationFacilityTarget.action === "downgrade"
                          ? "Downgrade"
                          : "Upgrade",
                  },
                ]}
                activeId="facility"
                onSelect={(id) => {
                  if (id === "overview") {
                    closeFacilityPanel();
                  }
                }}
              />
            ) : null
          ) : null
        }
        headerActions={
          <>
            <TutorialHost
              gameState={gameState}
              activeView={activeView}
              activeManagerTeamId={activeManagerTeamId}
              readOnly={Boolean(readMeta.readOnly) || readMeta.source === "prisma"}
              onAktion={props.schreibeTutorialAktion}
            />
            {screenPrimaryAction ? (
              <button
                className={`secondary-button foundation-screen-action-button${screenPrimaryAction.disabled ? " is-disabled" : ""}`}
                type="button"
                aria-label={`Hauptaktion dieser Ansicht: ${screenPrimaryAction.buttonLabel}`}
                onClick={screenPrimaryAction.onClick}
                disabled={screenPrimaryAction.disabled}
                title={
                  [screenPrimaryAction.title, screenPrimaryAction.detail, screenPrimaryAction.disabledReason]
                    .filter(Boolean)
                    .join(" · ") || screenPrimaryAction.buttonLabel
                }
              >
                {screenPrimaryAction.buttonLabel}
              </button>
            ) : null}
          </>
        }
      >

      {geldImTor && activeManagerTeamId ? (
        <>
          <StartZielLeiste gameState={gameState} teamId={activeManagerTeamId} aktiv="geld" weiter={{ label: "Weiter zum Vorstand", onClick: merkeGeldGesehen }} />
          <LigaGeldAnsicht gameState={gameState} teamId={activeManagerTeamId} />
        </>
      ) : budgetGespraechImTor && activeManagerTeamId ? (
        <>
          <StartZielLeiste gameState={gameState} teamId={activeManagerTeamId} aktiv="vorstand" />
          <BudgetGespraech
            gameState={gameState}
            saveId={activeSaveId}
            teamId={activeManagerTeamId}
            onAktion={vorstandBudgetAktion}
            kannSchreiben={kannVerwaltenAktivesTeam}
            imTor
            wartetAuf={startStand?.sponsorOffen || scoutingFolgt ? [] : budgetWartetAuf}
            fertigLabel={startStand?.sponsorOffen ? "Weiter zum Sponsor" : scoutingFolgt ? "Weiter zum Scouting" : undefined}
            onFertig={budgetTorFertig}
          />
        </>
      ) : ligaDraftTor.aktiv && startStand?.sponsorOffen ? (
        <StartZielLeiste gameState={gameState} teamId={activeManagerTeamId} aktiv="sponsor" weiter={{ label: "Sponsor wählen", onClick: () => geheZuStartSchritt("sponsor") }} />
      ) : ligaDraftTor.aktiv ? (
        <LigaDraftSeite
          hostProps={foundationMarketV2ShellHostProps}
          // Gastgeber = Solo oder eigener Sitz mit Rolle „host“; unbekannte Rolle (Schnappschuss fehlt) zeigt den
          // Abbrechen-Knopf nicht — die Route lehnt Nicht-Gastgeber ohnehin ab.
          istGastgeber={!roomContext || findOwnRoomParticipant(roomLiveState, roomContext.participantId)?.role === "host"}
          setupFehlgeschlagen={leagueSetupStatus === "failed"}
          onTakt={setDraftTakt}
          startSperre={
            anderesTeamWeiter
              ? { text: eigeneOffenText(startOffenStand), weiter: anderesTeamWeiter }
              : startOffenStand.fremde.length > 0 && startOffenStand.eigene.length === 0
                ? { text: wartetAufText(startOffenStand), weiter: null }
                : null
          }
          onZumOffice={() => {
            ligaDraftTor.schliessen();
            navigateHomeTab("office");
          }}
          onWeiter={() => void draftAbschliessen(sponsorNachDraftOffen ? "sponsor" : null)}
          onWeiterZumMarkt={() => void draftAbschliessen(null)}
          weiterLabel="Weiter zu den Rängen"
          // 24.12. (Chris): wer während des Drafts im Office war, landete danach ungefragt wieder dort im Gespräch mit dem Vorstand.
          onZurUebersicht={() => void draftAbschliessen("raenge")}
        />
      ) : (
      <>
      {foundationSecondaryViews.some((view) => view.id === activeView) ? (
        <div className="foundation-utility-strip">
          <span className="pill foundation-utility-label">Technische Ansicht</span>
          {foundationSecondaryViews.map((view) => (
            <button
              key={view.id}
              className={`pill foundation-tab foundation-tab-secondary${activeView === view.id ? " is-active" : ""}`}
              type="button"
              title={view.tooltip}
              onClick={() => setFoundationView(view.id, setActiveView)}
            >
              {view.label}
            </button>
          ))}
          <button className="secondary-button inline-button" type="button" onClick={() => setFoundationView("admin", setActiveView)}>
            Zu Admin
          </button>
        </div>
      ) : null}

      {showFlowCoach ? (
      <section className="foundation-flow-coach" aria-label="Aktueller Gameplay-Flow">
        <div>
          <span>{activeFlowCoach.kicker}</span>
          <strong>{activeFlowCoach.title}</strong>
          <small>{activeFlowCoach.detail}</small>
          <div className="foundation-flow-coach-progress" aria-label={`${activeFlowCoach.progressLabel} ${activeFlowCoach.progressPct} Prozent`}>
            <span>{activeFlowCoach.progressLabel}</span>
            <div>
              <i style={{ width: `${activeFlowCoach.progressPct}%` }} />
            </div>
          </div>
        </div>
        <div className="foundation-flow-coach-right">
          <div className="foundation-flow-coach-terms" aria-label="Erklaerte Begriffe">
            {activeFlowCoach.terms.map((term: string) => (
              <GameTerm key={`flow-term-${activeView}-${term}`} term={term} />
            ))}
          </div>
          <div className="foundation-flow-coach-actions" aria-label="Direkte Flow-Aktionen">
            {activeFlowCoach.actions.map((action: FoundationFlowCoachAction) => (
              <button
                key={`flow-action-${activeView}-${action.targetView}-${action.label}`}
                className={`foundation-flow-coach-action${action.tone === "primary" ? " is-primary" : ""}`}
                type="button"
                onClick={() => openFoundationViewCommand(action.targetView)}
                title={action.detail}
              >
                <span>{action.label}</span>
                <small>{action.detail}</small>
                <b aria-hidden="true">›</b>
              </button>
            ))}
          </div>
        </div>
        <div className="foundation-flow-coach-cta">
          <span className="foundation-flow-coach-mode" title="Schwere Tabellen und Zusatzpanels werden erst beim Oeffnen vorbereitet.">
            Schnellmodus
          </span>
          {/* Der "Weiter"-Header-Button ist die einzige kanonische Next-Action
              (Leertaste). Das Label hier wäre reine Dopplung — nur der
              Loop-Stepper darunter bleibt zur Orientierung. */}
          <span className="foundation-flow-coach-shortcut">{activeFlowCoach.shortcut}</span>
        </div>
        <div className="foundation-flow-loop" aria-label="Gameplay Loop">
          {foundationFlowLoopStages.map((stage: FoundationFlowLoopStage, index: number) => (
            <button
              key={`foundation-flow-loop-${stage.id}`}
              className={`foundation-flow-loop-step${index === activeFlowLoopIndex ? " is-active" : ""}${index < activeFlowLoopIndex ? " is-done" : ""}`}
              type="button"
              onClick={() => openFoundationViewCommand(stage.targetView)}
              title={stage.detail}
            >
              <span>{index + 1}</span>
              <strong>{stage.label}</strong>
              <small>{stage.detail} · Alt+{index + 1}</small>
            </button>
          ))}
        </div>
      </section>
      ) : null}

      {showCompactFlowCoach ? (
        <section className="foundation-flow-coach foundation-flow-coach-compact" aria-label="Gameplay-Flow kompakt">
          <div className="foundation-flow-coach-compact-copy">
            <span>{activeFlowCoach.kicker}</span>
            <strong>{activeFlowCoach.title}</strong>
            <small>{activeFlowCoach.detail}</small>
          </div>
          <div className="foundation-flow-coach-right">
            <div className="foundation-flow-coach-terms" aria-label="Erklärte Begriffe">
              {activeFlowCoach.terms.map((term: string) => (
                <GameTerm key={`compact-flow-term-${activeView}-${term}`} term={term} />
              ))}
            </div>
            <div className="foundation-flow-coach-actions" aria-label="Direkte Flow-Aktionen">
              {activeFlowCoach.actions.map((action: FoundationFlowCoachAction) => (
                <button
                  key={`compact-flow-action-${activeView}-${action.targetView}-${action.label}`}
                  className={`foundation-flow-coach-action${action.tone === "primary" ? " is-primary" : ""}`}
                  type="button"
                  onClick={() => openFoundationViewCommand(action.targetView)}
                  title={action.detail}
                >
                  <span>{action.label}</span>
                  <small>{action.detail}</small>
                  <b aria-hidden="true">›</b>
                </button>
              ))}
            </div>
          </div>
          <div className="foundation-flow-coach-cta">
            <span className="foundation-flow-coach-shortcut">{activeFlowCoach.shortcut}</span>
            <small className="muted" title={globalNextTitle}>
              Nächster Schritt: {globalNextLabel}
            </small>
          </div>
          <div className="foundation-flow-loop foundation-flow-loop-compact" aria-label="Gameplay Loop">
            {foundationFlowLoopStages.map((stage: FoundationFlowLoopStage, index: number) => (
              <button
                key={`compact-foundation-flow-loop-${stage.id}`}
                className={`foundation-flow-loop-step${index === activeFlowLoopIndex ? " is-active" : ""}${index < activeFlowLoopIndex ? " is-done" : ""}`}
                type="button"
                onClick={() => openFoundationViewCommand(stage.targetView)}
                title={stage.detail}
              >
                <span>{index + 1}</span>
                <strong>{stage.label}</strong>
                <small>{stage.detail}</small>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {showCommandPalette ? (
        <div
          className="foundation-command-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeCommandPalette();
            }
          }}
        >
          <section className="foundation-command-palette" role="dialog" aria-modal="true" aria-label="Suche">
            <div className="foundation-command-search">
              <span className="foundation-command-kicker">Suche</span>
              <input
                ref={commandSearchInputRef}
                className="input"
                type="search"
                value={commandSearch}
                onChange={(event) => setCommandSearch(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && visibleFoundationCommandItems[0]) {
                    event.preventDefault();
                    runFoundationCommand(visibleFoundationCommandItems[0]);
                  }
                }}
                placeholder="Seite, Reiter, Spieler, Klub oder Begriff suchen"
              />
            </div>
            <div className="foundation-command-list">
              {visibleFoundationCommandItems.map((command: FoundationCommandItem) => (
                <button
                  key={command.id}
                  className={`foundation-command-item${command.tone ? ` is-${command.tone}` : ""}`}
                  type="button"
                  onClick={() => runFoundationCommand(command)}
                >
                  <span className="foundation-command-section">{command.schild ?? command.section}</span>
                  <span className="foundation-command-copy">
                    <strong>{command.label}</strong>
                    <small>{command.detail}</small>
                  </span>
                </button>
              ))}
              {visibleFoundationCommandItems.length === 0 ? (
                <div className="foundation-command-empty">
                  <strong>Kein Treffer</strong>
                  <span>Suchbegriff kürzen oder über das Menü gehen.</span>
                </div>
              ) : null}
            </div>
          </section>
        </div>
      ) : null}

      {seasonBriefingOpen ? (
        <SaisonInfoModern
          saisonName={gameState.season.name}
          bereit={seasonBriefingScheduleReady}
          faktor={seasonBriefingData.currentFactor}
          spieltage={seasonBriefingData.scheduleCount}
          teamAchsen={seasonBriefingTeamAxes}
          teamName={selectedTeam?.name ?? selectedTeam?.shortCode ?? null}
          cash={formatTransfermarktCurrency(seasonBriefingTeamCash)}
          plan={seasonBriefingData.firstMatchdays}
          grosse={seasonBriefingData.bigDisciplines}
          doppelungen={seasonBriefingData.sameColorMatchdays}
          kuenftigeFaktoren={seasonBriefingData.futureFactors}
          kategorieLabel={formatDisciplineCategoryLabel}
          zahl={formatLocalePoints}
          onSpaeter={() => closeSeasonBriefing(false)}
          onDiszis={() => {
            closeSeasonBriefing(false);
            setFoundationView("diszis", setActiveView);
          }}
          onErledigt={saisonEinstiegErledigt}
        />
      ) : null}

      {/* Slim status line only — Save-Name + "AKTIVES TEAM" leben jetzt kompakt
          in der Sidebar (siehe activeTeamPickerNode oben). data-testid bleibt
          erhalten, weil Screenshots/Smoke-Skripte darauf warten. */}
      <section className={`foundation-context-banner${isSaveBusy ? " is-loading" : ""}${showCompactHeader ? " is-compact" : ""}`} data-testid="foundation-context-banner">
        {/* Save-Chip (roher Save-ID-Aufklappmenü) entfernt — Save-Name, Season
            und Spieltag leben bereits kompakt in der Sidebar; der abgeschnittene
            "new-game…"-String oben stiftete nur Verwirrung. */}
        <div className="foundation-context-main" data-testid="foundation-save-compact-menu" />
        {roomContext ? (
          (() => {
            // Kompakter Room-Chip statt großem zentralem Banner: die schlanke
            // Pill-Zeile lebt am rechten Rand des Kontext-Banners. Room-Code +
            // "Zur Room-Ansicht" bleiben sichtbar, die Save-ID bleibt im
            // title-Tooltip (Hover), damit sie keine Höhe frisst. Der
            // Flow-Schritt/Weiter-Knopf steht NICHT mehr im Tooltip — die
            // `FoundationRoomFlowBar` unten zeigt den Stand des Spieltags sichtbar an;
            // zwei Stellen mit derselben Wahrheit (eine davon nur im
            // Hover-Text) wären nur eine Quelle für Drift gewesen.
            //
            // BEFUND (Auftrag): `roomActivityNotice` stand hier bis eben NUR im title-Attribut,
            // also unsichtbar ohne Hover — eine Aktion des Mitspielers (Transfer, Lineup, Spieltag)
            // ging damit praktisch spurlos an einem vorbei. Die Notiz steht jetzt zusaetzlich als
            // eigene sichtbare Zeile.
            // Entdoppelt (Paket B): dieselbe Suche stand hier vorher direkt inline und ein zweites
            // Mal am Host-Vorbehalt des Saisonwechsel-Gates — siehe Kommentar an
            // `findOwnRoomParticipant` (lib/room/online-room-model.ts).
            const roomIdentity = findOwnRoomParticipant(roomLiveState, roomContext.participantId);
            return (
              <>
                <div
                  className="foundation-room-chip"
                  data-testid="foundation-room-context-banner"
                  title={`Multiplayer-Room · Raum ${roomContext.roomCode} · Save ${formatShortSaveId(roomContext.saveId)}`}
                >
                  <span className="pill foundation-room-chip-code">
                    <span aria-hidden="true">👥</span> Raum {roomContext.roomCode}
                  </span>
                  {roomIdentity ? (
                    <span className="pill foundation-room-chip-participant" data-testid="foundation-room-participant-identity">
                      {roomIdentity.displayName}
                    </span>
                  ) : null}
                  <a className="secondary-button inline-button foundation-room-chip-link" href={`/room/${roomContext.roomCode}`}>
                    Zum Raum
                  </a>
                </div>
                {roomActivityNotice && activeView !== "matchdayArena" && activeView !== "battleArena" ? (
                  <div
                    className="foundation-action-feedback is-toast is-info foundation-room-activity-notice"
                    role="status"
                    aria-live="polite"
                    data-testid="foundation-room-activity-notice"
                  >
                    <div className="foundation-ai-preseason-copy">
                      <span className="eyebrow">Mitspieler-Aktion</span>
                      <strong>{roomActivityNotice.title}</strong>
                      <span className="muted">{roomActivityNotice.detail}</span>
                    </div>
                    <button
                      className="table-link-button"
                      type="button"
                      onClick={() => setRoomActivityNotice(null)}
                    >
                      ausblenden
                    </button>
                  </div>
                ) : null}
              </>
            );
          })()
        ) : null}
        {/* Laufende Langlaeufer benennen, solange sie laufen.
            Das Aktions-Feedback darunter meldet erst das ERGEBNIS und blendet sich nach
            6 Sekunden aus — fuer einen Lauf, der laenger dauert als das, taugt es nicht.
            Der Saisonende-Schritt rechnet die Spielerentwicklung fuer alle Teams und
            braucht dafuer echte Sekunden; ohne Ansage sieht das aus, als haenge das Spiel.
            Diese Zeile haengt am Busy-Schluessel und steht damit exakt so lange wie die
            Arbeit — kein Timer, der zu frueh oder zu spaet abraeumt. */}
        {FOUNDATION_BUSY_NOTICES[cockpitBusyKey ?? ""] ? (
          <div
            className="foundation-action-feedback is-toast is-info"
            role="status"
            aria-live="polite"
            data-testid="foundation-busy-notice"
            data-busy-key={cockpitBusyKey}
          >
            <div className="foundation-ai-preseason-copy">
              <span className="eyebrow">Läuft gerade</span>
              <strong>{FOUNDATION_BUSY_NOTICES[cockpitBusyKey ?? ""]!.title}</strong>
              <span className="muted">{FOUNDATION_BUSY_NOTICES[cockpitBusyKey ?? ""]!.detail}</span>
            </div>
          </div>
        ) : null}
        {freigabeFrage ? (
          <Rueckfrage
            titel={`${freigabeFrage.name} freigeben?`}
            text={freigabeFrage.text.replace(`${freigabeFrage.name} freigeben? `, "")}
            jaText="Freigeben"
            onJa={() => freigabeFrage.antworte(true)}
            onNein={() => freigabeFrage.antworte(false)}
          />
        ) : null}
        {foundationActionFeedback && !foundationActionFeedback.neuLaden ? (
          <div
            className={`foundation-action-feedback is-toast is-${foundationActionFeedback.tone}`}
            role="status"
            aria-live="polite"
            data-testid="foundation-action-feedback"
          >
            <div className="foundation-ai-preseason-copy">
              <span className="eyebrow">Aktion</span>
              <strong>{foundationActionFeedback.title}</strong>
              <span className="muted">{foundationActionFeedback.detail}</span>
            </div>
            <button className="table-link-button" type="button" onClick={() => setFoundationActionFeedback(null)}>
              ausblenden
            </button>
          </div>
        ) : null}
        <div className="foundation-context-chips" aria-label="Spielstand- und Saisonkontext">
          <span className="pill foundation-context-tag">{resolveScenarioMetaLabel(activeContextMeta)}</span>
          <span className="pill">{formatScenarioTypeLabel(activeContextMeta?.scenarioType)}</span>
          {readMeta.readOnly ? (
            <span className="pill foundation-source-pill is-readonly">{activeViewSourceBadge}</span>
          ) : null}
          {activeContextStatusChips.map((chip: ContextStatusChip) => (
            <span
              key={chip.label}
              className={`transfer-status-pill${chip.warning ? " is-warning" : chip.ready ? " is-ready" : ""}`}
            >
              {chip.label}
            </span>
          ))}
        </div>
      </section>

      {/* In der Arena haengt nichts ueber dem Bild (23.12.): dort zeigt die Arena selbst, wer bereit ist. */}
      <ZuschauVorhang roomCode={roomContext?.roomCode ?? null} inArena={activeView === "matchdayArena"} onZurueck={() => setFoundationView("matchdayArena", setActiveView, { push: true })} />
      {roomContext && roomLiveState && activeView !== "matchdayArena" && activeView !== "battleArena" ? (
        <FoundationRoomFlowBar roomContext={roomContext} roomLiveState={roomLiveState} />
      ) : null}

      {activeView === "homeV2" && foundationWarningInboxItems.some((item: FoundationWarningInboxItem) => item.severity === "blocked") ? (
        <section className="foundation-warning-inbox" aria-label="Offene Hinweise">
          <div className="foundation-warning-inbox-summary">
            <span className="eyebrow">Hinweise</span>
            <strong>
              {
                foundationWarningInboxItems.filter((item: FoundationWarningInboxItem) => item.severity === "blocked")
                  .length
              }{" "}
              kritisch
            </strong>
          </div>
          <div className="foundation-warning-inbox-list">
            {foundationWarningInboxItems
              .filter((item: FoundationWarningInboxItem) => item.severity === "blocked")
              .map((item: FoundationWarningInboxItem) => (
              <button
                key={item.id}
                className={`foundation-warning-inbox-item is-${item.severity}`}
                type="button"
                title={item.detail}
                onClick={() => {
                  if (item.inboxItem) {
                    navigateToInboxItem(item.inboxItem);
                    return;
                  }
                  if (item.targetTeamId || item.targetPanel) {
                    navigateToGameFlowStep(item.targetView as GameFlowView, item.targetTeamId, item.targetPanel);
                    return;
                  }
                  if (item.targetView === "prize") {
                    navigateToPrizeFinanceViewFromRouting(item.targetPanel ?? null);
                    return;
                  }
                  setFoundationView(item.targetView, setActiveView);
                  scrollToFoundationTarget(getFoundationViewScrollTarget(item.targetView));
                }}
              >
                <span className={`foundation-warning-dot is-${item.severity}`} aria-hidden="true" />
                <span>
                  <strong>{item.title}</strong>
                </span>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      <div className="foundation-content">
          {activeView === "encyclopedia" ? (
          <section className="panel foundation-encyclopedia-panel" id="foundation-encyclopedia" data-testid="foundation-encyclopedia">
            <div className="foundation-encyclopedia-hero">
              <div>
                <span className="eyebrow">Lexikon</span>
                <h2>Info-Buch für Kennzahlen und Systeme</h2>
                <p>
                  Abkürzungen, Werte und wichtige Formellogik ohne Tabellenballast. Die Einträge zeigen bewusst Faktoren
                  und Lesart, nicht jede interne Nachkommastelle.
                </p>
              </div>
              <button className="secondary-button inline-button" type="button" onClick={() => setShowCommandPalette(true)}>
                Begriff suchen
              </button>
            </div>

            <div className="foundation-encyclopedia-layout">
              <nav className="foundation-encyclopedia-index" aria-label="Lexikon-Themen">
                {groupGameEncyclopediaEntriesByCategory(GAME_ENCYCLOPEDIA_ENTRIES).map((group) => (
                  <div key={group.category} role="group" aria-label={group.category} style={{ display: "grid", gap: 8 }}>
                    <div
                      className="eyebrow"
                      style={{
                        position: "sticky",
                        top: 0,
                        zIndex: 1,
                        padding: "4px 2px",
                        background: "var(--nl-panel-2, rgba(15, 22, 33, 0.96))",
                      }}
                    >
                      {group.category}
                    </div>
                    {group.entries.map((entry) => (
                      <button
                        key={entry.id}
                        className={`foundation-encyclopedia-index-item${selectedEncyclopediaEntry?.id === entry.id ? " is-active" : ""}`}
                        type="button"
                        onClick={() => setSelectedEncyclopediaEntryId(entry.id)}
                        title={entry.short}
                      >
                        <strong>{entry.term}</strong>
                        <small>{entry.short}</small>
                      </button>
                    ))}
                  </div>
                ))}
              </nav>

              {selectedEncyclopediaEntry ? (
                <article className="foundation-encyclopedia-entry">
                  <div className="foundation-encyclopedia-entry-head">
                    <span className="pill">{selectedEncyclopediaEntry.category}</span>
                    <h3>{selectedEncyclopediaEntry.term}</h3>
                    <p>{selectedEncyclopediaEntry.meaning}</p>
                  </div>

                  <div className="foundation-encyclopedia-grid">
                    <section>
                      <span className="eyebrow">Faktoren</span>
                      <ul>
                        {selectedEncyclopediaEntry.factors.map((factor: string) => (
                          <li key={`${selectedEncyclopediaEntry.id}-${factor}`}>{factor}</li>
                        ))}
                      </ul>
                    </section>
                    <section>
                      <span className="eyebrow">So liest du es</span>
                      <p>{selectedEncyclopediaEntry.usage}</p>
                      {selectedEncyclopediaEntry.caveat ? (
                        <p className="foundation-encyclopedia-caveat">{selectedEncyclopediaEntry.caveat}</p>
                      ) : null}
                    </section>
                  </div>

                  <div className="foundation-encyclopedia-aliases">
                    {selectedEncyclopediaEntry.aliases.slice(0, 8).map((alias: string) => (
                      <span key={`${selectedEncyclopediaEntry.id}-${alias}`}>{alias}</span>
                    ))}
                  </div>
                </article>
              ) : null}
            </div>
          </section>
          ) : null}


          {/* Altstand ohne Vertragsentscheidung (Vertrag in einer früheren Saison ausgelaufen): hier nachholen. */}
          {activeView === "homeV2" && !isSeasonEndPhase(gameState.gamePhase) ? (
            <VertragsentscheidungNachholen
              gameState={gameState}
              activeTeamId={activeManagerTeamId}
              busy={contractRenewalBusy != null}
              readOnly={readMeta.readOnly}
              onRenewPlayer={vertragVerlaengern}
              onReleasePlayer={vertragFreigeben}
              vertragsFehler={contractRenewalError ? String(contractRenewalError) : null}
            />
          ) : null}
          {zeigtWochenSeite && wochenSeite && activeManagerTeamId ? (
            <wochenSeite.Seite
              gameState={gameState}
              saveId={activeSaveId}
              teamId={activeManagerTeamId}
              source={readMeta.source === "prisma" ? "prisma" : "sqlite"}
              roomContext={roomContext ?? null}
              kalender={wochenSeite.kalender}
              halt={wochenSeite.halt}
              laden={() => foundationMarketV2ShellHostProps.loadSave(activeSaveId)}
              aktionen={{
                vorstand: vorstandBudgetAktion,
                saisonstart: saisonstartUebernehmen,
                saisonstartSelbst: saisonstartSelbstWaehlen,
                kaufAngebot: openMarketOfferPanel,
              }}
              verhandlung={{
                profilHost: { gameState, activeSaveId, readMetaSource: readMeta.source === "prisma" ? "prisma" : "sqlite", foundationManageableTeamIds, effectiveActiveOwnerId },
                weg: angebotWeg,
              }}
              oeffne={{
                ansicht: (ansicht) => {
                  if (ansicht !== "merkliste") {
                    setFoundationView(ansicht as FoundationView, setActiveView, { push: true });
                    return;
                  }
                  // Die Merkliste ist ein Reiter des Scoutings.
                  setScoutingCenterTab("merkliste");
                  setActiveView("scoutingCenterV2");
                  syncFoundationViewInUrl("scoutingCenterV2", "merkliste", null, { push: true });
                },
                spieler: (playerId) => openPlayerDrawerById(playerId),
                team: (teamId) => openTeamProfileById(teamId),
              }}
            />
          ) : null}
          {activeView === "homeV2" && !zeigtWochenSeite ? (() => {
          // Kredit-Kern (Fog of War): nur für das aktive Manager-Team, nie für
          // ein fremdes Team; die Kredite-Seite liest dieselben Kerne (`lib/finance/kredite-seite-modell.ts`).
          const homeLoanInstallment = activeManagerTeamId
            ? getTeamAnnualLoanInstallment(gameState, activeManagerTeamId)
            : null;
          const homeOutstandingDebt = activeManagerTeamId
            ? getTeamOutstandingDebt(gameState, activeManagerTeamId)
            : null;
          return (
          <FoundationHomeV2Panel
            active
            tab={homeV2Tab}
            officeModern={{
              gameState,
              saveId: activeSaveId,
              teamId: activeManagerTeamId,
              onVorstandAktion: vorstandBudgetAktion,
              kannVerwalten: kannVerwaltenAktivesTeam,
              onTransferSpielerAktion: props.oeffneTransferBilanzSpieler,
              onVerlaengern: (playerId: string, playerName: string) => vertragVerlaengern({ playerId, playerName, contractLength: null }),
            }}
            overview={{
              teamName: selectedTeam?.name ?? "Kein Team",
              teamCode: selectedTeam?.shortCode ?? "—",
              teamLogoUrl: homeActiveTeamLogo?.src ?? null,
              teamLogoInitials: homeActiveTeamLogo?.initials ?? selectedTeam?.shortCode ?? "?",
              seasonName: gameState.season.name,
              matchdayLabel: currentMatchdayDisplayLabel,
              managerLabel: activeOwner?.label ?? "—",
              controlModeLabel: formatTeamControlModeLabel(selectedTeamControl?.controlMode),
              rank: selectedStandingRow?.rank ?? null,
              points: selectedStandingRow?.points ?? null,
              cash: selectedStandingRow?.cash ?? null,
              salaryTotal: selectedStandingRow?.salaryTotal ?? null,
              guv: selectedStandingRow?.guv ?? null,
              loanInstallment: homeLoanInstallment,
              outstandingDebt: homeOutstandingDebt,
              rosterCount: selectedRosterTableRows.length,
              // Wave D · Feld-Rennen (D1/D2/D4) — fog-sicher, additiv.
              fieldRaceForm: selectedTeamFieldRaceForm,
              fieldRacePlayedMatchdays: fieldRacePlayedMatchdayCount,
              fieldRaceTotalTeams,
              fieldRaceRankMovement: homeFieldRaceRankMovement,
              gmStoryLabel: selectedHqGmStory?.label ?? null,
              gmStoryDetail: selectedHqGmStory?.detail ?? null,
              gmStoryTone: selectedHqGmStory?.tone ?? null,
              boardPressure: selectedBoardConfidence?.pressure ?? null,
              boardRating: selectedBoardConfidence?.value ?? null,
              boardObjectives: homeV2BoardObjectives,
              nextStepLabel: globalNextLabel,
              nextStepTargetView: gameFlowActionStep.targetView,
              nextStepStatus: getGameFlowStatusLabel(gameFlowActionStep.status),
              nextStepDetail:
                gameFlowActionStep.blockers[0]
                  ? formatCockpitReason(gameFlowActionStep.blockers[0])
                  : gameFlowActionStep.warnings[0]
                    ? formatCockpitReason(gameFlowActionStep.warnings[0])
                    : "Flow bereit — weiter zum nächsten Schritt.",
              // S1: roher Schlüssel bleibt am Chip — die Home-Ansicht braucht ihn,
              // um Band-Doppelungen zu filtern und Chips klickbar zu machen.
              warnings: (homeWarnings as string[])
                .filter((warning: string) => !HOME_HIDDEN_WARNING_KEYS.includes(warning))
                .map((warning: string) => ({ key: warning, label: formatHomeWarningLabel(warning) })),
              // Friction fix (Generalprobe #2): a fresh save starts with no
              // human-controlled team and no flow-blocker routes there — surface
              // a dedicated CTA instead of the silently-hidden `no_active_team` chip.
              showTeamPickerCta: manualTeams.length === 0,
              onOpenTeamPicker: navigateToTeamPicker,
              topPlayers: homeV2TopPlayers,
              // F4: Radar = Office-Kopf = Markt-Vorschau (Ø Top-6 je Achse).
              teamAxisAverages: selectedTeamTopSixAxisStats,
              leagueHeatPools: leaguePlayerHeatPools,
              facilities: homeV2Facilities,
              scheduleItems: homeV2ScheduleItems,
              // G3: der echte Spielplan — scheduleItems ist nur das 4er-Fenster
              // des Steppers und taugt nicht als Saisonlänge.
              seasonMatchdayTotal: gameState.season.matchdayIds.length,
              inboxItems: homeV2InboxItems,
              // F4: Zähler = volle Entscheidungsliste (identisch zur Inbox),
              // die Item-Liste bleibt die Top-5-Anzeige.
              inboxOpenCount: homeOpenTaskCount,
              inboxCriticalCount: activeTeamCriticalInboxItems.length,
              todayCards: homeTodayCards,
              startseite: homeStartseiteModern,
              // S1 (Mockup homeV2): Kapitän-Hinweis im Board-Block — dieselbe Quelle
              // wie die Kapitänwahl im Office (Kandidatenliste), keine zweite Rechnung.
              captainSummary: (() => {
                const candidates = selectedTeamCaptainCandidates ?? [];
                if (candidates.length === 0) return null;
                const current =
                  candidates.find(
                    (candidate: { playerId: string }) => candidate.playerId === selectedTeamCaptainPlayerId,
                  ) ?? null;
                const best = candidates.reduce(
                  (
                    leader: { playerId: string; playerName: string; leadershipScore: number } | null,
                    candidate: { playerId: string; playerName: string; leadershipScore: number },
                  ) => (leader == null || candidate.leadershipScore > leader.leadershipScore ? candidate : leader),
                  null,
                );
                const challenger =
                  current && best && best.playerId !== current.playerId && best.leadershipScore > current.leadershipScore + 1
                    ? best
                    : null;
                return {
                  captainName: current?.playerName ?? null,
                  captainLeadership: current?.leadershipScore ?? null,
                  challengerName: challenger?.playerName ?? null,
                  challengerLeadership: challenger?.leadershipScore ?? null,
                };
              })(),
              onContinue: triggerGlobalNext,
              startKalender: startKalender?.seite,
              oben: wasAnstehtZeile,
              // Alle Home-Schnellsprünge pushen einen History-Eintrag (wie die
              // Sidebar), damit „Zurück" von der Zielseite verlässlich wieder auf
              // Home führt statt auf den zuvor aktiven Tab.
              onOpenTeams: () => setFoundationView("teams", setActiveView, { push: true }),
              onOpenLineup: () => setFoundationView("lineup", setActiveView, { push: true }),
              onOpenArena: () => setFoundationView("matchdayArena", setActiveView, { push: true }),
              onOpenMarket: () => setFoundationView("marketV2", setActiveView, { push: true }),
              onOpenTraining: () => setFoundationView("trainingCompact", setActiveView, { push: true }),
              onOpenOffice: () => navigateHomeTab("office"),
              onOpenFinances: () => setFoundationView("finances", setActiveView, { push: true }),
              onOpenSeason: () => setFoundationView("seasonV2", setActiveView, { push: true }),
              // Aufgaben (Inbox) wird von Home aus geöffnet — History-Push, damit
              // Zurück verlässlich auf Home zurückführt statt auf den zuvor
              // aktiven Tab (z. B. Teams) zu springen.
              onOpenInbox: () => setFoundationView("inboxV2", setActiveView, { push: true }),
              onCompleteInboxItem: (itemId) => {
                const sourceItem = visibleInboxItems.find((item: GameInboxItem) => item.itemId === itemId);
                if (sourceItem) {
                  updateInboxItemStatus(sourceItem, "done");
                }
              },
              // Die Vorstandsziele stehen im Office, Reiter Vorstand (der Kader hat keine, Rundgang 3, W11).
              onOpenBoardObjectives: () => {
                navigateHomeTab("office");
                fordereOfficeReiterAn("vorstand");
              },
              onOpenPlayer: (playerId) => openPlayerDrawerById(playerId),
              onOpenTeam: (teamId) => openTeamProfileById(teamId),
            }}
            office={{
              homeNextMatchdayStatus,
              selectedTeamPlayerDemands,
              selectedHqFinanceWarnings,
              selectedStandingRow,
              loanInstallment: homeLoanInstallment,
              outstandingDebt: homeOutstandingDebt,
              activeTeamOpenInboxItems,
              activeTeamCriticalInboxItems,
              selectedOpenObjectives,
              selectedBoardConfidence,
              hqTrainingFocusCount,
              selectedTeamGeneralManager,
              hqTransferWishlistEntries,
              selectedTeamCaptainProfile,
              selectedTeamCaptainCandidates,
              selectedTeamCaptainPlayerId,
              assignTeamCaptainBusy,
              onAssignTeamCaptain: assignTeamCaptainForSelectedTeam,
              captainEffectsTooltip,
              selectedTeamPowers,
              hqContractExpiringCount,
              hqTransferSellMarkers,
              selectedHqMoraleSummary,
              selectedRosterTableRows,
              selectedHqAxisSummary,
              selectedHqInboxItems,
              selectedHqGmStory,
              selectedTeam,
              selectedTeamControl,
              homeActiveTeamLogo,
              gameState,
              currentMatchdayDisplayLabel,
              selectedTeamCanManage,
              isReadOnlyMode: readMeta.readOnly,
              selectedTeamTopSixAxisStats,
              rosterPlayers,
              onNavigate: (view) => setFoundationView(view, setActiveView),
              onOpenTeam: (teamId) => openTeamDrawerById(teamId),
              onNavigateInboxItem: navigateToInboxItem,
            }}
          />
          );
          })() : null}

          <FoundationShellRouterTeams
            active={activeView === "teams"}
            selectedTeam={selectedTeam}
            hostProps={{ ...foundationTeamsViewHostProps, openTransferliste: setTransferlisteSpielerId }}
          />

          {/* EIN VERHANDLUNGSFENSTER UEBERALL (Chris 28.11.): „Verlängern“ aus Kader, Teams-Detail (inkl. Auslauf-Center), Drawer,
              Spielerseite, Saisonfinale und Nachhol-Karte oeffnet denselben Verhandlungstisch wie der Transfermarkt — auf Body-Ebene,
              damit er ueber jeder Ansicht liegt. Vorschau und Abschluss holt das Fenster selbst (`/api/contracts/renewal`). */}
          {contractRenewalNegotiation ? (
            <VerlaengerungsTischHost
              subjekt={contractRenewalNegotiation}
              gameState={gameState}
              saveId={activeSaveId}
              source={readMeta.source === "prisma" ? "prisma" : "sqlite"}
              controlMode={
                buildTeamControlSettingsMap(gameState.teams, gameState.seasonState.teamControlSettings)[contractRenewalNegotiation.teamId]?.controlMode ?? null
              }
              roomContext={roomContext}
              onSchliessen={() => setContractRenewalNegotiation(null)}
              onAbgeschlossen={async (art, vertrag) => {
                const name = contractRenewalNegotiation.playerName;
                setContractRenewalNegotiation(null);
                /* DIE QUITTUNG SAGT, WAS UNTERSCHRIEBEN WURDE (Zahlen aus dem Vertragsereignis des Servers): eine Saison heisst „läuft danach aus“. */
                const laufzeit = vertrag?.laufzeit ?? null;
                setFoundationActionFeedback({
                  tone: "success",
                  title: art === "verlaengert" ? "Vertrag verlängert" : "Spieler freigegeben",
                  detail:
                    art === "verlaengert"
                      ? `${name}: ${laufzeit != null ? laufzeitAuswahlText(gameState, laufzeit) : "neuer Vertrag"}${vertrag?.gehalt != null ? ` zu ${vertrag.gehalt.toFixed(2).replace(".", ",")} C je Saison` : ""} unterschrieben.${laufzeit === 1 ? " Eine Saison heißt: der Vertrag läuft danach aus." : ""}`
                      : `${name}: ${vkWegAktivFuer(gameState) ? "freigegeben." : "verkauft."}`,
                });
                await foundationMarketV2ShellHostProps.loadSave(activeSaveId);
                if (isSeasonEndPhase(gameState.gamePhase)) void runPreSeasonWorkflowPreview();
              }}
            />
          ) : null}

          {activeView === "trainingCompact" && activeManagerTeamId && kannVerwaltenAktivesTeam && !readMeta.readOnly && selectedTeam?.teamId === activeManagerTeamId ? (
            <TrainingSaisonstartLeiste
              gameState={gameState}
              teamId={activeManagerTeamId}
              kaderSteht={wochenSeite?.halt.woche.art === "preseason" && wochenSeite.halt.woche.imBlock === 3}
              onUebernehmen={saisonstartUebernehmen}
              onWeiter={() => setFoundationView("homeV2", setActiveView, { push: true })}
            />
          ) : null}

          <FoundationShellRouterTraining
            active={activeView === "trainingCompact"}
            selectedTeam={selectedTeam}
            hostProps={foundationTrainingCompactHostProps}
          />

          <section className={`panel foundation-player-profile-panel${getViewClass("playerProfile")}`}>
            {activeView === "playerProfile" && playerProfileData ? (
              <SpielerprofilSeite
                key={playerProfileData.playerId}
                data={playerProfileData}
                activeTab={playerProfileTab}
                onTabChange={(tab) => {
                  merkeSprung(null);
                  setPlayerProfileTab(tab);
                  syncFoundationViewInUrl("playerProfile", tab, playerProfileData.playerId);
                }}
                onNavigatePlayer={(playerId) => {
                  void props.openPlayerProfileById?.(playerId, null, { tab: playerProfileTab, push: false });
                }}
                onClose={() => {
                  playerProfileHydrationSequenceRef.current += 1;
                  setPlayerProfileData(null);
                  // Zurück soll auf den Herkunfts-Tab führen (z. B. Teams, Marktplatz,
                  // Rangliste), von dem das Spieler-Profil geöffnet wurde — nicht
                  // pauschal auf Home. Das Öffnen pusht einen History-Eintrag
                  // (openPlayerProfileById mit push: true), also bringt uns der
                  // Browser-Back verlässlich dorthin zurück. Nur ohne History fällt es
                  // auf Home zurück.
                  if (canFoundationNavigateBack()) {
                    foundationNavigateBack();
                    return;
                  }
                  setFoundationView("homeV2", setActiveView);
                  syncFoundationViewInUrl("homeV2");
                }}
                onOpenTeam={(teamId) => openTeamProfileById(teamId)}
                onOpenBestenliste={() => onOpenLeagueLeaders("pps", { playerId: playerProfileData.playerId, playerName: playerProfileData.name })}
                onOpenTeamTab={(teamId, tab) => {
                  foundationTeamsViewHostProps.onSelectTeam?.(teamId);
                  foundationTeamsViewHostProps.setSelectedTeamDetailTab?.(tab);
                  setFoundationView("teams", setActiveView);
                }}
                ownerId={effectiveActiveOwnerId}
                startDisziplin={profilStartDisziplin}
                onStartDisziplin={setProfilStartDisziplin}
                training={{
                  row: playerProfileTrainingRow,
                  modeOptions: trainingV2ModeOptions,
                  onSetMode: (playerId, mode) => {
                    void setPlayerTrainingMode(playerId, mode);
                  },
                  onSetZiel: (playerId, ziel) => {
                    setPlayerTrainingsZiele([{ playerId, ziel }]);
                  },
                  readOnly: playerProfileTrainingReadOnly,
                }}
                aktionen={baueVertragsAktionen({
                  data: playerProfileData,
                  gameState,
                  readOnly: readMeta.readOnly,
                  manageableTeamIds: foundationManageableTeamIds,
                  openRenewal: props.openContractRenewalNegotiation,
                  openSell: props.openMarketSellPeek,
                  openTransferliste: setTransferlisteSpielerId,
                  angebotWeg,
                  // Forderungen (O21): Annehmen und Ablehnen gehen ueber die vorhandenen Wege (Training, Kapitaen, Postfach-Meldung).
                  forderungen: {
                    annehmen: (f) => forderungsWege.annehmen(playerProfileData.playerId, playerProfileData.teamId, f),
                    ablehnen: (f) => forderungsWege.ablehnen(playerProfileData.playerId, playerProfileData.teamId, f),
                  },
                })}
              />
            ) : activeView === "playerProfile" ? (
              <div className="foundation-view-loading-panel" data-testid="foundation-player-profile-loading">
                {gameState.season.id === "loading" || playerProfileLoading ? (
                  <FoundationPanelSkeleton label="Spielerprofil wird geladen…" />
                ) : (
                  <div className="player-drawer-callout">
                    <strong>Spielerprofil nicht verfügbar</strong>
                    <p className="muted">
                      Der Spieler konnte im aktuellen Spielstand nicht geladen werden. Wähle ihn erneut aus dem Kader.
                    </p>
                    <button className="secondary-button" type="button" onClick={() => closeFoundationDrilldownPanel()}>
                      Zurück
                    </button>
                  </div>
                )}
              </div>
            ) : null}
          </section>

          <SpielerKurzprofilHost
            manageableTeamIds={foundationManageableTeamIds}
            ownerId={effectiveActiveOwnerId}
            saveId={activeSaveId}
            openPlayerProfileById={props.openPlayerProfileById}
            openContractRenewalNegotiation={props.openContractRenewalNegotiation}
            openMarketSellPeek={props.openMarketSellPeek}
            onStartDisziplin={setProfilStartDisziplin}
            forderungsWege={forderungsWege}
            angebotWeg={angebotWeg}
            openTransferliste={setTransferlisteSpielerId}
          />
          {transferlisteSpielerId ? (
            <TransferlisteDialog
              key={transferlisteSpielerId}
              gameState={gameState}
              playerId={transferlisteSpielerId}
              onSchreiben={schreibeTransferliste}
              ladeVorschau={ladeListenVorschau}
              onClose={() => setTransferlisteSpielerId(null)}
            />
          ) : null}
          {/* Verkaufs-Einschätzung überall, auch auf der Team-Seite (29.11.): die alte Teams-Ansicht (FoundationTeamsDetailPanel) hängte die
              Einschätzung selbst ein und war deshalb hier ausgenommen; TeamModern tut das nicht, „Verkaufen“ im Kurzprofil blieb dort sonst stumm. */}
          {props.marketSellPeekSubject ? (
            <VerkaufsEinschaetzung
              gameState={gameState}
              subject={props.marketSellPeekSubject}
              preview={props.marketSellPeekPreview}
              busy={props.marketSellPeekBusy}
              error={props.marketSellPeekError}
              onClose={() => props.closeMarketSellPeek?.()}
              onOpenSell={(subject) => {
                void props.openMarketSellFromPeek?.(subject, playerProfileData?.teamId ?? undefined);
              }}
            />
          ) : null}

          <section className={`panel foundation-team-profile-panel${getViewClass("teamProfile")}`}>
            {activeView === "teamProfile" && istAuslandKlubId(teamProfileTeamId) ? (
              <AuslandTeamProfil
                key={teamProfileTeamId!}
                gameState={gameState}
                klubId={teamProfileTeamId!}
                meinTeamId={activeManagerTeamId ?? null}
                viewerOwnerId={effectiveActiveOwnerId ?? null}
                onClose={closeTeamProfile}
                onOpenPlayer={(playerId) => void openPlayerDrawerById(playerId)}
                onOpenTeam={(teamId) => openTeamProfileById(teamId)}
              />
            ) : activeView === "teamProfile" && teamProfileData ? (
              <TeamProfileClient
                key={teamProfileData.teamId}
                data={teamProfileData}
                onClose={closeTeamProfile}
                onOpenPlayer={(playerId, activePlayerId) => void openPlayerDrawerById(playerId, activePlayerId)}
                leagueHeatPools={leaguePlayerHeatPools}
                playerRatingsById={playerRatingsById}
                darfVerwalten={Boolean(teamProfileCanManage)}
                control={teamProfileControl ?? null}
                standRows={foundationTeamsViewHostProps.seasonStandRows}
                meinTeamId={activeManagerTeamId ?? null}
                viewerOwnerId={effectiveActiveOwnerId ?? null}
                onOpenTeamTab={(teamId, tab) => {
                  foundationTeamsViewHostProps.onSelectTeam?.(teamId);
                  foundationTeamsViewHostProps.setSelectedTeamDetailTab?.(tab);
                  setFoundationView("teams", setActiveView);
                }}
                onOpenTeam={(teamId) => openTeamProfileById(teamId)}
                onOpenWeltkarte={foundationTeamsViewHostProps.onOpenWeltkarte}
                onOpenBereich={foundationTeamsViewHostProps.onOpenBereich}
              />
            ) : null}
          </section>

          <section className={`foundation-gebaeude-panel${getViewClass("facilitiesOverviewV2", "trainingV2")}`}>
            {(activeView === "facilitiesOverviewV2" || activeView === "trainingV2") && selectedTeam ? (
              <FacilitiesV2Client
                gameState={gameState}
                saveId={activeSaveId}
                onArenaAktion={arenaAktion}
                onOpenFinances={() => setFoundationView("finances", setActiveView)}
                source={readMeta.source}
                managementLocked={isSelectedTeamManagementLocked}
                managementLockedReason={
                  isSelectedTeamManagementLocked
                    ? `${selectedTeam.name} gehört nicht zu deinen steuerbaren Teams. Gebäude sind nur zur Ansicht offen.`
                    : null
                }
                selectedTeam={selectedTeam}
                selectedTeamControlMode={formatTeamControlModeLabel(selectedTeamControl?.controlMode)}
                seasonLabel={canonicalSeasonLabel}
                onOpenTraining={() => setFoundationView("trainingCompact", setActiveView)}
                onOpenTeams={() => setFoundationView("teams", setActiveView)}
                facilityPanelTarget={
                  foundationPanel === "facility" && foundationFacilityTarget
                    ? {
                        facilityId: foundationFacilityTarget.facilityId as FacilityId,
                        action: foundationFacilityTarget.action as "upgrade" | "downgrade" | "maintenance",
                      }
                    : null
                }
                onCloseFacilityPanel={closeFacilityPanel}
                summary={{
                  cashCurrent: selectedTeam.cash,
                  netFacilityResult: trainingFacilitySeasonEndFinance.netFacilityResult,
                  recoveryAfterTraining: trainingForecastSummary.recoveryAfterTraining,
                }}
                beliebtheit={teamBeliebtheit}
                trainingFacilityEffectPreview={trainingFacilityEffectPreview}
                facilityRows={trainingFacilityRows}
                specialistWingVariant={specialistWingVariantDraft}
                specialistWingOptions={Object.entries(SPECIALIST_WING_VARIANTS).map(([value, variant]) => ({
                  value: value as SpecialistWingVariant,
                  label: variant.label,
                }))}
                onSetSpecialistWingVariant={setSpecialistWingVariantDraft}
                facilityUpgradeBusy={facilityUpgradeBusy}
                facilityUpgradePreview={facilityUpgradePreview}
                facilityUpgradeError={facilityUpgradeError}
                facilityUpgradeSuccess={facilityUpgradeSuccess}
                facilityMaintenanceBusy={facilityMaintenanceBusy}
                facilityMaintenancePreview={facilityMaintenancePreview}
                facilityMaintenanceError={facilityMaintenanceError}
                facilityMaintenanceSuccess={facilityMaintenanceSuccess}
                onRunFacilityUpgradePreview={(facilityId, action) => {
                  void runFacilityUpgradePreview(facilityId, action);
                }}
                onConfirmFacilityUpgrade={() => {
                  void confirmFacilityUpgrade();
                }}
                onRunFacilityMaintenancePreview={(facilityId) => {
                  void runFacilityMaintenancePreview(facilityId);
                }}
                onConfirmFacilityMaintenance={() => {
                  void confirmFacilityMaintenance();
                }}
              />
            ) : null}
          </section>

          <section className={`panel foundation-scouting-center-v2-panel${getViewClass("scoutingCenterV2")}`}>
            {activeView === "scoutingCenterV2" && scoutingCenterTab === "merkliste" && !scoutKraftAktivFuer(gameState) ? (
              <FoundationMerklisteHost {...foundationMerklisteHostProps} />
            ) : activeView === "scoutingCenterV2" && scoutKraftAktivFuer(gameState) ? (
              <>
              <StartZielLeiste
                gameState={gameState}
                teamId={activeManagerTeamId}
                aktiv="scouting"
                weiter={anderesTeamWeiter ?? (startStand && !startStand.sponsorOffen && !startStand.vorstandOffen ? { label: "Weiter zum Draft", onClick: () => geheZuStartSchritt("draft") } : null)}
                offenText={anderesTeamWeiter ? eigeneOffenText(startOffenStand) : null}
              />
              <ScoutPlanSeite
                gameState={gameState}
                saveId={activeSaveId}
                team={selectedTeam ?? null}
                kannSchreiben={Boolean(selectedTeamCanManage && activeManagerTeamId && !readMeta?.readOnly)}
                onAendern={props.aendereScoutAuftraege}
                onNeuLaden={() => foundationMarketV2ShellHostProps.loadSave(activeSaveId)}
                onInboxGelesen={(teamId: string, itemIds: string[], gelesen: boolean) => void markiereInboxGelesen(teamId, itemIds, gelesen)}
                onOpenPlayer={(playerId: string) => oeffneScoutBericht(playerId)}
                onOpenProfil={(playerId: string) => void props.openPlayerProfileById?.(playerId, null, { push: true })}
                onOpenMarkt={(playerId: string) => {
                  props.setMarketFocusPlayerId?.(playerId);
                  setFoundationView("marketV2", setActiveView);
                }}
                mitRaum={props.mitRaum}
                merkliste={{
                  aktiv: scoutingCenterTab === "merkliste",
                  inhalt: <FoundationMerklisteHost {...foundationMerklisteHostProps} />,
                  onOeffnen: () => {
                    setScoutingCenterTab("merkliste");
                    syncFoundationViewInUrl("scoutingCenterV2", "merkliste", null, { push: true });
                  },
                  onSchliessen: () => {
                    if (scoutingCenterTab !== "merkliste") return;
                    setScoutingCenterTab("overview");
                    syncFoundationViewInUrl("scoutingCenterV2", "overview", null, { push: true });
                  },
                }}
                onInDenDraft={
                  ligaDraftTor.hinweis && !startStand?.vorstandOffen && !startStand?.sponsorOffen
                    ? () => {
                        merkeBrettAufMerkliste(activeSaveId, activeManagerTeamId);
                        geheZuStartSchritt("draft");
                      }
                    : null
                }
              />
              </>
            ) : activeView === "scoutingCenterV2" && scoutingCenterTab === "auftraege" ? (
              <ScoutAuftraegeSeite
                gameState={gameState}
                teamId={activeManagerTeamId ?? null}
                teamName={selectedTeam?.name ?? "Kein Team"}
                kannSchreiben={Boolean(selectedTeamCanManage && activeManagerTeamId && !readMeta?.readOnly)}
                onAendern={props.aendereScoutAuftraege}
                onOpenMarket={(playerId?: string) => {
                  if (playerId) props.setMarketFocusPlayerId?.(playerId);
                  setFoundationView("marketV2", setActiveView);
                }}
                onOpenFacilities={() => setFoundationView("facilitiesOverviewV2", setActiveView)}
                onOpenPlayer={(playerId: string) => oeffneScoutBericht(playerId)}
              />
            ) : activeView === "scoutingCenterV2" ? (
              <ScoutingModern
                stufenGrenzen={scoutStufenGrenzen(gameState, activeManagerTeamId)}
                scoutingNebelAus={isScoutingNebelAus(gameState)}
                activeTab={scoutingCenterTab}
                onActiveTabChange={setScoutingCenterTab}
                hideSubNav
                teamName={selectedTeam?.name ?? "Kein Team"}
                scoutingFacilityLevel={scoutingHubV2Visibility.scoutingLevel}
                scoutingFacilityLabel={
                  FACILITY_CATALOG.find((entry) => entry.facilityId === "scouting_office")?.label ?? "Scouting-Büro"
                }
                recruitmentBudget={selectedStandingRow?.cash != null ? formatNlMoney(selectedStandingRow.cash) : "—"}
                rosterCount={selectedStandingRow?.rosterCount ?? (Array.isArray(selectedRoster) ? selectedRoster.length : 0)}
                rosterMinimum={selectedStandingRow?.playerMin ?? null}
                rosterOptimum={selectedStandingRow?.playerOpt ?? null}
                draftContextNote="Teams starten mit Budget und leerem Kader. Base-Infos im Transfermarkt reichen für den ersten Draft — Scouting verfeinert die Sicht, ersetzt aber nicht den Markt."
                disclosureLevel={getTransfermarktScoutingDisclosure(scoutingHubV2Visibility.scoutingLevel).level}
                visibleAtTier={scoutingHubV2Visibility.visibleAtTier}
                hiddenAtTier={scoutingHubV2Visibility.hiddenAtTier}
                baseInfoAlwaysVisible={scoutingHubV2Visibility.baseInfoAlwaysVisible}
                activeScoutTargets={scoutingHubV2TargetSections.activeTargets}
                bookmarkedTargets={scoutingHubV2TargetSections.bookmarkedTargets}
                watchTargets={scoutingHubV2TargetSections.activeTargets}
                scoutPipeline={
                  selectedTeamScoutPipeline
                    ? {
                        facilityLevel: selectedTeamScoutPipeline.facilityLevel,
                        occupiedSlots: selectedTeamScoutPipeline.occupiedSlots,
                        maxSlots: selectedTeamScoutPipeline.config.maxSlots,
                        tickGain: selectedTeamScoutPipeline.config.tickGain,
                        passiveActive: selectedTeamScoutPipeline.passiveActive,
                        passiveSlots: selectedTeamScoutPipeline.config.passiveSlots,
                        focusTickGain: selectedTeamScoutPipeline.focusTickGain,
                        wishlistTickGain: selectedTeamScoutPipeline.wishlistTickGain,
                        passiveTickGain: selectedTeamScoutPipeline.passiveTickGain,
                        draftSuspended: isTeamSetupDraftWishlistPhase(gameState, selectedTeam.teamId),
                        records: selectedTeamScoutPipeline.records.map((record: PlayerScoutIntelRecord) => {
                          const player = gameState.players.find((entry: Player) => entry.id === record.playerId);
                          return {
                            playerId: record.playerId,
                            playerName: player?.name ?? record.playerId,
                            source: record.source,
                            certainty: record.certainty,
                          };
                        }),
                      }
                    : null
                }
                onOpenMarket={() => setFoundationView("marketV2", setActiveView)}
                onOpenFacilities={() => setFoundationView("facilitiesOverviewV2", setActiveView)}
                onOpenPlayer={(playerId) => oeffneScoutBericht(playerId)}
                queueEntries={scoutingQueueEntries}
                gescoutete={activeManagerTeamId ? baueGescoutetUebersicht(gameState, activeManagerTeamId, new Set(scoutingQueueEntries.map((e: { playerId: string }) => e.playerId))) : []}
                wishlistSlotLimit={selectedTeam ? getScoutingWishlistSlotLimit(gameState, selectedTeam.teamId) : null}
                focusEtaLabel={
                  scoutingFocusSummary && Number.isFinite(scoutingFocusSummary.etaMatchdays)
                    ? `noch ${scoutingFocusSummary.etaMatchdays} Spieltag${scoutingFocusSummary.etaMatchdays === 1 ? "" : "e"}`
                    : null
                }
                onReorderQueue={reorderTransferWishlist}
                onRemoveFromQueue={removeTransferWishlistEntry}
                report={scoutingReport}
                selectedReportPlayerId={scoutingReportSelectedPlayerId}
                onSelectReportPlayer={setScoutingReportSelectedPlayerId}
              />
            ) : null}
          </section>

          <section className={`panel foundation-inbox-v2-panel${getViewClass("inboxV2")}`}>
            {activeView === "inboxV2" && selectedTeam ? (
              <PostfachModern
                gameState={gameState}
                items={gameInboxItems}
                aktivesTeamId={selectedTeam.teamId}
                onWaehleTeam={(teamId: string) => setActiveManagerTeam(teamId)}
                onGelesen={(teamId: string, itemIds: string[], gelesen: boolean) => {
                  void markiereInboxGelesen(teamId, itemIds, gelesen);
                }}
                onTrainingModus={(playerId: string, modus: "leicht" | "mittel" | "hart", marke?: { teamId: string; id: string }) => setPlayerTrainingMode(playerId, modus, marke)}
                onStatus={antworteInboxStatus}
                onEreignisAntwort={(eintragId: string, optionId: string) => antworteEreignisBrief(eintragId, optionId)}
                onKreditAntwort={(anfrageId: string, antwort: "annehmen" | "ablehnen") => antworteKiKreditAnfrage(anfrageId, antwort)}
                onAuslandsAntwort={(angebotId: string, antwort: "annehmen" | "ablehnen" | "fordern", betrag?: number) => antworteAuslandsAngebot(angebotId, antwort, betrag)}
                onAngebotAntwort={(angebotId, antwort, betrag) => antworteAngebot(angebotId, antwort, betrag)}
                abschluss={{
                  kontext: {
                    saveId: activeSaveId,
                    teamId: selectedTeam.teamId,
                    controlMode: buildTeamControlSettingsMap(gameState.teams, gameState.seasonState.teamControlSettings)[selectedTeam.teamId]?.controlMode ?? null,
                    roomContext,
                  },
                  onFertig: () => {
                    setFoundationActionFeedback({ tone: "success", title: "Erledigt", detail: "Deine Antwort zum Transfer ist gespeichert." });
                    void foundationMarketV2ShellHostProps.loadSave(activeSaveId);
                  },
                }}
                onOeffne={navigateToInboxItem}
                onOpenPlayer={(playerId: string) => void openPlayerDrawerById(playerId)}
                onOpenTeam={(teamId: string) => openTeamProfileById(teamId)}
                onFertig={() => setFoundationView("homeV2", setActiveView, { push: true })}
                schreibgeschuetzt={readMeta.readOnly || !selectedTeamCanManage}
              />
            ) : null}
          </section>



          {activeView === "teamSettings" ? (
            <EinstellungenModern {...foundationTeamSettingsHostProps} />
          ) : null}

          {/* Ebenfalls nur per CSS versteckt gewesen — siehe Generator darunter. */}
          {activeView === "admin" ? (
          <section className="panel" id="foundation-admin" data-testid="foundation-admin">
            <div className="panel-header">
              <div className="stack season-panel-head">
                <h2>Admin</h2>
                <p className="muted">Technischer Bereich für Save-, Import- und Debug-Themen. Team-Lore und Steuerung liegen jetzt im eigenen Team-Settings-Tab.</p>
              </div>
            </div>
            <div className="room-meta foundation-admin-meta">
              <span className="pill">Spielstand: {readSourceLabel}</span>
              <span className="pill">Save {activeSaveName}</span>
              <span className="pill">Teams {gameState.teams.length}</span>
            </div>
            <div className="foundation-save-actions" style={{ marginTop: 16 }}>
              <button className="primary-button" type="button" onClick={() => setActiveView("teamSettings")}>
                Team Settings öffnen
              </button>
            </div>
            <section className="panel inset-panel admin-season-sim-panel" style={{ marginTop: 16 }}>
              <div className="panel-header compact">
                <div className="stack">
                  <h3>Season Simulation Control</h3>
                  <p className="muted">
                    Kontrollierter lokaler Runner mit Heartbeat, echten Phasen-Writes und append-only Reports. Keine Prisma-/Supabase-Writes.
                  </p>
                </div>
                <span className={`transfer-status-pill${adminSimulationRun?.status === "blocked" ? " is-warning" : adminSimulationRun?.status === "running" ? " is-ready" : ""}`}>
                  {adminSimulationRun?.status ?? "idle"}
                </span>
              </div>

              <div className="admin-season-sim-controls">
                <label>
                  Seasons
                  <select
                    value={adminSimulationSeasonCount}
                    onChange={(event) => setAdminSimulationSeasonCount(Number(event.target.value) === 5 ? 5 : Number(event.target.value) === 2 ? 2 : 1)}
                    disabled={adminSimulationRun?.status === "running"}
                  >
                    <option value={1}>1 Season</option>
                    <option value={2}>2 Seasons</option>
                    <option value={5}>5 Seasons</option>
                  </select>
                </label>
                <label>
                  Modus
                  <select
                    value={adminSimulationMode}
                    onChange={(event) => setAdminSimulationMode(event.target.value === "apply" ? "apply" : "dry_run")}
                    disabled={adminSimulationRun?.status === "running"}
                  >
                    <option value="dry_run">Dry Run</option>
                    <option value="apply">Apply</option>
                  </select>
                </label>
                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={adminSimulationFullChurn}
                    onChange={(event) => setAdminSimulationFullChurn(event.target.checked)}
                    disabled={adminSimulationRun?.status === "running"}
                  />
                  Full-Churn Stressmodus
                </label>
                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={adminSimulationInjuries}
                    onChange={(event) => setAdminSimulationInjuries(event.target.checked)}
                    disabled={adminSimulationRun?.status === "running"}
                  />
                  Injuries Testmode
                </label>
              </div>

              <div className="cockpit-actions admin-season-sim-actions">
                <button
                  className="primary-button"
                  type="button"
                  disabled={readMeta.readOnly || adminSimulationBusy || adminSimulationRun?.status === "running"}
                  onClick={() => {
                    void startAdminSeasonSimulationRun();
                  }}
                >
                  Simulation starten
                </button>
                <button
                  className="secondary-button"
                  type="button"
                  disabled={adminSimulationBusy || adminSimulationRun?.status !== "running"}
                  onClick={() => {
                    void postAdminSeasonSimulation("pause");
                  }}
                >
                  Pause
                </button>
                <button
                  className="secondary-button"
                  type="button"
                  disabled={adminSimulationBusy || adminSimulationRun?.status !== "paused"}
                  onClick={() => {
                    void postAdminSeasonSimulation("resume");
                  }}
                >
                  Resume
                </button>
                <button
                  className="secondary-button"
                  type="button"
                  disabled={adminSimulationBusy || !adminSimulationRun || ["completed", "blocked", "cancelled"].includes(adminSimulationRun.status)}
                  onClick={() => {
                    void postAdminSeasonSimulation("cancel");
                  }}
                >
                  Abbrechen
                </button>
                <button
                  className="secondary-button"
                  type="button"
                  disabled={adminSimulationBusy || !adminSimulationRun}
                  onClick={() => {
                    void postAdminSeasonSimulation("tick");
                  }}
                >
                  Nächsten Schritt ausführen
                </button>
              </div>

              {adminSimulationError ? <p className="text-negative">{adminSimulationError}</p> : null}

              <div className="admin-season-sim-progress">
                <div className="player-drawer-progress-track">
                  <span style={{ width: `${adminSimulationRun?.progressPct ?? 0}%` }} />
                </div>
                <strong>{adminSimulationRun?.progressPct ?? 0}%</strong>
              </div>

              <div className="teams-summary-grid history-summary-grid admin-season-sim-grid">
                <article className="metric-card">
                  <span>Aktive Phase</span>
                  <strong>{adminSimulationRun?.activePhase ?? "—"}</strong>
                </article>
                <article className="metric-card">
                  <span>Season</span>
                  <strong>{adminSimulationRun?.activeSeasonId ?? gameState.season.id}</strong>
                </article>
                <article className="metric-card">
                  <span>Matchday</span>
                  <strong>{adminSimulationRun?.activeMatchdayId ?? gameState.matchdayState.matchdayId}</strong>
                </article>
                <article className="metric-card">
                  <span>Team</span>
                  <strong>{adminSimulationRun?.activeTeamId ?? "—"}</strong>
                </article>
                <article className="metric-card">
                  <span>Operation</span>
                  <strong>{adminSimulationRun?.currentOperation ?? "bereit"}</strong>
                </article>
                <article className="metric-card">
                  <span>Dauer</span>
                  <strong>{adminSimulationRun ? `${Math.round(adminSimulationRun.durationMs / 1000)}s` : "—"}</strong>
                </article>
                <article className="metric-card">
                  <span>Heartbeat</span>
                  <strong>{adminSimulationRun?.heartbeatAt ? new Date(adminSimulationRun.heartbeatAt).toLocaleTimeString("de-DE") : "—"}</strong>
                </article>
                <article className="metric-card">
                  <span>Reports</span>
                  <strong>{adminSimulationRun?.reports.summary ? adminSimulationRun.reports.summary.split("/").at(-1) : "—"}</strong>
                </article>
              </div>

              {adminSimulationRun ? (
                <div className="admin-season-sim-report-links">
                  <span className="pill">JSONL: {adminSimulationRun.reports.jsonl}</span>
                  <span className="pill">Summary: {adminSimulationRun.reports.summary}</span>
                </div>
              ) : null}

              <div className="admin-season-sim-issues">
                <div>
                  <strong>Issues</strong>
                  <ul className="warning-list compact-list cockpit-detail-list">
                    {adminSimulationRun?.issues.slice(-8).map((issue: AdminSeasonSimulationRunSummary["issues"][number]) => (
                      <li key={`${issue.at}-${issue.code}-${issue.message}`} className={issue.level === "red" ? "text-negative" : issue.level === "yellow" ? "text-warning" : undefined}>
                        [{issue.level.toUpperCase()}] {issue.phase}: {issue.message}
                      </li>
                    ))}
                    {(adminSimulationRun?.issues.length ?? 0) === 0 ? <li>Keine RED/YELLOW Issues.</li> : null}
                  </ul>
                </div>
                <div>
                  <strong>Letzte Logs</strong>
                  <ul className="warning-list compact-list cockpit-detail-list">
                    {adminSimulationRun?.logs.slice(-20).map((entry: AdminSeasonSimulationRunSummary["logs"][number]) => (
                      <li key={`${entry.at}-${entry.phase}-${entry.message}`}>
                        {new Date(entry.at).toLocaleTimeString("de-DE")} · {entry.phase} · {entry.message}
                      </li>
                    ))}
                    {(adminSimulationRun?.logs.length ?? 0) === 0 ? <li>Noch keine Logs.</li> : null}
                  </ul>
                </div>
              </div>
            </section>
            <details className="panel inset-panel" style={{ marginTop: 16 }}>
              <summary>Technische Übersicht</summary>
              <div className="stats-grid" style={{ marginTop: 12 }}>
                <article className="metric-card">
                  <span>Spieler</span>
                  <strong>{gameState.mappingReport.importedPlayerCount}</strong>
                </article>
                <article className="metric-card">
                  <span>Warnungen</span>
                  <strong>{gameState.mappingReport.warnings.length}</strong>
                </article>
                <article className="metric-card">
                  <span>Rosters</span>
                  <strong>{gameState.rosters.length}</strong>
                </article>
                <article className="metric-card">
                  <span>Transfer Listings</span>
                  <strong>{gameState.transferListings.length}</strong>
                </article>
              </div>
            </details>
          </section>
          ) : null}

          {/* Frueher nur per CSS versteckt: `PlayerGeneratorPanel` wurde damit in JEDER
              Ansicht gemountet und mit dem kompletten Spielerbestand gerendert. Jetzt echtes
              Gate wie bei den uebrigen Views. `id` und `data-testid` bleiben — die
              Perf-Audit-Skripte warten darauf. */}
          {activeView === "generator" ? (
          <section className="panel seite-eigenscroll" id="foundation-generator" data-testid="foundation-generator">
            <div className="panel-header">
              <div className="stack season-panel-head">
                <h2>Player Generator</h2>
                <p className="muted">Lokale Drafts für neue Spieler, ohne produktive Spieler automatisch zu verändern.</p>
              </div>
            </div>

            <PlayerGeneratorPanel
              players={gameState.players}
              disciplines={gameState.disciplines}
              drafts={gameState.seasonState.playerGeneratorDrafts ?? []}
              laufzeitText={(n) => laufzeitKlammerText(gameState, n)}
              teamContexts={playerGeneratorTeamContexts}
              activeTeamId={selectedTeam?.teamId ?? null}
              readOnly={readMeta.readOnly}
              readSourceLabel={readSourceLabel}
              onSaveDrafts={savePlayerGeneratorDrafts}
              onCommitDraft={commitPlayerGeneratorDraft}
            />
          </section>
          ) : null}

          <FoundationShellRouterCockpit
            active={activeView === "cockpit"}
            hostProps={foundationCockpitHostProps}
          />

          {playoffAnsichtOffen ? (
            <PlayoffSpieltag
              gameState={gameState}
              saveId={activeSaveId}
              teamId={activeManagerTeamId}
              withRoomBody={withRoomBody}
              neuLaden={() => foundationMarketV2ShellHostProps.loadSave(activeSaveId)}
              onAufstellen={() => {
                setPlayoffAnsichtOffen(false);
                setFoundationView("lineup", setActiveView);
              }}
              onSchliessen={() => setPlayoffAnsichtOffen(false)}
            />
          ) : null}

          {activeView === "lineup" || activeView === "lineupV2" ? (
          <FoundationLineupPanel
            active
            /**
             * DIE TEAM-ID GEHOERT NICHT IN DIESEN SCHLUESSEL.
             *
             * GEMELDET VON CHRIS: „wenn ich das team wechsel dass die seite aktualisiert und die
             * aufstellung weg ist". Genau das stand hier: aendert sich der Schluessel, baut React
             * `LegacyLineupLabClient` komplett neu auf — mitsamt jeder ungespeicherten Auswahl.
             *
             * Der Neuaufbau war dabei ueberfluessig: der Client reagiert selbst auf ein von aussen
             * geaendertes `defaultTeamId` und laedt den Kontext des neuen Teams. Er ist die
             * einzige der fuenf Groessen, fuer die es diesen eigenen Weg gibt — Spielstand, Saison,
             * Spieltag und Besitzer bleiben drin, dort ist ein Neuaufbau richtig.
             */
            clientKey={`lineup-${activeSaveId}-${gameState.season.id}-${playoffSpieltag ?? gameState.matchdayState.matchdayId}-${effectiveActiveOwnerId}`}
            teamTooltip={
              selectedTeam
                ? `${selectedTeam.name}: Taktik mit Focus Mode — Slots, Kandidaten und Preview.`
                : "Matchday Room für Teamwahl, Slots und Preview."
            }
            client={{
              embedded: true,
              initialSource: "sqlite",
              defaultSaveId: activeSaveId,
              defaultSaveName: activeSaveName,
              defaultSeasonId: gameState.season.id,
              defaultMatchdayId: playoffSpieltag ?? gameState.matchdayState.matchdayId,
              defaultTeamId: activeManagerTeamId,
              highlightMissingSlots: Boolean(lineupFocusRequestKey),
              focusMissingRequestKey: lineupFocusRequestKey,
              draftBoardView: lineupDraftBoardView,
              onDraftBoardViewChange: (view) => {
                setLineupDraftBoardView(view);
                syncFoundationViewInUrl("lineup", view === "formBilanz" ? "formbilanz" : "lineup", null, { push: true });
              },
              formBilanzSlot: <FormBilanzModern gameState={gameState} teamId={activeManagerTeamId} />,
              shellControlledDraftBoardView: true,
              activeOwnerId: effectiveActiveOwnerId,
              manageableTeamIds: foundationManageableTeamIds,
              onTeamChange: (teamId) => setActiveManagerTeam(teamId, "manual_select"),
              playerCatalog: gameState.players,
              onOpenPlayerDetails: (payload) => openPlayerDrawerById(payload.playerId, payload.activePlayerId),
              onOpenTeam: (teamId) => openTeamProfileById(teamId),
              onLineupSaved: handleHumanLineupSaved,
              arenaFolgtNachAbgabe,
              onFormCardPlanSaved: handleFormCardPlanSaved,
              onOpenArena: () => (playoffSpieltag ? setPlayoffAnsichtOffen(true) : setFoundationView("matchdayArena", setActiveView)),
              // Prüfung (16.12.): Forderungen stehen im Kader der Teamseite, Reiter Kader.
              onOpenTeamForderungen: () => {
                foundationTeamsViewHostProps.onSelectTeam?.(activeManagerTeamId);
                foundationTeamsViewHostProps.setSelectedTeamDetailTab?.("roster");
                setFoundationView("teams", setActiveView);
              },
              onOpenNachDemSpieltag: () => setFoundationView("nachDemSpieltag", setActiveView),
              roomContext,
            }}
          />
          ) : null}

          {/* SAISONSTART (25.12.): vor Spieltag 1 erst die offenen Wahlen, dann die Arena. Nur allein am Rechner: im gemeinsamen Raum wartet
              keiner auf die Wahl eines anderen. */}
          {activeView === "matchdayArena" && arenaHaltSchritt && activeManagerTeamId ? (
            <div className="saisonstart-halt" data-testid="saisonstart-halt">
              <SaisonstartSammel schritt={arenaHaltSchritt} gameState={gameState} teamId={activeManagerTeamId} onUebernehmen={saisonstartUebernehmen} onSelbstWaehlen={saisonstartSelbstWaehlen} />
            </div>
          ) : null}
          {saisonstartFenster && activeManagerTeamId && kannVerwaltenAktivesTeam ? (
            <div className="saisonstart-schleier">
              <SaisonstartSammel
                schritt={saisonstartFenster}
                gameState={gameState}
                teamId={activeManagerTeamId}
                onUebernehmen={saisonstartUebernehmen}
                onSelbstWaehlen={saisonstartSelbstWaehlen}
                onSchliessen={() => setSaisonstartFenster(null)}
              />
            </div>
          ) : null}

          {activeView === "matchdayArena" && !arenaHaltSchritt ? (
          <div id="foundation-matchday-arena" data-testid="foundation-matchday-arena">
          <RaumSpieltagVorbei
            aktiv={istRaumGast}
            matchdayId={gameState.matchdayState?.matchdayId ?? null}
            saisonLaeuft={(gameState.gamePhase ?? "season_active") === "season_active"}
            // DIE BESTEN (26.12.): auch der Mitspieler sieht in Kalender-Spielen zuerst die Bestenliste.
            onWeiter={() => setFoundationView(zeigtDieBesten(gameState) ? "nachDemSpieltag" : "homeV2", setActiveView, { push: true })}
          />
          {/* Arena = die (ehemalige) Disziplin-Bühne. Der View bleibt `matchdayArena`
              (überall im Season-Flow verdrahtet), rendert aber jetzt die native Bühne.
              Die Landmark-ID `foundation-matchday-arena` bleibt am Container (Scroll-Target
              via getFoundationViewScrollTarget + Gameplay-Smoke-Locator).
              Es gibt keinen Abschluss-Knopf mehr: Jede zu Ende gespielte Disziplin bucht
              sich selbst (onCommitDiscipline) — nach D1 als halber Spieltag, nach D2 samt
              Preisgeld und Spieltagswechsel. Der eigene Advance-Button der Bühne bleibt
              damit unnötig (onAdvanceMatchday=null). Die alte Arena-Panel-UI
              (matchday-arena-v2) wurde entfernt. */}
          <FoundationDisciplineStageHost
            gameState={gameState}
            selectedTeamId={selectedTeamId}
            activeManagerTeamId={activeManagerTeamId}
            saveId={activeSaveId}
            seasonId={gameState.season.id}
            matchdayId={gameState.matchdayState.matchdayId}
            // Kanonische, ligaweite OVR/Rang-Karte (Server-Slice, volles Save) — dieselbe
            // Quelle, aus der Kader/Spielerprofil/Ranglisten lesen. Ohne sie rechnet die
            // Buehne selbst aus dem kompakten Client-Payload nach (siehe
            // docs/CLIENT_PAYLOAD_LEERE_ABLEITUNGEN.md) und weicht von "der einen OVR" ab.
            canonicalRatingByPlayerId={playerRatingsById}
            // Der Spieltagswechsel gehoert in die Arena, nicht in einen Kasten darunter.
            // Vorher stand er in der "Spieltagsergebnis"-Sektion — die ist entfernt, und
            // damit waere der Spieltag aus dem normalen Spielverlauf nicht mehr
            // abschliessbar gewesen (man landete im Cockpit und hing dort fest).
            //
            // Gate wie zuvor ueber `canAdvanceMatchdayFromStep`: "ready" allein genuegt
            // NICHT — der Schritt steht auf "warning", sobald das Board gerissene
            // Saisonziele meldet. Das ist eine Mitteilung, kein Hindernis. Ist der
            // Spieltag noch nicht gewertet, gibt es keinen Knopf (null), und die Buehne
            // zeigt stattdessen ihren Hinweis.
            //
            // Aufruf ueber `finishMatchdayAndAdvance` statt direkt ueber
            // `runCockpitMatchdayAdvance`: der reine Aufruf verschluckte eine Ablehnung
            // (422 mit `blockingReasons`) vollstaendig. Der Knopf wurde kurz grau und
            // danach war der Spieltag trotzdem derselbe — von aussen nicht von "Knopf tut
            // nichts" zu unterscheiden. Der Wrapper meldet Start, Erfolg und Ablehnung
            // mit Begruendung zurueck (aus beiden Ablagen der Route plus Warnungen) und
            // raeumt die alten Flow-Haken weg. Bewusst OHNE `?.`: ein fehlender Handler
            // ist ein Fehler und soll knallen, nicht still nichts tun.
            //
            // Die NAVIGATION nach dem Abschluss stand frueher hier. Sie ist in
            // `finishMatchdayAndAdvance` gewandert — nicht in die Spieltags-Logik, sondern
            // nur eine Ebene hoch in denselben Shell-Body-Scope. Grund: das globale
            // "Weiter" schliesst denselben Spieltag ab und hatte die Kopie nicht, also
            // stand man je nach geklicktem Knopf woanders. Ein Ziel, eine Stelle.
            // Bewusst `await` und bewusst OHNE `?.`: die Buehne haelt ihren Knopf so lange auf
            // "schaltet weiter…", und ein fehlender Handler soll knallen statt still nichts zu tun.
            onAdvanceMatchday={
              canAdvanceMatchdayFromStep(matchdayAdvanceStep)
                ? async (optionen?: { ohneWarten?: boolean }) => {
                    await finishMatchdayAndAdvance(optionen);
                  }
                : null
            }
            onCommitDiscipline={commitArenaDiscipline}
            onPrepareDiscipline={prepareArenaDiscipline}
            onOpenPlayer={(playerId) => openPlayerDrawerById(playerId)}
            onOpenTeam={(teamId) => openTeamDrawerById(teamId)}
            // S3 Pre-Matchday: „Einsatzliste öffnen →" ist der Held vor dem Anpfiff.
            // History-Push wie bei den Home-Schnellsprüngen, damit „Zurück" wieder
            // in der Arena landet.
            onOpenLineup={() => setFoundationView("lineup", setActiveView, { push: true })}
            onOpenLineupForTeam={(teamId) => {
              setActiveManagerTeam(teamId, "manual_select");
              setFoundationView("lineup", setActiveView, { push: true });
            }}
            roomContext={roomContext}
          />
              {/* Die "Spieltagsergebnis"-Sektion ist entfernt: sie wiederholte, was die
                  Arena und der Saisonstand ohnehin zeigen, und war der Grund, warum der
                  Spieltagswechsel unterhalb der Buehne versteckt lag. Der Knopf sitzt
                  jetzt in der Arena (onAdvanceMatchday oben). */}
          </div>
          ) : null}

          {activeView === "nachDemSpieltag" ? <NachDemSpieltagHost {...foundationNachDemSpieltagProps} /> : null}

          {/* SAISONABSCHLUSS. Sichtbar, sobald die Saison durch ist — genau dann, wenn der
              Flow bisher ins Cockpit zeigte. Steht UEBER der Tabelle, weil am Saisonende
              nicht der Tabellenstand die Frage ist, sondern "was jetzt". */}
          {/* Sichtbar in JEDER Saisonende-Phase, nicht nur in den ersten beiden. Vorher stand
              hier `season_completed || season_review` — die Liste verschwand also genau dann,
              wenn der Spieler ueber den Rueckblick hinaus war und die restlichen Schritte
              (Transferfenster, Vertraege, neue Saison) noch offen hatte. */}
          {/* KARRIEREENDEN (21.12.): in der Station nach der Spielerentwicklung steht die Uebersicht an Stelle von Saisonabschluss und Tabelle (eigener Bildschirm, Mockup 21.12.). */}
          {activeView === "seasonV2" && gameState.gamePhase === "karriereenden" && karriereendenZeigen(gameState) ? (
            <KarriereendenUebersicht
              gameState={gameState}
              activeTeamId={activeManagerTeamId}
              busy={Boolean(preSeasonWorkflowBusy) || cockpitBusyKey != null}
              readOnly={readMeta.readOnly}
              nurHost={istRaumGast}
              onWeiter={() => void runSeasonTransition("open_transfer_window")}
              onOpenPlayer={(playerId) => void openPlayerDrawerById(playerId)}
            />
          ) : null}

          {activeView === "seasonV2" && isSeasonEndPhase(gameState.gamePhase) && !(gameState.gamePhase === "karriereenden" && karriereendenZeigen(gameState)) ? (
            <FoundationSeasonFinalePanel
              gameState={gameState}
              activeTeamId={activeManagerTeamId}
              /* „Erledigt" heisst: das Sponsorgeld ist auf dem Konto — nicht bloss,
                 dass der Schritt schon einmal ausgeloest wurde. Ein Spielstand, in dem
                 der Schritt vor der Buchungs-Reparatur lief, traegt ein Audit-Log ohne
                 Zahlung; dort muss der Knopf wieder anfassbar sein. */
              seasonEndPayoutStatus={getSeasonEndPayoutStatus(gameState, gameState.season.id)}
              developmentApplied={(gameState.playerProgressionEvents ?? []).some(
                (event: { seasonId: string }) => event.seasonId === gameState.season.id,
              )}
              nextSeasonReady={Boolean(preSeasonWorkflowFeed?.ok)}
              busy={Boolean(preSeasonWorkflowBusy) || cockpitBusyKey != null}
              readOnly={readMeta.readOnly}
              onApplyPrize={async () => {
                try {
                  const ergebnis = await runCockpitCashApply(true);
                  return !ergebnis || ergebnis.applied ? null : abrechnungNichtGebuchtText(ergebnis);
                } catch {
                  return "Die Abrechnung ist nicht bestätigt: Vom Server kam keine lesbare Antwort. Bitte die Seite neu laden und prüfen, ob sie schon gebucht ist.";
                }
              }}
              onLoadNextSeasonPreview={async () => {
                const antwort = await runPreSeasonWorkflowPreview();
                return Boolean(antwort && !antwort.error && antwort.summary?.ok);
              }}
              // Die Rückfrage vor dem Start stellt das Panel selbst (Spielfenster statt Browser-Dialog).
              onStartNextSeason={() => void runPreSeasonNextSeasonSetup()}
              onOpenDevelopment={() => setFoundationView("trainingCompact", setActiveView, { push: true })}
              onOpenRoster={() => setFoundationView("teams", setActiveView, { push: true })}
              onOpenTransferWindow={() => void runSeasonTransition("open_transfer_window")}
              onOpenWechselFenster={() => void runSeasonTransition("open_wechsel_window")}
              onOpenTransfermarkt={() => setFoundationView("marketV2", setActiveView, { push: true })}
              saveId={activeSaveId}
              onWechselLaufFertig={() => void foundationMarketV2ShellHostProps.loadSave(activeSaveId)}
              /* Ohne diese vier Zeilen ist jede Ablehnung des Servers auf dieser Seite
                 unsichtbar — der Knopf tut dann scheinbar nichts. Siehe die Prop-Doku im
                 Panel. */
              workflowError={preSeasonWorkflowError ?? props.seasonTransitionError ?? null}
              workflowBlockingReasons={preSeasonWorkflowFeed?.blockingReasons ?? []}
              sponsorChoicePending={Number(
                preSeasonWorkflowFeed?.steps?.find(
                  (step: PreSeasonWorkflowStepSummaryResponse) => step.stepId === "sponsor_choice",
                )?.summary?.manualPending ?? 0,
              )}
              onOpenSponsors={() => openPrizeFinanceView()}
              nurHost={istRaumGast}
              /* VERLÄNGERN ODER FREIGEBEN (Chris 19.11.): s. `vertragVerlaengern`/`vertragFreigeben` oben. */
              onRenewPlayer={vertragVerlaengern}
              onReleasePlayer={vertragFreigeben}
              vertragsFehler={contractRenewalError ? String(contractRenewalError) : null}
              vertragsMeldung={props.contractRenewalMessage ? String(props.contractRenewalMessage) : null}
            />
          ) : null}

          {(activeView === "seasonV2" && !(gameState.gamePhase === "karriereenden" && karriereendenZeigen(gameState))) ? (
            <FoundationSeasonV2Panel
              active={activeView === "seasonV2"}
              selectedSeasonId={seasonOverviewSeasonId}
              selectedSeasonLabel={selectedSeasonOverviewLabel}
              sourceLabel={seasonOverviewSourceLabel}
              sourceBadgeLabel={getViewSourceBadgeLabel("seasonV2", activeContextMeta)}
              isArchived={isViewingArchivedSeason}
              /* B5: „archiviert" und „durch" sind zwei verschiedene Aussagen. Ohne diese Zeile
                 fiel die abgeschlossene Saison des Spielstands in den Zweig „Saison läuft" —
                 direkt unter der Ueberschrift „Saison abgeschlossen". */
              isSeasonEnded={isSeasonEndPhase(gameState.gamePhase)}
              {...saisonstandPlayoff(gameState, seasonOverviewSeasonId, isViewingArchivedSeason)}
              playoffArena={
                isViewingArchivedSeason || readMeta.readOnly || readMeta.source === "prisma"
                  ? null
                  : {
                      gameState,
                      saveId: activeSaveId,
                      teamId: activeManagerTeamId,
                      menschTeamIds: getManualControlTeamIds(gameState),
                      withRoomBody,
                      neuLaden: () => foundationMarketV2ShellHostProps.loadSave(activeSaveId),
                    }
              }
              seasonOptions={seasonOverviewOptions}
              selectedTeamSummary={seasonV2SelectedTeamSummary}
              leaderTeam={seasonV2LeaderTeam}
              momentumTeam={seasonV2MomentumTeam}
              pressureTeam={seasonV2PressureTeam}
              topPlayer={seasonV2TopPlayers[0] ?? null}
              standingsRows={seasonV2StandingsRows}
              spieltage={seasonV2Spieltage}
              currentMatchdayId={gameState.matchdayState.matchdayId}
              topPlayers={seasonV2TopPlayers}
              teamTopPlayersByColumn={seasonV2TeamTopPlayersByColumn}
              teamFormCardBonusByTeamId={seasonV2FormCardBonusByTeamId}
              teamFormCardStrafeByTeamId={seasonV2FormCardStrafeByTeamId}
              areaVerhaeltnisByTeamId={seasonV2AreaVerhaeltnisByTeamId}
              teamBilanzByTeamId={seasonV2TeamBilanzByTeamId}
              teamStrengthRankByTeamId={seasonV2TeamStrengthRankByTeamId}
              spielplanDisziplinen={disziplinReihenfolgeAusSpielplan(getSeasonDisciplineSchedule(gameState, { saveId: activeSaveId }))}
              teamStrengthValueByTeamId={seasonV2TeamStrengthValueByTeamId}
              verlauf={seasonV2Verlauf}
              matchwinner={seasonV2Matchwinner}
              playerRows={seasonV2PlayerRows}
              gmRows={seasonV2GmRows}
              archiveRows={seasonV2ArchiveRows}
              disciplineLeaders={seasonV2DisciplineLeaders}
              rivalTeamIds={activeTeamRivalIds}
              isLoading={seasonStandingsLoading}
              weltQuelle={gameState}
              saveId={activeSaveId || null}
              ownTeamId={activeManagerTeamId ?? selectedTeamId ?? null}
              onChangeSeason={(seasonId) => {
                setSeasonOverviewSeasonId(seasonId);
                void reloadSeasonStandingsOverview(seasonId);
              }}
              onOpenTeam={(teamId) => openTeamProfileById(teamId)}
              onOpenPlayer={(playerId) => void openPlayerDrawerById(playerId)}
              onOpenRanks={() => setFoundationView("ranks", setActiveView)}
              onOpenBestenliste={() => setFoundationView("leagueLeaders", setActiveView)}
              // Der Knopf heisst "Sponsoren" (SeasonStandingsNewLook.tsx) — er muss auch dorthin
              // fuehren. Bis hierher zwang er die Preisgeld-Ansicht auf, die weder Namen noch
              // Seltenheit zeigt, und aus der es seit dem Wegfall des Umschalters keinen Rueckweg gab.
              onOpenPrize={() => openPrizeFinanceView()}
            />
          ) : null}

          <FoundationShellRouterSeasonPreview
            active={activeView === "seasonPreview"}
            hostProps={foundationSeasonPreviewHostProps}
          />

          {activeView === "players" ? (
            <SpielerModern
              {...foundationSpielerModernProps}
              rows={sortedPlayersTableRows}
              gameState={gameState}
              playerScope={playerScope}
              onChangeScope={() => setPlayerScope("all")}
              playerTeamFilter={playerTeamFilter}
              onChangeTeamFilter={setPlayerTeamFilter}
              playerClassFilter={playerClassFilter}
              onChangeClassFilter={setPlayerClassFilter}
              openPlayerDrawerById={openPlayerDrawerById}
              openTeamProfileById={openTeamProfileById}
            />
          ) : null}

          {activeView === "ranks" ? <FoundationRanksHost {...foundationRanksHostProps} /> : null}

          {activeView === "leagueLeaders" ? <FoundationLeagueLeadersHost {...foundationLeagueLeadersHostProps} onOpenTeam={(teamId: string) => openTeamProfileById(teamId)} /> : null}

          {activeView === "recordsLegends" ? <FoundationRecordsLegendsHost {...foundationLeagueLeadersHostProps} onOpenTeam={(teamId: string) => openTeamProfileById(teamId)} /> : null}
          {activeView === "allTimeTable" ? <FoundationAllTimeTableHost {...foundationAllTimeTableHostProps} /> : null}
          {activeView === "seasonArchive" ? <FoundationSeasonArchiveHost {...foundationSeasonArchiveHostProps} /> : null}

          {activeView === "saisonFeier" || activeView === "erinnerungsfotos" ? (
            <SaisonendeFeier {...saisonendeFeierProps} start={activeView === "erinnerungsfotos" ? "galerie" : "feier"} />
          ) : null}

          {activeView === "klubAkte" ? (
            <KlubAkteSeite
              gameState={gameState}
              meinTeamId={activeManagerTeamId}
              onOpenTeam={(teamId) => openTeamProfileById(teamId)}
              onOpenMarkt={() => setFoundationView("marketV2", setActiveView, { push: true })}
              onAntwort={async (gegenTeamId, anrufId, ja) => {
                const ergebnis = await sendeKlubGespraech({ aktion: ja ? "annehmen" : "ablehnen", gegenTeamId, anrufId });
                return ergebnis.success ? null : (ergebnis.error ?? "Das geht gerade nicht.");
              }}
            />
          ) : null}

          {activeView === "weltkarte" ? (
              <WeltkarteSeite
                spieler={gameState.players}
                onOpenPlayer={(playerId) => openPlayerDrawerById(playerId)}
                spielstand={gameState}
                meinTeamId={activeManagerTeamId ?? null}
                onOpenTeam={(teamId) => openTeamProfileById(teamId)}
              />
            ) : null}

          {activeView === "diszis" ? (
            <SpielplanModern
              {...spielplanModernProps}
              onNavigate={(ziel) => setFoundationView(ziel, setActiveView, { push: true })}
            />
          ) : null}
          {activeView === "zeitung" ? (
            <div id="foundation-zeitung">
              <ArenaboteSeite {...arenaboteProps} onScouting={() => setFoundationView("scoutingCenterV2", setActiveView, { push: true })} />
            </div>
          ) : null}
          {/* S4/A4 (Audit Spieltag): Der frühere Standalone-View `disciplineStage` ist
              entfallen — die Bühne rendert jetzt im `matchdayArena`-View (siehe oben).
              Wer diese Ansicht trotzdem ansteuert (alter Link/Lesezeichen), bekam bis
              hierher eine komplett leere Fläche ohne Text, ohne Hinweis, ohne Weg
              zurück — eine echte Sackgasse. `VeloPendingRanking` ist genau für erklärte
              Leerzustände gebaut (siehe Arena-Pre-Matchday, S3) — hier ohne Slots, nur
              Titel + Erklärung + ein echter Weg weiter in die Arena. */}
          {activeView === "disciplineStage" ? (
            <div className="foundation-discipline-stage-redirect" data-testid="foundation-discipline-stage-redirect">
              <VeloPendingRanking
                eyebrow="Disziplin-Bühne"
                title="Diese Ansicht ist umgezogen"
                note="Die Bühne läuft jetzt direkt in der Spieltags-Arena — als eigene Ansicht gibt es sie nicht mehr. Dort siehst du Startbereitschaft, laufende Disziplinen und die Spieltags-Wertung an einem Ort."
                meta={
                  <button
                    type="button"
                    className="nl-result-button is-primary"
                    onClick={() => setFoundationView("matchdayArena", setActiveView, { push: true })}
                  >
                    Zur Arena →
                  </button>
                }
                data-testid="discipline-stage-redirect-pending-ranking"
              />
            </div>
          ) : null}

          {activeView === "prize" ? (
            <StartZielLeiste
              gameState={gameState}
              teamId={activeManagerTeamId}
              ohneGeldKnopf
              aktiv={startStand?.vorstandOffen ? "vorstand" : "sponsor"}
              weiter={
                anderesTeamWeiter ??
                (startStand?.vorstandOffen
                  ? { label: "Erst zum Vorstand", onClick: () => geheZuStartSchritt("vorstand") }
                  : startStand && !startStand.sponsorOffen
                    ? { label: "Weiter: Scouting", onClick: () => geheZuStartSchritt("scouting") }
                    : null)
              }
              offenText={anderesTeamWeiter ? eigeneOffenText(startOffenStand) : null}
            />
          ) : null}
          <FoundationShellRouterPrize
            active={activeView === "prize"}
            hostProps={foundationPrizeFinanceShellHostProps}
          />

          <FoundationShellRouterMarketV2
            active={isTransferMarketViewActive}
            hostProps={{ ...foundationMarketV2ShellHostProps, angebotWeg, openTransferliste: setTransferlisteSpielerId }}
          />

          <FoundationShellRouterMarketSell
            active={isMarketSellPanelOpen}
            hostProps={{
              readMetaSource: readMeta.source,
              saveId: activeSaveId,
              roomContext,
              openTransferliste: setTransferlisteSpielerId,
              selectedTeam: selectedTeam ?? null,
              marketSellPreview,
              marketSellSubject,
              marketSellBusy,
              marketSellError,
              marketSellSuccess,
              marketSellRiskAcknowledged,
              onMarketSellRiskAcknowledgedChange: setMarketSellRiskAcknowledged,
              playerRatingsById,
              playerSeasonPerformanceMap,
              derivationsInput: {
                gameState,
                selectedTeamId: selectedTeam?.teamId ?? "",
                getPlayerDisplayMarketValue,
                getRosterEntryDisplayMarketValue,
                getRosterEntryDisplaySalary,
                getPlayerDisplayMarketValueDelta,
                getRosterEntrySalaryDelta,
              },
              closeMarketSellModal,
              confirmTransfermarktSell,
              vormerkenTransfer,
              retryMarketSellPreview,
            }}
          />

          <FoundationShellRouterHistoryV2
            active={activeView === "history" || activeView === "historyV2"}
            hostProps={foundationHistoryV2HostProps}
          />

          {/* Finanzen und Kredite (22.11.): „Kredite“ in der Navigation springt auf den Reiter Kredite der Finanzseite (eine Seite, ein Reiter).
              saveId: Seed fürs Season-Ökonomie-Fenster (Salary-Factor-Chip) — muss die echte activeSaveId sein, damit Finanzen dieselben
              Faktoren zeigen wie Briefing + KI. */}
          {activeView === "finances" || activeView === "credits" ? (
            <FoundationFinancesHost
              key={activeView}
              gameState={gameState}
              teamId={activeManagerTeamId}
              viewerOwnerId={effectiveActiveOwnerId}
              saveId={activeSaveId}
              onOpenTeam={(teamId) => openTeamProfileById(teamId)}
              onVorstandAktion={vorstandBudgetAktion}
              onArenaAktion={arenaAktion}
              onOpenOffice={() => navigateHomeTab("office")}
              kannVerwalten={kannVerwaltenAktivesTeam}
              onKreditAufnehmen={originateLoanForActiveTeam}
              onKreditAbloesen={repayLoanEarlyForActiveTeam}
              startAnsicht={activeView === "credits" ? "kredite" : undefined}
            />
          ) : null}

          {/* Marketing (22.11.): nur der eigene Kader des AKTIVEN Managers, je Manager getrennt. */}
          {activeView === "marketing" ? <FoundationMarketingHost gameState={gameState} teamId={activeManagerTeamId} onAktion={marketingAktion} kannSchreiben={kannVerwaltenAktivesTeam} onOpenPlayer={(playerId) => openPlayerDrawerById(playerId)} /> : null}

          {activeView === "ausruestung" ? (
            <FoundationAusruestungHost
              gameState={gameState}
              teamId={activeManagerTeamId}
              onAktion={ausruestungAktion}
              kannVerwalten={kannVerwaltenAktivesTeam}
            />
          ) : null}

          {/* Der Changelog braucht keinen Spielstand — er liest die zur Build-Zeit generierte Datei. */}
          {activeView === "changelog" ? <div className="seite-eigenscroll"><FoundationChangelogHost /></div> : null}
          {activeView === "battleArena" ? (
            <div className="seite-eigenscroll">
              <FoundationBattleArenaHost
                gameState={gameState}
                activeManagerTeamId={activeManagerTeamId}
                saveId={activeSaveId}
              />
            </div>
          ) : null}

          {/* Der Debug-Block hing bis hierher nur an einer CSS-Klasse (`getViewClass` gibt
              lediglich `foundation-section-hidden` zurueck). Das hiess: der komplette
              GameState wurde bei JEDEM Render JEDER Ansicht durch `JSON.stringify` geschickt
              — bei einem echten Save sind das zweistellige Megabyte Text pro Render, die
              niemand je zu sehen bekam. Jetzt haengt er an einem echten Gate und nutzt das
              vorhandene `FoundationDebugGameStatePanel`, das ohnehin schon die bessere
              Darstellung mitbringt (Zusammenfassung statt Rohtext, volles JSON erst auf
              Klick und bei 2 MB abgeschnitten). */}
          {activeView === "debug" ? <FoundationDebugGameStatePanel gameState={gameState} /> : null}

      </div>
      </>
      )}
      </FoundationShell>
      {/* VERHANDLUNGSTISCH: ein Fenster für jede Angebotskarte, geöffnet über `oeffneAngebotsTisch` (`lib/foundation/angebots-tisch-ruf.ts`). */}
      <AngebotsTischHost
        sende={async (daten) => {
          if (!activeManagerTeamId || readMeta.readOnly || readMeta.source === "prisma") return { success: false, error: "not_available" };
          const antwort = await fetch("/api/transfermarkt/angebote", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(withRoomBody({ saveId: activeSaveId, teamId: activeManagerTeamId, source: readMeta.source, ...daten })),
          });
          const ergebnis = await antwort.json();
          if (daten.aktion === "tisch_zug") await foundationMarketV2ShellHostProps.loadSave(activeSaveId);
          return ergebnis;
        }}
        onSpieler={(playerId) => void props.openPlayerProfileById?.(playerId, null, { tab: "contract", push: true })}
      />
      {/* KLUBGESPRÄCH: geöffnet über `oeffneKlubGespraech` (`lib/foundation/klub-gespraech-ruf.ts`). */}
      <LeiheHost sende={sendeLeihe} />
      <KlubGespraechHost
        sende={sendeKlubGespraech}
        kopf={
          activeManagerTeamId ? (
            <>
              <FoundationKopfKennzahlen
                gameState={gameState}
                teamId={activeManagerTeamId}
                playerRatingsById={kopfRatingsById}
                kasseLabel={formatNlCoins(gameState.teams.find((t: { teamId: string }) => t.teamId === activeManagerTeamId)?.cash ?? 0)}
              />
              <div className="woche">
                <small>{pausenKopf?.klein ?? `Saison ${Number(/(\d+)$/.exec(gameState.season.id)?.[1] ?? 1)} · Spieltag`}</small>
                <b>{pausenKopf?.gross ?? `${gameState.season.currentMatchday} / ${gameState.season.matchdayIds?.length || 20}`}</b>
              </div>
            </>
          ) : null
        }
        onTransfertisch={() => setFoundationView("marketV2", setActiveView, { push: true })}
      />
    </main>
    </AbschlussBewertungenProvider>
  );
}
