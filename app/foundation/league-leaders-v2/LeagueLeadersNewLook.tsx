"use client";

import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import {
  NlCard,
  NlMedalBadge,
  NlRankingDrawer,
  NlSkeletonCard,
  NlSubTabs,
  NlTable,
  StatChip,
  StatChipRow,
  formatNlMoney,
  formatNlNumber,
  formatNlSignedMoney,
  nlToneClass,
  type NlRankingDrawerRow,
  type NlTableColumn,
  type NlTableSortDirection,
  type NlTone,
} from "@/components/foundation/new-look";
import { VeloPendingRanking, type VeloPendingRankingSlot } from "@/components/foundation/velo-ui";
import { getLeagueOf, isLeagueSplitActive, type LeagueTier } from "@/lib/season/league-split";
import type { LeagueLeadersClientProps } from "@/app/foundation/league-leaders-v2/LeagueLeadersClient";
import BudgetedMediaImage from "@/components/foundation/BudgetedMediaImage";
import PlayerStarFrame from "@/components/foundation/player-portrait-card/PlayerStarFrame";
import { getPlayerPortraitBrowserUrl } from "@/lib/data/mediaAssets";
import {
  isLeagueLeaderCategoryPending,
  LEAGUE_LEADER_DEFAULT_LIMIT,
  type LeagueLeaderCategory,
  type LeagueLeaderEntry,
  type LeagueLeaderTone,
} from "@/lib/foundation/league-leaders-service";
import { buildPreviousSeasonPodium } from "@/lib/foundation/ranks-previous-season-podium";
import { LeagueTierBadge } from "@/components/foundation/LeagueTierBadge";
import { formatLeagueTierLabel } from "@/lib/season/league-history";
import { useFoundationStateOptional } from "@/lib/foundation/foundation-state-context";
import { getPlayerStarTier, type PlayerStarTier } from "@/lib/foundation/player-star-tier";
import {
  buildLeagueRecordsHallOfFame,
  type LeagueRecordsHallOfFame,
  type PlayerCareerLeaderRow,
} from "@/lib/foundation/league-records-hall-of-fame";
import {
  buildLeagueSeasonBests,
  buildOwnTeamLeaderboardFootprint,
  type LeagueSeasonBests,
  type OwnTeamLeaderboardFootprint,
} from "@/lib/foundation/league-season-bests";
import {
  buildLeagueSeasonAwards,
  type LeagueSeasonAward,
  type LeagueSeasonAwards,
} from "@/lib/foundation/league-season-awards";
import {
  buildEternalPlayerTable,
  type EternalPlayerScope,
  type EternalPlayerStatus,
} from "@/lib/foundation/eternal-player-table";
import { buildLeagueLegends } from "@/lib/foundation/league-legend-criteria";
import { buildLeagueRecordBook } from "@/lib/foundation/league-record-book";
import {
  buildPlayerAllTimeDisciplineStats,
  type PlayerAllTimeDisciplineRow,
  type PlayerAllTimeStatCell,
} from "@/lib/foundation/player-all-time-discipline-stats";
import {
  SEASON_DISCIPLINE_AREA_GROUPS_IN_STANDARD_ORDER,
  SEASON_DISCIPLINE_LABELS,
  type SeasonDisciplineAreaId,
  type SeasonDisciplineKey,
} from "@/lib/season/season-discipline-area-groups";
import type { GameState } from "@/lib/data/olyDataTypes";
import { saisonAnzeige } from "@/lib/season/season-label";
import {
  buildLeagueAchievements,
  getLeagueAchievementGroupLabel,
  type LeagueAchievement,
  type LeagueAchievements,
} from "@/lib/foundation/league-achievements";

/**
 * "Neuer Look" Liga-Leaders — Kategorie-Karten mit Leader-Podium (flag-gated, additiv).
 *
 * Wird nur gerendert, wenn der Runtime-Flag (`useNewLook`) aktiv ist —
 * `LeagueLeadersClient` fällt ohne Flag unverändert auf die bestehenden
 * Listen zurück. Konsumiert exakt dieselben Props/Daten (Kategorien,
 * `displayValue`, `onOpenPlayer`, Own-Team-Markierung).
 *
 * Die Einordnungs-Zeile pro Kategorie (Leader / Median / "Dein Bester")
 * ist komplett aus `category.entries` berechnet — inkl. des absoluten
 * `entry.rank` des besten eigenen Spielers, wenn er gelistet ist.
 *
 * Spieler-Portraits werden über `entry.playerId` aufgelöst — derselbe
 * Mechanismus (`getPlayerPortraitBrowserUrl` + `BudgetedMediaImage`) wie in
 * der Spieler-Tabelle/dem Leader-Podium (siehe `FoundationPlayersTableNewLook`
 * / `FoundationPlayersLeaderPodium`). Ohne auflösbares Portrait (oder bei
 * Ladefehler) fällt jeder Avatar ehrlich auf die Initialen zurück.
 *
 * Bewusst weggelassen, weil es dafür keine echten Daten gibt:
 * - keine Rang-Bewegung/Trends (nicht in den Props vorhanden).
 *
 * "Dein Bester" nannte hier frueher keinen Rang, sondern nur "außerhalb Top N" — damals lagen
 * wirklich nur fünf Plätze vor, und ein geratener Rang wäre eine Falschaussage gewesen. Seit
 * die Kategorie ihre vollständige Rangliste mitliefert (`fullEntries`), ist der echte Rang
 * bekannt und steht dort: "#87 · Name".
 */

const NL_LEADER_TONE_MAP: Record<LeagueLeaderTone, NlTone> = {
  total: "accent",
  pow: "pow",
  spe: "spe",
  men: "men",
  soc: "soc",
  mvs: "warn",
  ovr: "accent",
  training: "good",
  // Der Aufsteiger sticht bewusst mit dem Akzent heraus und nicht mit "good" wie Training:
  // Training ist eine Prognose, Most Improved ist bereits geliefert.
  improved: "accent",
};

/**
 * Leerzustands-Slots je Kategorie — freigegebener Entwurf `leagueLeaders-v2.html`,
 * Abschnitt „Noch zu vergeben": Kurzzeichen im gestrichelten Ring, voller Name als
 * Unterzeile (Audit-Befund 5: PPS/MVS standen unerklärt), Achs-Kategorien mit
 * ihrem Farbpunkt (dieselben Tokens wie überall: --nl-pow/--nl-spe/--nl-men/--nl-soc).
 * Unbekannte Kategorie-IDs fallen auf ihr eigenes Label zurück — nichts erfunden.
 */
const NL_LEADERS_PENDING_SLOT_CONFIG: Record<string, { ring: ReactNode; label: string; dotColor?: string }> = {
  pps: { ring: "PPS", label: "Punktebeitrag gesamt" },
  pow: {
    ring: (
      <>
        PP
        <br />
        POW
      </>
    ),
    label: "Power-Achse",
    dotColor: "var(--nl-pow)",
  },
  spe: {
    ring: (
      <>
        PP
        <br />
        SPE
      </>
    ),
    label: "Speed-Achse",
    dotColor: "var(--nl-spe)",
  },
  men: {
    ring: (
      <>
        PP
        <br />
        MEN
      </>
    ),
    label: "Mental-Achse",
    dotColor: "var(--nl-men)",
  },
  soc: {
    ring: (
      <>
        PP
        <br />
        SOC
      </>
    ),
    label: "Social-Achse",
    dotColor: "var(--nl-soc)",
  },
  mvs: { ring: "MVS", label: "Marktwert-Score" },
  ovr: { ring: "OVR", label: "Gesamtstärke" },
  training: { ring: "SP", label: "Trainings-Fortschritt" },
  mostImproved: { ring: "MI", label: "Most Improved" },
};

/**
 * WIE DIE KATEGORIE ZUSTANDE KOMMT — in einem Satz, am Kopf jeder Karte.
 *
 * CHRIS (Ticket #41): „Wir brauchen noch eine erklärung wie Most Improved Player sich
 * zusammensetzt!"
 *
 * Die Frage stellt sich bei jeder Kategorie, nicht nur bei dieser. „Most Improved" ist nur die
 * auffaelligste, weil ihr Ergebnis am wenigsten vorhersagbar ist: der Sieger hat oft weder den
 * hoechsten OVR noch die meisten Punkte. Eine Rangliste, deren Regel man nicht kennt, liest sich
 * wie eine Behauptung.
 *
 * Der Text ist die KURZFASSUNG der Rechnung, nicht eine zweite Rechnung. Die Herleitung steht
 * jeweils dort, wo gerechnet wird — fuer Most Improved ausfuehrlich in
 * `lib/foundation/most-improved-service.ts`.
 */
const NL_LEADERS_ERKLAERUNG: Record<string, string> = {
  pps: "Summe aller Player-Points der Saison — der Anteil des Spielers an den Punkten des Teams.",
  pow: "Player-Points, die der Spieler in Power-Disziplinen geholt hat.",
  spe: "Player-Points aus Speed-Disziplinen.",
  men: "Player-Points aus Mental-Disziplinen.",
  soc: "Player-Points aus Social-Disziplinen.",
  mvs: "Marktwert-Score: der Marktwert des Spielers, umgerechnet auf eine ligaweit vergleichbare Skala.",
  ovr: "Gesamtstärke aus allen Attributen, normalisiert über die ganze Liga.",
  training: "Attributpunkte, die der Spieler in der Saisonende-Entwicklung dazugewonnen hat.",
  mostImproved:
    "Sprung der Feldposition: mittlere Platzierung der zweiten Saisonhälfte minus erste. " +
    "Die Feldposition (0–100) macht Disziplinen mit verschieden großen Feldern vergleichbar. " +
    "Gewertet wird nur, wer in BEIDEN Hälften mindestens dreimal angetreten ist — ohne Startwert " +
    "gibt es keine Verbesserung zu messen.",
};

function getLeaderInitials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "?"
  );
}

/**
 * Avatar für eine Leader-/Rekord-Zeile: löst das Portrait über `playerId`
 * per `getPlayerPortraitBrowserUrl` auf — derselbe Mechanismus wie in
 * `FoundationPlayersTableNewLook`/`FoundationPlayersLeaderPodium`
 * (`BudgetedMediaImage`, "thumb"-Variante für die kleinen Kreis-Avatare).
 * Ohne auflösbares Portrait oder bei Ladefehler greift ehrlich der
 * Initialen-Fallback (`BudgetedMediaImage`/`OptimizedMediaImage`s eigener
 * `fallback`-Mechanismus).
 */
/**
 * Star-Tier aus einem Bestenlisten-Eintrag — ausschliesslich über den
 * mitgeführten OVR-Rang (`entry.ovrRank`, siehe `LeagueLeaderSourceRow` in
 * `league-leaders-service.ts`), NICHT über `entry.rank` (den Rang INNERHALB
 * dieser Kategorie, z. B. den PPs-Rang in der PPs-Liste). Ein Spieler mit
 * starkem PPs-/MVS-/Training-Rang, der ausserhalb der OVR-Top-50 liegt,
 * bekommt also bewusst keinen Rahmen — gilt gleichermassen für jede
 * Kategorie, nicht nur PPs/MVS/OVR.
 */
function getLeaderStarTier(ovrRank: number | null | undefined) {
  return getPlayerStarTier(ovrRank);
}

function LeaderAvatar({
  playerId,
  name,
  className,
  starTier = null,
  eager = false,
}: {
  playerId: string;
  name: string;
  className: string;
  starTier?: PlayerStarTier | null;
  /**
   * Opus-Review PR #1295 (Chris, Punkt A "Spielerbilder fehlen"): die Leaders-Kacheln stehen in
   * einem Raster, dessen untere Reihe (PP SOC/MVS/OVR) auf einem normalen Bildschirm unterhalb der
   * Falz liegt — `BudgetedMediaImage` laedt dort erst beim Hineinscrollen und zeigt bis dahin die
   * Initialen. Fuer die festen Top-5 je Kategorie (ein paar Dutzend Thumbnails, durch das
   * Ladebudget ohnehin gedrosselt) sofort laden; lange Listen (Drawer, All-Time) bleiben lazy.
   */
  eager?: boolean;
}) {
  const portraitSrc = getPlayerPortraitBrowserUrl(playerId, null, null, { variant: "thumb" });
  const initials = getLeaderInitials(name);
  return (
    <PlayerStarFrame tier={starTier} shape="circle">
      <span className={className} aria-hidden={starTier ? undefined : true}>
        {portraitSrc ? (
          <BudgetedMediaImage
            className="nl-leaders-avatar-img"
            src={portraitSrc}
            alt={name}
            width={44}
            height={44}
            loading={eager ? "eager" : "lazy"}
            fetchPriority="low"
            fallback={initials}
            eager={eager}
          />
        ) : (
          initials
        )}
      </span>
    </PlayerStarFrame>
  );
}

function getLeaderBarPercent(entry: LeagueLeaderEntry, topValue: number): number {
  if (!Number.isFinite(entry.value) || entry.value <= 0 || topValue <= 0) {
    return 0;
  }
  return Math.max(4, Math.min(100, (entry.value / topValue) * 100));
}

/** Median der gelisteten Top-Werte einer Kategorie (nur echte `entry.value`s). */
function getCategoryMedian(category: LeagueLeaderCategory): number | null {
  const values = category.entries
    .map((entry) => entry.value)
    .filter((value) => Number.isFinite(value))
    .sort((left, right) => left - right);
  if (values.length === 0) {
    return null;
  }
  const middle = Math.floor(values.length / 2);
  return values.length % 2 === 1 ? values[middle] : (values[middle - 1] + values[middle]) / 2;
}

/** MVS/OVR werden ligaweit ganzzahlig ausgewiesen — Median entsprechend formatieren. */
function getCategoryStatDecimals(categoryId: string): number {
  return categoryId === "mvs" || categoryId === "ovr" ? 0 : 1;
}

type NlLeagueLeadersSubTab = "leaders" | "records" | "legends" | "allTimeDisciplines" | "achievements";

const NL_LEADERS_SUBTABS: Array<{ id: NlLeagueLeadersSubTab; label: string }> = [
  { id: "leaders", label: "Liga-Leaders" },
  { id: "records", label: "Rekorde" },
  { id: "legends", label: "🏆 Legendäre Spieler" },
  { id: "allTimeDisciplines", label: "Ewige Bestwerte nach Disziplin" },
  { id: "achievements", label: "Erfolge" },
];

/**
 * LIGA-FILTER FUER DIE TOP-LISTEN (Saisonstand-Auftrag Chris, 19.10., Punkt 5): Chris, wörtlich —
 * „du hast Liga 1 und Liga 2 anscheinend zusammen [...] Liga 2 muss quasi einen anderen Kosmos
 * haben [...] müssten Top-Player erste und zweite Liga voneinander gesplittet sein". `categories`
 * kam bisher UNGEFILTERT ueber alle 32 Teams beider Ligen rein (`seasonTopPlayerRows` in
 * `use-foundation-shell-router-body-scope.tsx` kennt gar kein `leagueTier`) — ein Liga-2-Spieler
 * konnte dadurch in derselben Top-5 stehen wie die Liga-1-Spitze, nur weil er in seiner (schwaecheren)
 * Liga ueberragend ist. Dieselbe Luecke traf die neue „All-Time nach Disziplin"-Liste (PR #1293,
 * `buildPlayerAllTimeDisciplineStats`, ebenfalls ohne Liga-Wissen).
 *
 * FIX HIER BEWUSST CLIENT-SEITIG, NICHT IN DER BUILDER-PIPELINE: `category.entries`/`fullEntries`
 * tragen bereits `teamId`, aus dem sich die Liga ueber `getLeagueOf()` (derselbe Weg wie im
 * Saisonstand-Spieltage-Modus, `SeasonStandingsNewLook.tsx`) ableiten laesst — kein Datenverlust,
 * keine zweite Berechnung in `league-leaders-service.ts`/`player-all-time-discipline-stats.ts`
 * noetig. Ein gefilterter Rang beginnt wieder bei 1 (sonst stuende z. B. "#7" oben, weil die
 * Liga-1-Spieler vor ihm aus der globalen Liste verschwinden, aber ihr Rang nicht neu gezaehlt
 * wird). `ovrRank` (ligaweiter OVR-Rang fuers Star-Tier-Portrait, s. Typkommentar) bleibt bewusst
 * UNVERAENDERT — er ist laut eigenem Kommentar ausdruecklich ligaweit gemeint, kein Kategorie-Rang.
 *
 * BEWUSST NICHT ANGEFASST: `seasonBests`/`footprint`/`achievements` lesen weiterhin die
 * UNGEFILTERTE `categories`-Prop — das sind eigene Features (Season-Bestwerte, "Dein Bester",
 * Meilensteine), die Chris' Meldung nicht betraf, und sie clientseitig mitzufiltern haette ihre
 * eigene Semantik (z. B. ligaweite Rekorde) ungefragt veraendert. Nur die beiden tatsaechlich
 * gemeldeten Ansichten (Liga-Leaders-Grid/Ranking-Drawer, All-Time nach Disziplin) sind betroffen.
 */
function scopeLeagueLeaderCategory(
  category: LeagueLeaderCategory,
  gameState: GameState | null,
  filter: LeagueTier | "alle",
): LeagueLeaderCategory {
  if (filter === "alle" || !gameState) {
    return category;
  }
  const source = category.fullEntries ?? category.entries;
  const scopedFull: LeagueLeaderEntry[] = source
    .filter((entry) => entry.teamId != null && getLeagueOf(gameState, entry.teamId) === filter)
    .map((entry, index) => ({ ...entry, rank: index + 1 }));
  return { ...category, fullEntries: scopedFull, entries: scopedFull.slice(0, LEAGUE_LEADER_DEFAULT_LIMIT) };
}

/**
 * DIE HERLEITUNG HINTER „MOST IMPROVED" — als Hover.
 *
 * GEBETEN VON CHRIS (`pxoa72`): „Wir brauchen noch eine erklärung wie Most Improved Player sich
 * zusammensetzt!" Die Quittung hielt bis heute fest, warum nichts gebaut wurde: das gewuenschte
 * Award-System ist ein eigenes Vorhaben, und die Erklaerung haenge daran, dass die Formel
 * festgeschrieben wird.
 *
 * DIE FORMEL IST LAENGST FESTGESCHRIEBEN — in `lib/foundation/most-improved-service.ts`, samt
 * Begruendung, warum sie den Leistungs-TREND misst und nicht den Attribut-Zuwachs (zum Zeitpunkt
 * der Ehrung hat noch niemand etwas dazugewonnen: der Award faellt in `season_rewards`, die
 * Entwicklung laeuft erst in `player_development`). Gerechnet wurde die Herleitung immer schon;
 * sie wurde nur auf dem Weg in die Ansicht weggeworfen. Dieses Hover zeigt sie.
 *
 * Das Award-System mit Icons im Spielerprofil bleibt ein eigenes Vorhaben — hier steht die
 * Erklaerung, um die Chris ausdruecklich gebeten hat, nicht mehr.
 */
function LeadersHover({
  panelId,
  ariaLabel,
  panel,
  children,
}: {
  panelId: string;
  ariaLabel: string;
  panel: ReactNode | null;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  if (!panel) return <>{children}</>;
  const cancel = () => {
    if (closeTimer.current != null) {
      clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  };
  return (
    <span
      className="nl-teams-rank-portal"
      onMouseEnter={() => {
        cancel();
        setOpen(true);
      }}
      onMouseLeave={() => {
        cancel();
        closeTimer.current = setTimeout(() => setOpen(false), 90);
      }}
      onFocus={() => {
        cancel();
        setOpen(true);
      }}
      onBlur={() => {
        cancel();
        setOpen(false);
      }}
    >
      {children}
      <div id={panelId} role="dialog" aria-label={ariaLabel} className="nl-teams-rank-preview" hidden={!open}>
        {panel}
      </div>
    </span>
  );
}

/** Das Panel: Feldposition erste Haelfte -> zweite Haelfte, mit Auftritten je Haelfte. */
function renderMostImprovedPanel(entry: {
  name: string;
  displayValue: string;
  mostImproved?: {
    earlyFieldPosition: number | null;
    lateFieldPosition: number | null;
    earlyAppearances: number | null;
    lateAppearances: number | null;
  } | null;
}): ReactNode {
  const herleitung = entry.mostImproved;
  if (!herleitung || herleitung.earlyFieldPosition == null || herleitung.lateFieldPosition == null) {
    return null;
  }
  const zeile = (label: string, wert: number | null, auftritte: number | null) => (
    <div className="nl-standings-hover-postenrow" key={label}>
      <span>
        {label}
        {auftritte != null ? (
          <span className="nl-standings-hover-years">{auftritte} Auftritte</span>
        ) : null}
      </span>
      <span className="nl-tnum">{wert == null ? "—" : formatNlNumber(wert, 1)}</span>
    </div>
  );
  return (
    <>
      <span className="nl-teams-rank-preview-title">So kommt die Zahl zustande — {entry.name}</span>
      <div className="nl-standings-hover-posten">
        {zeile("Feldposition 1. Saisonhälfte", herleitung.earlyFieldPosition, herleitung.earlyAppearances)}
        {zeile("Feldposition 2. Saisonhälfte", herleitung.lateFieldPosition, herleitung.lateAppearances)}
        <div className="nl-standings-hover-postenrow is-result">
          <span>Veränderung</span>
          <span className="nl-tnum">{entry.displayValue}</span>
        </div>
      </div>
      <span className="nl-standings-hover-meta">
        Feldposition 0–100 misst den Platz im Feld der jeweiligen Disziplin an diesem Spieltag
        (100 = Feldbester) und ist damit zwischen Disziplinen vergleichbar. Gewertet wird nur, wer in
        BEIDEN Hälften genug Auftritte hat.
      </span>
    </>
  );
}

export default function LeagueLeadersNewLook({
  categories,
  selectedTeamId,
  seasonLabel,
  gameState,
  returnContext,
  onReturnToPlayer,
  onOpenPlayer,
  nurMehrsaison = false,
}: LeagueLeadersClientProps) {
  // Seit 22.11.: die laufende Saison zeigt `LeadersModern`; diese Komponente trägt nur noch die Mehrsaison-Inhalte
  // (Rekorde, Legenden, All-Time, Erfolge), erreichbar über „Rekorde & Legenden“.
  const [subTab, setSubTab] = useState<NlLeagueLeadersSubTab>(nurMehrsaison ? "records" : "leaders");

  /**
   * Liga-Filter (Saisonstand-Auftrag Chris, 19.10. Punkt 5) — lazy-init auf "liga1", sobald der
   * Save ueberhaupt einen Liga-Split hat (derselbe Default wie der Spieltage-Modus im Saisonstand,
   * `SeasonStandingsNewLook.tsx`); ein Legacy-32er-Save ohne Split bleibt bei "alle", weil dort
   * keine einzige Zeile einer Liga zugeordnet ist.
   */
  const hasLeagueSplit = Boolean(gameState && isLeagueSplitActive(gameState));
  const [leagueFilter, setLeagueFilter] = useState<LeagueTier | "alle">(() => (hasLeagueSplit ? "liga1" : "alle"));
  useEffect(() => {
    if (!hasLeagueSplit && leagueFilter !== "alle") {
      setLeagueFilter("alle");
    }
  }, [hasLeagueSplit, leagueFilter]);

  const scopedCategories = useMemo(
    () => categories.map((category) => scopeLeagueLeaderCategory(category, gameState ?? null, leagueFilter)),
    [categories, gameState, leagueFilter],
  );

  // "Neuer Look" (#37, flag-gated, additiv): KPI-Ranking-Drawer statt voller
  // Navigation beim Klick auf die Leader/Median/"Dein Bester"-Chips einer
  // Kategorie — Zeilen kommen 1:1 aus `category.entries` (Top N ligaweit),
  // es wird keine neue Rangliste berechnet.
  const [rankingDrawerCategoryId, setRankingDrawerCategoryId] = useState<string | null>(null);
  const [rankingDrawerHighlightId, setRankingDrawerHighlightId] = useState<string | null>(null);

  function openCategoryRankingDrawer(categoryId: string, highlightPlayerId?: string | null) {
    setRankingDrawerCategoryId(categoryId);
    setRankingDrawerHighlightId(highlightPlayerId ?? null);
    setRankingDrawerVisibleCount(NL_RANKING_DRAWER_STEP);
  }

  function closeCategoryRankingDrawer() {
    setRankingDrawerCategoryId(null);
    setRankingDrawerHighlightId(null);
  }

  const rankingDrawerCategory = useMemo(
    () => scopedCategories.find((category) => category.id === rankingDrawerCategoryId) ?? null,
    [scopedCategories, rankingDrawerCategoryId],
  );

  /**
   * Wie viele Plaetze der Drawer gerade zeigt.
   *
   * GEWUENSCHT: „…dann die tabelle aufgeht wo man z.B. dann ne top 50 oder so sehen kann oder
   * sogar alle."
   *
   * Die Staffelung ist reine RENDER-Kappung: `fullEntries` liegt vollstaendig vor, hier wird nur
   * entschieden, wie viel davon gezeichnet wird. Beim Oeffnen startet es wieder bei 50, damit
   * eine zuvor aufgeklappte Liste nicht die naechste Kategorie mit 332 Zeilen aufreisst.
   */
  const NL_RANKING_DRAWER_STEP = 50;
  const [rankingDrawerVisibleCount, setRankingDrawerVisibleCount] = useState(NL_RANKING_DRAWER_STEP);

  const rankingDrawerRows = useMemo<NlRankingDrawerRow[]>(() => {
    if (!rankingDrawerCategory) {
      return [];
    }
    const tone = NL_LEADER_TONE_MAP[rankingDrawerCategory.tone] ?? "accent";
    // `fullEntries` statt `entries`: die Kachel zeigt weiter die Top 5, der Drawer die ganze
    // Rangliste. Beide stammen aus derselben Sortierung — `entries` IST der Anfang von
    // `fullEntries`, die Raenge koennen also nicht auseinanderlaufen.
    const alle = rankingDrawerCategory.fullEntries ?? rankingDrawerCategory.entries;
    return alle.slice(0, rankingDrawerVisibleCount).map((entry) => ({
      id: entry.playerId,
      rank: entry.rank,
      name: entry.name,
      sub: entry.teamCode ?? entry.teamName,
      value: entry.value,
      displayValue: entry.displayValue,
      tone,
      isOwn: entry.teamId != null && entry.teamId === selectedTeamId,
    }));
  }, [rankingDrawerCategory, rankingDrawerVisibleCount, selectedTeamId]);

  /** Wie viele Plaetze die Kategorie insgesamt hat — fuer „Alle 332 anzeigen". */
  const rankingDrawerTotal = (rankingDrawerCategory?.fullEntries ?? rankingDrawerCategory?.entries ?? []).length;

  /**
   * Ligaweiter OVR-Rang je Spieler — nur fuer den Star-Rahmen am Portrait.
   *
   * Die Drawer-Zeile traegt ihn nicht (sie kennt nur den Rang IN dieser Kategorie), und ihn dort
   * hineinzureichen hiesse, dem Drawer eine Kennzahl beizubringen, die ihn nichts angeht. Statt
   * dessen schlaegt die Ansicht ihn beim Zeichnen nach.
   */
  const rankingDrawerOvrRankById = useMemo(() => {
    const eintraege = rankingDrawerCategory?.fullEntries ?? rankingDrawerCategory?.entries ?? [];
    return new Map(eintraege.map((entry) => [entry.playerId, entry.ovrRank] as const));
  }, [rankingDrawerCategory]);

  /**
   * Der beste eigene Spieler in dieser Kategorie — jetzt IMMER mit Rang.
   *
   * Vorher stand auf der Kachel „außerhalb Top 5", weil nur fuenf Plaetze bekannt waren. Das
   * war keine Information. Mit der vollen Liste ist „#87" moeglich, und der Drawer kann
   * dorthin springen.
   */
  const rankingDrawerOwnBest = useMemo(() => {
    if (!rankingDrawerCategory || !selectedTeamId) return null;
    const alle = rankingDrawerCategory.fullEntries ?? rankingDrawerCategory.entries;
    return alle.find((entry) => entry.teamId === selectedTeamId) ?? null;
  }, [rankingDrawerCategory, selectedTeamId]);

  // Optionaler Foundation-State: Rekorde/Hall-of-Fame brauchen den vollen
  // GameState (Season-Snapshots über alle archivierten Saisons). Fehlt der
  // Kontext (z. B. Isolation/Storybook), fällt die Sektion ehrlich auf den
  // "noch keine Rekorde"-Leerzustand zurück statt Fake-Daten zu zeigen.
  // GameState kommt bevorzugt als Prop aus dem Shell-Scope (verlässlich im
  // echten App-Pfad); der optionale Context dient nur als Fallback (Isolation).
  const foundationState = useFoundationStateOptional();
  const foundationGameState = gameState ?? foundationState?.gameState ?? null;
  const records = useMemo<LeagueRecordsHallOfFame | null>(
    () => (foundationGameState ? buildLeagueRecordsHallOfFame(foundationGameState) : null),
    [foundationGameState],
  );

  /**
   * All-Time-Bestenliste je Disziplin/Bereich — Chris, wörtlich (19.10.): „dass ich in eine
   * Top-List reingehen kann und dann nach 5 Seasons schon sehen kann, okay, wer war […] der
   * Beste in Fechten? […] auch in Fechten pro Einsatz." Reine Projektion archivierter Saisons
   * + laufender Saison, siehe `player-all-time-discipline-stats.ts`.
   */
  const allTimeDisciplineRows = useMemo<PlayerAllTimeDisciplineRow[]>(
    () => (foundationGameState ? buildPlayerAllTimeDisciplineStats(foundationGameState) : []),
    [foundationGameState],
  );

  /**
   * Derselbe Liga-Filter wie oben (`scopeLeagueLeaderCategory`), hier auf die All-Time-Zeilen
   * angewendet — die Liga kommt aus dem ZULETZT BEKANNTEN Team (`lastKnownTeamId`: das aktuelle,
   * sonst das aus dem juengsten Saison-Snapshot). Nur `teamId` reichte nicht (Opus-Review PR #1295):
   * ein gerade vereinsloser Spieler haette `teamId: null` und waere in JEDER Liga-Ansicht
   * verschwunden (am Live-Save tragen 58 von 386 All-Time-Zeilen kein aktuelles Team) — in einer
   * All-Time-Liste genau die Legenden, die man dort sucht. Keine Neu-Berechnung der Werte selbst, nur eine Teilmenge; die
   * Raenge vergibt `AllTimeDisciplineLeadersPanel` ohnehin erst beim Sortieren (1..N).
   */
  const scopedAllTimeDisciplineRows = useMemo(() => {
    if (leagueFilter === "alle" || !foundationGameState) {
      return allTimeDisciplineRows;
    }
    return allTimeDisciplineRows.filter(
      (row) => row.lastKnownTeamId != null && getLeagueOf(foundationGameState, row.lastKnownTeamId) === leagueFilter,
    );
  }, [allTimeDisciplineRows, foundationGameState, leagueFilter]);

  // D7 — In-Season-Bestwerte ("Saison-Bestwerte (laufend)"): seedet den Rekord-
  // Tab, damit er ab S1/MD1 lebt statt bis zur ersten archivierten Saison leer
  // zu bleiben. Rein aus öffentlichen Kategorie-Leadern + laufendem Kaderwert.
  const seasonBests = useMemo<LeagueSeasonBests>(
    () => buildLeagueSeasonBests({ categories, gameState: foundationGameState, selectedTeamId, seasonLabel }),
    [categories, foundationGameState, selectedTeamId, seasonLabel],
  );

  // D11 — Own-Team-Leaderboard-Footprint: Top-5-Slots + beste Platzierung des
  // Manager-Teams, rein aus den öffentlichen Ranglisten-Einträgen (fog-safe).
  /**
   * Saison-Awards — die Frage, die die Kategorie-Kacheln NICHT beantworten.
   *
   * Die Kacheln zeigen achtmal „wer hat am meisten". Diese Karten zeigen, WIE jemand zu seinen
   * Punkten kam: Spezialist gegen Allrounder, Konstanz gegen Ausreißer, Schnäppchen gegen
   * Rekordkauf. Read-time aus dem Punkte-Ledger — nichts davon wird gespeichert, damit es keine
   * zweite Wahrheit neben den Daten gibt, aus denen es entstand.
   */
  const seasonAwards = useMemo<LeagueSeasonAwards>(
    () => (foundationGameState ? buildLeagueSeasonAwards(foundationGameState) : { matchdaysPlayed: 0, awards: [] }),
    [foundationGameState],
  );

  const footprint = useMemo<OwnTeamLeaderboardFootprint>(
    () => buildOwnTeamLeaderboardFootprint({ categories, selectedTeamId }),
    [categories, selectedTeamId],
  );

  // D6 — Erfolge / Meilensteine: read-time aus gameState + Kategorien abgeleitet.
  const achievements = useMemo<LeagueAchievements>(
    () => buildLeagueAchievements({ gameState: foundationGameState, categories, selectedTeamId }),
    [foundationGameState, categories, selectedTeamId],
  );

  // W2 · Saisonstart (Muster 3): Kategorien ohne echte Wertung fliegen aus dem
  // Kachelgrid und kollabieren zu EINEM VeloPendingRanking („Noch zu vergeben")
  // — statt sechs leerer Riesen-Karten mit demselben Satz (Audit-Befund 3).
  // Gefüllte Kategorien rücken dadurch automatisch nach vorn. Die Erkennung
  // (`isLeagueLeaderCategoryPending`) ist dieselbe Quelle, die auch Footprint
  // und Saison-Bestwerte vor Alphabet-Medaillen schützt.
  const { filledCategories, pendingCategories } = useMemo(() => {
    const filled: LeagueLeaderCategory[] = [];
    const pending: LeagueLeaderCategory[] = [];
    for (const category of scopedCategories) {
      (isLeagueLeaderCategoryPending(category) ? pending : filled).push(category);
    }
    return { filledCategories: filled, pendingCategories: pending };
  }, [scopedCategories]);

  /** Gemeldete Spieler = größte vorhandene Ranglistenlänge — keine neue Quelle. */
  const gemeldeteSpieler = useMemo(
    () => scopedCategories.reduce((max, category) => Math.max(max, (category.fullEntries ?? category.entries).length), 0),
    [scopedCategories],
  );

  const pendingSlots = useMemo<VeloPendingRankingSlot[]>(
    () =>
      pendingCategories.map((category) => {
        const config = NL_LEADERS_PENDING_SLOT_CONFIG[category.id];
        return {
          key: category.id,
          ring: config?.ring ?? category.label,
          label: config?.label ?? category.label,
          dotColor: config?.dotColor ?? null,
        };
      }),
    [pendingCategories],
  );

  // Vorsaison-Brücke neben dem leeren Podest — NUR wenn es wirklich eine
  // abgeschlossene Vorsaison gibt (`buildPreviousSeasonPodium` liefert sonst
  // null, nichts wird erfunden). Exakt derselbe Snapshot-Datenweg wie das
  // Ranks-PP-Board (W1) und die Ewige Tabelle — keine zweite Quelle.
  const previousSeasonPodium = useMemo(
    () => (pendingCategories.length > 0 && foundationGameState ? buildPreviousSeasonPodium(foundationGameState) : null),
    [pendingCategories.length, foundationGameState],
  );

  return (
    <section
      className="nl-leaders"
      id="league-leaders"
      data-testid="foundation-league-leaders"
      data-new-look="true"
      aria-label="Liga-Leaders"
    >
      <NlCard
        className="nl-leaders-header-card"
        eyebrow={saisonAnzeige(seasonLabel)}
        title="Liga-Leaders"
        actions={
          returnContext && onReturnToPlayer ? (
            <button type="button" className="nl-leaders-back" onClick={onReturnToPlayer}>
              ← Zurück zu {returnContext.playerName}
            </button>
          ) : null
        }
      >
        {footprint.hasTeam ? <OwnTeamFootprintSummary footprint={footprint} onOpenPlayer={onOpenPlayer} /> : null}
        {nurMehrsaison ? (
          // Historie: die Shell trägt schon die EINE Reiterzeile; Ansicht und Liga stehen hier als Filter in einer Zeile.
          <div className="nl-leaders-filterzeile" data-testid="rekorde-filterzeile">
            <label className="nl-alltime-discipline-focus">
              <span>Ansicht</span>
              <select value={subTab} onChange={(event) => setSubTab(event.target.value as NlLeagueLeadersSubTab)} aria-label="Rekorde-Ansicht" data-testid="rekorde-ansicht">
                {NL_LEADERS_SUBTABS.filter((t) => t.id !== "leaders").map((t) => (
                  <option key={t.id} value={t.id}>{t.label.replace("🏆 ", "")}</option>
                ))}
              </select>
            </label>
            {hasLeagueSplit && (subTab === "leaders" || subTab === "allTimeDisciplines") ? (
              <NlSubTabs
                items={[
                  { id: "liga1", label: "Liga 1" },
                  { id: "liga2", label: "Liga 2" },
                  { id: "alle", label: "Beide Ligen" },
                ]}
                activeId={leagueFilter}
                onSelect={(id) => setLeagueFilter(id as LeagueTier | "alle")}
                aria-label="Liga wählen"
                className="nl-leaders-subtabs nl-leaders-league-tabs"
              />
            ) : null}
          </div>
        ) : (
          <>
        <NlSubTabs
          items={NL_LEADERS_SUBTABS}
          activeId={subTab}
          onSelect={(id) => setSubTab(id as NlLeagueLeadersSubTab)}
          aria-label="Liga-Leaders Ansicht"
          className="nl-leaders-subtabs"
        />
        {hasLeagueSplit && (subTab === "leaders" || subTab === "allTimeDisciplines") ? (
          <NlSubTabs
            items={[
              { id: "liga1", label: "Liga 1" },
              { id: "liga2", label: "Liga 2" },
              { id: "alle", label: "Beide Ligen" },
            ]}
            activeId={leagueFilter}
            onSelect={(id) => setLeagueFilter(id as LeagueTier | "alle")}
            aria-label="Liga wählen"
            className="nl-leaders-subtabs nl-leaders-league-tabs"
          />
        ) : null}
          </>
        )}
      </NlCard>

      {subTab === "records" ? (
        <LeagueRecordsPanel
          records={records}
          seasonBests={seasonBests}
          gameState={foundationGameState}
          onOpenPlayer={onOpenPlayer}
        />
      ) : subTab === "legends" ? (
        <LegendaryPlayersPanel
          records={records}
          gameState={foundationGameState}
          ownTeamId={selectedTeamId}
          onOpenPlayer={onOpenPlayer}
        />
      ) : subTab === "allTimeDisciplines" ? (
        <AllTimeDisciplineLeadersPanel
          rows={scopedAllTimeDisciplineRows}
          hasHistory={records?.hasHistory ?? false}
          seasonCount={records?.seasonCount ?? 0}
          onOpenPlayer={onOpenPlayer}
        />
      ) : subTab === "achievements" ? (
        <LeagueAchievementsPanel achievements={achievements} onOpenPlayer={onOpenPlayer} />
      ) : (
      <>
      <div className="nl-leaders-grid">
        {filledCategories.map((category) => {
          const tone = NL_LEADER_TONE_MAP[category.tone] ?? "accent";
          const leader = category.entries.length > 0 ? category.entries[0] : null;
          const topValue = leader != null && Number.isFinite(leader.value) ? leader.value : 0;
          // Nur gefüllte Kategorien erreichen dieses Grid — die Pending-Erkennung
          // (`isLeagueLeaderCategoryPending`, s. o.) hat leere/0-Wertungen bereits
          // in den „Noch zu vergeben"-Block kollabiert. Ein Leader mit Wert 0 in
          // einer sonst echten Wertung (z. B. Training mit negativen Werten) ist
          // ein echter Rang 1 und KEIN Leerzustand.
          const hasData = leader != null;
          const chasers = category.entries.slice(1);
          const median = getCategoryMedian(category);
          const statDecimals = getCategoryStatDecimals(category.id);
          /**
           * Bester eigener Spieler — gesucht in der GANZEN Rangliste, nicht nur in den Top 5.
           *
           * Vorher stand hier meistens „außerhalb Top 5", weil nur fuenf Plaetze bekannt waren.
           * Das war keine Information: es sagte nicht, ob der eigene Beste Sechster ist oder
           * Dreihundertster. Mit `fullEntries` steht dort jetzt „#87 · Name".
           */
          const alleEintraege = category.fullEntries ?? category.entries;
          const ownBest =
            selectedTeamId != null
              ? alleEintraege.find((entry) => entry.teamId != null && entry.teamId === selectedTeamId) ?? null
              : null;

          return (
            <article
              key={category.id}
              id={`league-leaders-${category.id}`}
              className={`nl-leaders-card ${nlToneClass(tone)}`}
              data-testid={`league-leaders-card-${category.id}`}
            >
              <header className="nl-leaders-card-head">
                {/* Die Regel steht am Titel, nicht in einer Fussnote: gefragt wird sie genau
                    hier, beim Blick auf den Sieger. */}
                <span className="nl-leaders-card-label" title={NL_LEADERS_ERKLAERUNG[category.id] ?? undefined}>
                  {category.label}
                  {NL_LEADERS_ERKLAERUNG[category.id] ? (
                    <span className="nl-leaders-card-info" aria-hidden="true">
                      ?
                    </span>
                  ) : null}
                </span>
              </header>
              {NL_LEADERS_ERKLAERUNG[category.id] ? (
                <p className="nl-leaders-card-rule">{NL_LEADERS_ERKLAERUNG[category.id]}</p>
              ) : null}

              {hasData && leader ? (
                <button
                  type="button"
                  className={`nl-leaders-hero${leader.teamId != null && leader.teamId === selectedTeamId ? " is-own-team" : ""}`}
                  onClick={() => onOpenPlayer(leader.playerId)}
                  title={`${leader.name} · ${leader.teamName} · Profil öffnen`}
                >
                  <LeaderAvatar
                    playerId={leader.playerId}
                    name={leader.name}
                    className="nl-leaders-hero-avatar"
                    starTier={getLeaderStarTier(leader.ovrRank)}
                    eager
                  />
                  <span className="nl-leaders-hero-copy">
                    <span className="nl-leaders-hero-rankline">
                      <NlMedalBadge kind="gold" title={`Rang 1 · ${category.label}`} />
                      <span className="nl-leaders-hero-name">{leader.name}</span>
                    </span>
                    <span className="nl-leaders-hero-team">{leader.teamCode ?? leader.teamName}</span>
                  </span>
                  <LeadersHover
                    panelId={`nl-leaders-mi-hero-${category.id}`}
                    ariaLabel={`Herleitung ${leader.name}`}
                    panel={category.id === "mostImproved" ? renderMostImprovedPanel(leader) : null}
                  >
                    <span className="nl-leaders-hero-value nl-tnum">{leader.displayValue}</span>
                  </LeadersHover>
                </button>
              ) : null}

              {hasData && chasers.length > 0 ? (
                <div className="nl-leaders-list">
                  {chasers.map((entry) => (
                    <button
                      key={`${category.id}-${entry.playerId}`}
                      type="button"
                      className={`nl-leaders-row${entry.teamId != null && entry.teamId === selectedTeamId ? " is-own-team" : ""}`}
                      onClick={() => onOpenPlayer(entry.playerId)}
                      title={`${entry.name} · ${entry.teamName} · Profil öffnen`}
                    >
                      <span
                        className="nl-leaders-rowbar"
                        aria-hidden="true"
                        style={{ width: `${getLeaderBarPercent(entry, topValue)}%` }}
                      />
                      <span className="nl-leaders-row-rank nl-tnum">{entry.rank}</span>
                      <LeaderAvatar
                        playerId={entry.playerId}
                        name={entry.name}
                        className="nl-leaders-row-avatar"
                        starTier={getLeaderStarTier(entry.ovrRank)}
                        eager
                      />
                      <span className="nl-leaders-row-player">
                        <strong>{entry.name}</strong>
                        <small>{entry.teamCode ?? entry.teamName}</small>
                      </span>
                      <LeadersHover
                        panelId={`nl-leaders-mi-${category.id}-${entry.playerId}`}
                        ariaLabel={`Herleitung ${entry.name}`}
                        panel={category.id === "mostImproved" ? renderMostImprovedPanel(entry) : null}
                      >
                      <span
                        className="nl-leaders-row-value nl-tnum"
                        title={`${formatNlNumber(entry.value, 1)} von ${formatNlNumber(topValue, 1)} (Leader)`}
                      >
                        {entry.displayValue}
                      </span>
                      </LeadersHover>
                    </button>
                  ))}
                </div>
              ) : null}

              {hasData && leader ? (
                <StatChipRow className="nl-leaders-stats" aria-label={`Einordnung ${category.label}`}>
                  <StatChip
                    label="Leader"
                    value={leader.displayValue}
                    tone={tone}
                    onClick={() => openCategoryRankingDrawer(category.id, leader.playerId)}
                    title={`Rangliste ${category.label} — #1 ${leader.name} (${leader.teamCode ?? leader.teamName})`}
                  />
                  {median != null ? (
                    <StatChip
                      label={`Median Top ${formatNlNumber(category.entries.length, 0)}`}
                      value={formatNlNumber(median, statDecimals)}
                      onClick={() => openCategoryRankingDrawer(category.id)}
                      title={`Rangliste ${category.label} — Median der gelisteten Top-${formatNlNumber(category.entries.length, 0)}-Werte`}
                    />
                  ) : null}
                  {selectedTeamId != null ? (
                    ownBest ? (
                      <StatChip
                        label="Dein Bester"
                        value={ownBest.displayValue}
                        sub={`#${formatNlNumber(ownBest.rank, 0)} · ${ownBest.name}`}
                        tone="accent"
                        onClick={() => openCategoryRankingDrawer(category.id, ownBest.playerId)}
                        title={`Rangliste ${category.label} — ${ownBest.name} auf Rang ${formatNlNumber(ownBest.rank, 0)}`}
                      />
                    ) : (
                      <StatChip
                        label="Dein Bester"
                        value="—"
                        sub="kein Spieler gewertet"
                        onClick={() => openCategoryRankingDrawer(category.id)}
                        title={`Rangliste ${category.label} — kein eigener Spieler in dieser Wertung`}
                      />
                    )
                  ) : null}
                </StatChipRow>
              ) : null}

              {hasData ? (
                // Der Knopf, den es vorher nicht gab: die Chips oeffneten den Drawer nur als
                // Nebeneffekt („Leader", „Median"). Gewuenscht war ein sichtbarer Weg in die
                // ganze Rangliste.
                //
                // BUGFIX (Durchklick): auf derselben Seite standen „314 Spieler" (PP-Kategorien)
                // und „340 Spieler" (MVS/OVR) als nackte Zahlen nebeneinander — beide stimmen,
                // meinen aber verschiedene Grundgesamtheiten: eine Kategorie listet nur Spieler,
                // die in dieser Wertung einen Wert TRAGEN (PPs erst nach dem ersten Einsatz),
                // MVS/OVR tragen alle gemeldeten Spieler. Der Unterschied steht jetzt im Label
                // („X von Y gemeldeten mit Wertung") statt nur implizit in der Datenherkunft.
                <button
                  type="button"
                  className="nl-leaders-openall"
                  data-testid="leaders-open-full-ranking"
                  onClick={() => openCategoryRankingDrawer(category.id, ownBest?.playerId ?? null)}
                  title={
                    alleEintraege.length < gemeldeteSpieler
                      ? `Ganze Rangliste ${category.label} — ${formatNlNumber(alleEintraege.length, 0)} von ${formatNlNumber(gemeldeteSpieler, 0)} gemeldeten Spielern tragen hier schon eine Wertung (${category.label} entsteht erst aus Einsätzen)`
                      : `Ganze Rangliste ${category.label} — alle ${formatNlNumber(alleEintraege.length, 0)} gemeldeten Spieler tragen hier eine Wertung`
                  }
                >
                  Ganze Rangliste ·{" "}
                  {alleEintraege.length < gemeldeteSpieler
                    ? `${formatNlNumber(alleEintraege.length, 0)} von ${formatNlNumber(gemeldeteSpieler, 0)} gemeldeten mit Wertung`
                    : `alle ${formatNlNumber(alleEintraege.length, 0)} gemeldeten Spieler`}
                </button>
              ) : null}
            </article>
          );
        })}
      </div>
      {pendingCategories.length > 0 ? (
        <div className="nl-leaders-pending" data-testid="nl-leaders-pending">
          <VeloPendingRanking
            eyebrow={saisonAnzeige(seasonLabel)}
            title="Noch zu vergeben"
            note={
              seasonAwards.matchdaysPlayed > 0
                ? `${
                    seasonAwards.matchdaysPlayed === 1
                      ? "Ein Spieltag ist bereits gewertet"
                      : `${formatNlNumber(seasonAwards.matchdaysPlayed, 0)} Spieltage sind bereits gewertet`
                  }, doch in diesen Kategorien trägt noch kein Spieler einen Wert. Ohne Werte wäre jede Reihenfolge nur das Alphabet — deshalb bleibt das Podest bewusst leer, bis echte Werte da sind.`
                : "Diese Auszeichnungen entstehen aus gespielten Wettbewerben — noch ist kein Spieltag gewertet. Ohne Werte stünde hier bewusst niemand oben, jede Reihenfolge wäre nur das Alphabet. Erste Wertung nach dem ersten Ergebnis an Spieltag 1."
            }
            slots={pendingSlots}
            meta={`${formatNlNumber(gemeldeteSpieler, 0)} Spieler gemeldet · ${formatNlNumber(
              pendingCategories.length,
              0,
            )} von ${formatNlNumber(categories.length, 0)} Kategorien noch ohne Wertung`}
            data-testid="nl-leaders-pending-ranking"
          />
          {previousSeasonPodium && previousSeasonPodium.entries.length > 0 ? (
            <aside
              className="nl-leaders-prev-podium"
              data-testid="nl-leaders-prev-podium"
              aria-label={`Vorsaison-Podium ${saisonAnzeige(previousSeasonPodium.seasonLabel)}`}
            >
              <span className="nl-leaders-prev-podium-eyebrow">
                Vorsaison · Endstand {saisonAnzeige(previousSeasonPodium.seasonLabel)}
              </span>
              <ol className="nl-leaders-prev-podium-list">
                {previousSeasonPodium.entries.map((entry) => (
                  <li key={entry.teamId} className="nl-leaders-prev-podium-row">
                    <NlMedalBadge
                      kind={entry.rank === 1 ? "gold" : entry.rank === 2 ? "silver" : "bronze"}
                      title={`Endrang ${entry.rank}${
                        formatLeagueTierLabel(entry.leagueTier) ? ` (${formatLeagueTierLabel(entry.leagueTier)})` : ""
                      } · ${saisonAnzeige(previousSeasonPodium.seasonLabel)}`}
                    />
                    <span className="nl-leaders-prev-podium-team">
                      <strong>{entry.teamName}</strong>
                      <small>
                        {entry.teamCode}
                        <LeagueTierBadge tier={entry.leagueTier} seasonLabel={previousSeasonPodium.seasonLabel} />
                      </small>
                    </span>
                    <span className="nl-leaders-prev-podium-value nl-tnum">
                      {entry.points != null
                        ? `${formatNlNumber(entry.points, 0)} Punkte`
                        : entry.rank === 1
                          ? "Meister"
                          : entry.rank === 2
                            ? "Vize"
                            : "Dritter"}
                    </span>
                  </li>
                ))}
              </ol>
              <p className="nl-leaders-prev-podium-foot">
                Bis die ersten Werte dieser Saison da sind, trägt die Vorsaison die Seite — die vollen Bestenlisten
                stehen in den Reitern „Rekorde“ und „🏆 Legendäre Spieler“.
              </p>
            </aside>
          ) : null}
        </div>
      ) : null}
      </>
      )}

      {subTab === "leaders" && seasonAwards.awards.length > 0 ? (
        <SeasonAwardsPanel awards={seasonAwards} selectedTeamId={selectedTeamId} onOpenPlayer={onOpenPlayer} />
      ) : null}

      <NlRankingDrawer
        open={rankingDrawerCategory != null}
        onClose={closeCategoryRankingDrawer}
        metricLabel={rankingDrawerCategory?.label ?? ""}
        metricKey={rankingDrawerCategory?.id}
        subtitle={saisonAnzeige(seasonLabel)}
        rows={rankingDrawerRows}
        highlightId={rankingDrawerHighlightId}
        onSelectRow={(row) => onOpenPlayer(row.id)}
        // GEMELDET: „der drawer ist recht klein und nutzt den platz nicht sonderlich gut, und die
        // spieler haben gar keine bilder." Beides hing zusammen: in einer 420px-Leiste ist fuer
        // ein Portrait kein Platz. Als breite Tafel in der Mitte passen Bild, Rang, Name, Team
        // und Wert nebeneinander — und bei 330 Zeilen auch noch in drei Spalten.
        layout="modal"
        renderLeading={(row) => (
          <LeaderAvatar
            playerId={row.id}
            name={row.name}
            className="nl-rankdrawer-avatar"
            starTier={getLeaderStarTier(rankingDrawerOvrRankById.get(row.id) ?? null)}
          />
        )}
        footer={
          <>
            {rankingDrawerTotal > rankingDrawerRows.length ? (
              <button
                type="button"
                className="nl-rankdrawer-more"
                data-testid="ranking-drawer-show-all"
                onClick={() => setRankingDrawerVisibleCount(rankingDrawerTotal)}
              >
                Alle {rankingDrawerTotal} anzeigen
              </button>
            ) : null}
            {rankingDrawerOwnBest ? (
              <button
                type="button"
                className="nl-rankdrawer-more"
                data-testid="ranking-drawer-own-best"
                onClick={() => {
                  // Erst so weit aufklappen, dass der eigene Spieler ueberhaupt gezeichnet ist —
                  // sonst springt der Drawer auf eine Zeile, die es im DOM noch nicht gibt.
                  setRankingDrawerVisibleCount((sichtbar) => Math.max(sichtbar, rankingDrawerOwnBest.rank));
                  setRankingDrawerHighlightId(rankingDrawerOwnBest.playerId);
                }}
              >
                Zu meinem Besten · #{rankingDrawerOwnBest.rank} {rankingDrawerOwnBest.name}
              </button>
            ) : null}
          </>
        }
      />
    </section>
  );
}

/**
 * "Rekorde & Hall of Fame" — Sub-Tab-Panel: ligaweite Superlative über alle
 * archivierten Saisons. Rein additiv, degradiert bei 0–1 Saisons Historie
 * ehrlich auf einen Leerzustand statt Platzhalterwerte zu zeigen.
 */
function LeagueRecordsPanel({
  records,
  seasonBests,
  gameState,
  onOpenPlayer,
}: {
  records: LeagueRecordsHallOfFame | null;
  seasonBests: LeagueSeasonBests;
  /** Fuer das Rekordbuch — es liest Spieltagsergebnisse direkt, nicht ueber Snapshots. */
  gameState: GameState | null;
  onOpenPlayer: (playerId: string) => void;
}) {
  const seasonBestsSection = (
    <>
      <SeasonBestsSection seasonBests={seasonBests} onOpenPlayer={onOpenPlayer} />
      {gameState ? <RecordBookSection gameState={gameState} onOpenPlayer={onOpenPlayer} /> : null}
    </>
  );

  // D7: Season-Bestwerte werden immer gezeigt (ab S1/MD1 lebendig). Der
  // All-Time-Teil erscheint erst, wenn mindestens eine Saison archiviert ist —
  // sonst bleibt ein ehrlicher Hinweis statt Platzhalterwerten.
  if (!records || !records.hasHistory) {
    return (
      <div className="nl-records" data-testid="nl-league-records">
        {seasonBestsSection}
        <NlCard className="nl-records-empty-card" title="Rekorde über alle Saisons">
          <p className="nl-records-empty-text">
            Noch keine Rekorde: Nach der ersten abgeschlossenen Saison stehen hier die ligaweiten Bestmarken über alle Saisons.
          </p>
        </NlCard>
      </div>
    );
  }

  // Medaillenspiegel: NUR Teams mit mindestens einer Medaille bekommen eine
  // Zeile und einen Rang — Teams ohne Medaille in einer „Rangliste" wären wieder
  // nur Alphabet (vorher standen Rang 4/5 ohne jede Medaille da). Der Rest wird
  // als ein ehrlicher Satz gezählt statt gelistet (freigegebener Entwurf).
  const medalists = records.champions.filter((row) => row.gold + row.silver + row.bronze > 0);
  const topChampions = medalists.slice(0, 8);
  const teamsOhneMedaille = records.champions.length - medalists.length;
  const recentSeasonChampions = records.seasonChampions.slice(0, 8);

  return (
    <div className="nl-records" data-testid="nl-league-records">
      {seasonBestsSection}
      <NlCard
        className="nl-records-champions-card"
        eyebrow={`${formatNlNumber(records.seasonCount, 0)} Saison${records.seasonCount === 1 ? "" : "en"} archiviert`}
        title="All-Time-Medaillenspiegel"
      >
        {topChampions.length > 0 ? (
          <>
            <ol className="nl-records-champions">
              {topChampions.map((row, index) => (
                <li key={row.teamId} className="nl-records-champion-row">
                  <span className="nl-records-champion-rank nl-tnum">{index + 1}</span>
                  <span className="nl-records-champion-name">
                    <strong>{row.teamName}</strong>
                    <small>
                      {row.teamCode} · {formatNlNumber(row.seasonsPlayed, 0)} Saison{row.seasonsPlayed === 1 ? "" : "en"}
                    </small>
                  </span>
                  <span className="nl-records-champion-medals">
                    {row.gold > 0 ? <NlMedalBadge kind="gold" count={row.gold} /> : null}
                    {row.silver > 0 ? <NlMedalBadge kind="silver" count={row.silver} /> : null}
                    {row.bronze > 0 ? <NlMedalBadge kind="bronze" count={row.bronze} /> : null}
                  </span>
                </li>
              ))}
            </ol>
            {/* Der frühere NlBarChart hing an der Container-Höhe und explodierte
                bei 1 Saison zu einem ~2.500-px-Goldbalken (Audit-Befund 2) —
                „wenige Saisons" ist hier der Normalfall, die Medaillen-Zeilen
                oben tragen dieselbe Information bereits vollständig. */}
            {teamsOhneMedaille > 0 ? (
              <p className="nl-records-empty-text">
                {medalists.length > topChampions.length
                  ? `… und ${formatNlNumber(medalists.length - topChampions.length, 0)} weitere Teams mit Medaille. `
                  : ""}
                Alle weiteren {formatNlNumber(teamsOhneMedaille, 0)} Teams sind noch ohne Medaille — der Spiegel wächst
                mit jedem Saisonende.
              </p>
            ) : null}
          </>
        ) : (
          <p className="nl-records-empty-text">Noch keine abgeschlossene Saison mit Endstand.</p>
        )}
      </NlCard>

      <div className="nl-records-grid">
        <RecordCard
          label="Höchster Kaderwert"
          holder={records.peakSquadMarketValue ? records.peakSquadMarketValue.teamName : null}
          sub={
            records.peakSquadMarketValue
              ? `${records.peakSquadMarketValue.teamCode} · ${saisonAnzeige(records.peakSquadMarketValue.seasonLabel)}`
              : null
          }
          value={records.peakSquadMarketValue ? formatNlMoney(records.peakSquadMarketValue.value) : null}
          tone="accent"
        />
        <RecordCard
          label="Rekord-Transferablöse"
          holder={records.recordTransferFee ? records.recordTransferFee.playerName : null}
          sub={
            records.recordTransferFee
              ? `${records.recordTransferFee.fromTeamName ?? "—"} → ${records.recordTransferFee.toTeamName ?? "—"} · ${saisonAnzeige(records.recordTransferFee.seasonLabel)}`
              : null
          }
          value={records.recordTransferFee ? formatNlMoney(records.recordTransferFee.amount) : null}
          tone="warn"
          onClick={records.recordTransferFee ? () => onOpenPlayer(records.recordTransferFee!.playerId) : undefined}
        />
        <RecordCard
          label="Höchstes Board-Vertrauen"
          holder={records.highestBoardConfidence ? records.highestBoardConfidence.teamName : null}
          sub={
            records.highestBoardConfidence
              ? `${records.highestBoardConfidence.gmName} · ${saisonAnzeige(records.highestBoardConfidence.seasonLabel)}`
              : null
          }
          value={records.highestBoardConfidence ? formatNlNumber(records.highestBoardConfidence.value, 0) : null}
          tone="good"
        />
        <RecordCard
          label="Größter Marktwert-Sprung"
          holder={records.biggestMwJump ? records.biggestMwJump.playerName : null}
          sub={
            records.biggestMwJump
              ? `${formatNlMoney(records.biggestMwJump.fromValue)} → ${formatNlMoney(records.biggestMwJump.toValue)} · ${saisonAnzeige(records.biggestMwJump.seasonLabel)}`
              : null
          }
          value={records.biggestMwJump ? formatNlSignedMoney(records.biggestMwJump.delta) : null}
          tone="spe"
          onClick={records.biggestMwJump ? () => onOpenPlayer(records.biggestMwJump!.playerId) : undefined}
        />
      </div>

      <NlCard
        className="nl-records-trophy-card"
        title="Trophäenschrank"
        eyebrow="Meister, Vize und Dritte je Saison"
        actions={
          <span className="nl-records-trophy-hint">
            Karriere-Bestenliste jetzt unter „🏆 Legendäre Spieler“
          </span>
        }
      >
        {recentSeasonChampions.length > 0 ? (
          <ol className="nl-records-trophy-list">
            {recentSeasonChampions.map((entry) => (
              <li key={entry.seasonId} className="nl-records-trophy-row">
                <span className="nl-records-trophy-season">{saisonAnzeige(entry.seasonLabel)}</span>
                <span className="nl-records-trophy-podium">
                  <span className="nl-records-trophy-slot is-gold">
                    <NlMedalBadge kind="gold" title={`Meister ${saisonAnzeige(entry.seasonLabel)}`} />
                    {entry.goldTeamName}
                  </span>
                  {entry.silverTeamName ? (
                    <span className="nl-records-trophy-slot is-silver">
                      <NlMedalBadge kind="silver" title={`Vize ${saisonAnzeige(entry.seasonLabel)}`} />
                      {entry.silverTeamName}
                    </span>
                  ) : null}
                  {entry.bronzeTeamName ? (
                    <span className="nl-records-trophy-slot is-bronze">
                      <NlMedalBadge kind="bronze" title={`Dritter ${saisonAnzeige(entry.seasonLabel)}`} />
                      {entry.bronzeTeamName}
                    </span>
                  ) : null}
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="nl-records-empty-text">Noch keine abgeschlossene Saison mit Endstand.</p>
        )}
      </NlCard>
    </div>
  );
}

function RecordCard({
  label,
  holder,
  sub,
  value,
  tone,
  onClick,
  isOwn = false,
}: {
  label: string;
  holder: string | null;
  sub: string | null;
  value: string | null;
  tone: NlTone;
  onClick?: () => void;
  isOwn?: boolean;
}) {
  const hasData = holder != null && value != null;
  const bodyContent = (
    <>
      <span className="nl-records-card-value nl-tnum">{value}</span>
      <span className="nl-records-card-holder">{holder}</span>
      {sub ? <span className="nl-records-card-sub">{sub}</span> : null}
    </>
  );

  return (
    <article className={`nl-records-card ${nlToneClass(tone)}${isOwn ? " is-own-team" : ""}`}>
      <span className="nl-records-card-label">
        {label}
        {isOwn ? <span className="nl-records-own-tag">dein Team</span> : null}
      </span>
      {!hasData ? (
        <p className="nl-records-empty-text">Keine Daten</p>
      ) : onClick ? (
        <button type="button" className="nl-records-card-body is-interactive" onClick={onClick} title={`${holder} · Profil öffnen`}>
          {bodyContent}
        </button>
      ) : (
        <div className="nl-records-card-body">{bodyContent}</div>
      )}
    </article>
  );
}

type LegendsSortKey = "totalPps" | "appearances" | "mvpTotal" | "seasonsPlayed";

const LEGENDS_TABLE_COLUMNS: Array<NlTableColumn<PlayerCareerLeaderRow>> = [
  { key: "rank", label: "#", align: "right", width: "44px" },
  { key: "playerName", label: "Spieler" },
  { key: "teams", label: "Team(s)" },
  { key: "totalPps", label: "PPs", align: "right", sortable: true, tooltip: "Karriere-Punkte über alle archivierten Saisons" },
  { key: "appearances", label: "Einsätze", align: "right", sortable: true },
  { key: "mvpTotal", label: "MVP", align: "right", sortable: true },
  { key: "seasonsPlayed", label: "Saisons", align: "right", sortable: true },
];

/**
 * "Rekordbuch" — Superlative, die ab dem ersten Spieltag entstehen.
 *
 * GEMELDET: „der rekorde tab ist noch tot da passiert fast gar nichts, keine interessanten
 * infos."
 *
 * Der Reiter hing komplett an archivierten Saisons. Diese Sektion liest stattdessen, was jeder
 * Spieltag ohnehin schreibt — und weil der Snapshot dieselben Listen 1:1 archiviert, gilt jeder
 * Rekord später unverändert weiter. In Saison 1 stammt jeder Halter zwangsläufig aus Saison 1;
 * das ist kein Leerzustand, sondern die Geburt des Rekordbuchs.
 */
function RecordBookSection({
  gameState,
  onOpenPlayer,
}: {
  gameState: GameState;
  onOpenPlayer: (playerId: string) => void;
}) {
  /**
   * WIEDER DER EIGENBAU — und diesmal traegt er.
   *
   * Diese Karte laeuft im Browser. Solange die Anfangsladung `disciplineResults` auf den aktiven
   * Spieltag beschnitt, lieferte ein Eigenbau in jedem Eintrag Halter und Wert eines EINZIGEN
   * Spieltags, beglaubigt von der eigenen Ueberschrift „aus 10 gespielten Spieltagen". Dagegen
   * fuhr eine fertige Projektion mit (`foundationRecordBook`). Seit `8ec6454b` fahren die
   * `disciplineResults` vollstaendig mit; die Projektion war danach nachgemessen wirkungslos und
   * ist entfernt. Es gibt wieder genau eine Rechenstelle.
   */
  const buch = useMemo(() => buildLeagueRecordBook(gameState), [gameState]);
  const alle = [...buch.spieltagsSuperlative, ...buch.serien];

  if (alle.length === 0) {
    return null;
  }

  return (
    <NlCard
      className="nl-recordbook-card"
      eyebrow={`aus ${formatNlNumber(buch.matchdaysPlayed, 0)} gespielten Spieltagen`}
      title="Rekordbuch"
    >
      <p className="nl-leaders-hint">
        Bestmarken aus jedem einzelnen Spieltag. Sie gelten weiter, wenn die Saison ins Archiv wandert — spätere Saisons
        müssen sie brechen.
      </p>
      <div className="nl-recordbook" data-testid="record-book">
        {alle.map((eintrag) => {
          const klickbar = eintrag.playerId != null;
          const inhalt = (
            <>
              <span className="nl-recordbook-label">{eintrag.label}</span>
              <strong className="nl-recordbook-value nl-tnum">{eintrag.displayValue}</strong>
              <span className="nl-recordbook-holder">{eintrag.halter}</span>
              {eintrag.kontext ? (
                <span className={`nl-recordbook-kontext${eintrag.laeuftNoch ? " is-running" : ""}`}>{eintrag.kontext}</span>
              ) : null}
            </>
          );
          return klickbar ? (
            <button
              key={eintrag.id}
              type="button"
              className="nl-recordbook-entry"
              onClick={() => onOpenPlayer(eintrag.playerId as string)}
              title={`${eintrag.beschreibung} — Profil von ${eintrag.halter} öffnen`}
              data-record-id={eintrag.id}
            >
              {inhalt}
            </button>
          ) : (
            <div key={eintrag.id} className="nl-recordbook-entry" title={eintrag.beschreibung} data-record-id={eintrag.id}>
              {inhalt}
            </div>
          );
        })}
      </div>
    </NlCard>
  );
}

/**
 * "Saison-Awards" — Auszeichnungen, die eine ROLLE erzählen.
 *
 * GEWÜNSCHT: „ob wir hier noch mehr awards vergeben könnten für spieler basierend auf ihren
 * achievements".
 *
 * Sitzt bewusst UNTER dem Kategorien-Grid im selben Reiter, nicht in einem eigenen: Awards sind
 * die zweite Lesart derselben Saison, keine andere Ansicht. Jede Karte nennt ihre Bedingung —
 * ein Award, den man nicht nachvollziehen kann, ist nur eine Zahl mit Schleife.
 *
 * Nicht vergebene Awards erscheinen GAR NICHT (der Selector liefert sie erst gar nicht):
 * „Neuzugang der Saison — niemand" wäre eine leere Behauptung.
 */
function SeasonAwardsPanel({
  awards,
  selectedTeamId,
  onOpenPlayer,
}: {
  awards: LeagueSeasonAwards;
  selectedTeamId: string | null;
  onOpenPlayer: (playerId: string) => void;
}) {
  return (
    <NlCard
      eyebrow={
        awards.matchdaysPlayed > 0
          ? `Stand Spieltag ${formatNlNumber(awards.matchdaysPlayed, 0)} · wird laufend neu vergeben`
          : "wird laufend neu vergeben"
      }
      title="Saison-Awards"
      className="nl-leaders-awards-card"
    >
      <div className="nl-leaders-awards" data-testid="season-awards">
        {awards.awards.map((award) => (
          <SeasonAwardCard
            key={award.id}
            award={award}
            isOwn={award.teamId != null && award.teamId === selectedTeamId}
            onOpenPlayer={onOpenPlayer}
          />
        ))}
      </div>
    </NlCard>
  );
}

function SeasonAwardCard({
  award,
  isOwn,
  onOpenPlayer,
}: {
  award: LeagueSeasonAward;
  isOwn: boolean;
  onOpenPlayer: (playerId: string) => void;
}) {
  return (
    <button
      type="button"
      className={`nl-leaders-award${isOwn ? " is-own-team" : ""}`}
      onClick={() => onOpenPlayer(award.playerId)}
      title={`${award.bedingung} — Profil von ${award.playerName} öffnen`}
      data-award-id={award.id}
    >
      <span className="nl-leaders-award-label">{award.label}</span>
      <strong className="nl-leaders-award-holder">{award.playerName}</strong>
      <span className="nl-leaders-award-team">{award.teamCode ?? award.teamName ?? "—"}</span>
      <span className="nl-leaders-award-value nl-tnum">{award.displayValue}</span>
      {award.kontext ? <span className="nl-leaders-award-kontext">{award.kontext}</span> : null}
    </button>
  );
}

/**
 * "Legendäre Spieler" — eigenständiger Hall-of-Fame-Sub-Tab (statt einer
 * bisher versteckten 8-Zeilen-Tabelle unter "Rekorde"): Podium der Top-3
 * Karriere-PPs-Rekordhalter als Hero-Karten, darunter eine sortierbare
 * `NlTable` über die Top-25-Karriereliste (`records.legendaryPlayers`).
 * Rein additiv über `buildLeagueRecordsHallOfFame` — keine neue Berechnung,
 * nur eine andere Präsentation der bereits vorhandenen Karrieredaten.
 */
function LegendaryPlayersPanel({
  records,
  gameState,
  ownTeamId,
  onOpenPlayer,
}: {
  records: LeagueRecordsHallOfFame | null;
  /** Fuer die Ewige Tabelle darunter — sie liest Kader und Transferhistorie direkt. */
  gameState: GameState | null;
  ownTeamId: string | null;
  onOpenPlayer: (playerId: string) => void;
}) {
  const [sort, setSort] = useState<{ key: LegendsSortKey; direction: NlTableSortDirection }>({
    key: "totalPps",
    direction: "desc",
  });

  const legends = records?.legendaryPlayers ?? [];
  const podium = legends.slice(0, 3);
  const sortedRows = useMemo(() => {
    const factor = sort.direction === "asc" ? 1 : -1;
    return [...legends].sort((left, right) => (left[sort.key] - right[sort.key]) * factor);
  }, [legends, sort]);

  function handleSort(key: string) {
    setSort((current) => {
      if (current.key === key) {
        return { key: key as LegendsSortKey, direction: current.direction === "asc" ? "desc" : "asc" };
      }
      return { key: key as LegendsSortKey, direction: "desc" };
    });
  }

  /**
   * Die zweite Sperre.
   *
   * Hier stand `!records.hasHistory` — also „es gibt kein Saison-ARCHIV". Damit blieb der Reiter
   * in Saison 1 leer, selbst nachdem die Karrieredaten die laufende Saison mitzählen. Der Grund
   * war eine falsche Gleichsetzung: „kein Archiv" hiess nicht „keine Karrieredaten".
   *
   * Gefragt wird jetzt, was wirklich zählt: liegen Zeilen vor? Fehlen sie, ist der Leerzustand
   * ehrlich — vor dem ersten Spieltag hat noch niemand gepunktet.
   */
  if (!records || legends.length === 0) {
    return (
      <div className="nl-legends" data-testid="nl-league-legends">
        <NlCard className="nl-records-empty-card" title="🏆 Legendäre Spieler">
          <p className="nl-records-empty-text">
            Noch keine Karrieredaten — sobald der erste Spieltag gerechnet ist, entsteht hier die Bestenliste über
            Punkte, Einsätze und MVP-Auftritte.
          </p>
        </NlCard>
      </div>
    );
  }

  const podiumMedals: Array<"gold" | "silver" | "bronze"> = ["gold", "silver", "bronze"];

  return (
    <div className="nl-legends" data-testid="nl-league-legends">
      <NlCard
        className="nl-legends-podium-card"
        eyebrow={
          // Herkunfts-Etikett statt einer Zahl, die in Saison 1 „0 Saisonen" sagen wuerde:
          // die laufende Saison ZAEHLT, sie ist nur noch nicht archiviert.
          records.hasHistory
            ? `${formatNlNumber(records.seasonCount, 0)} Saison${records.seasonCount === 1 ? "" : "en"} im Archiv · plus laufende`
            : "laufende Saison · noch nichts archiviert"
        }
        title="🏆 Legendäre Spieler"
      >
        <p className="nl-leaders-hint">
          Ligaweite Karriere-Bestenliste — Punkte, Einsätze und MVP-Auftritte. Die laufende Saison zählt mit und wandert
          beim Saisonabschluss ins Archiv.
        </p>
        <div className="nl-legends-podium">
          {podium.map((row, index) => (
            <button
              key={row.playerId}
              type="button"
              className={`nl-legends-podium-card-item nl-tnum is-rank-${index + 1}`}
              onClick={() => onOpenPlayer(row.playerId)}
              title={`${row.playerName} · Profil öffnen`}
            >
              <LeaderAvatar playerId={row.playerId} name={row.playerName} className="nl-legends-podium-avatar" />
              <NlMedalBadge kind={podiumMedals[index]} title={`Rang ${index + 1} · Karriere-PPs`} />
              <span className="nl-legends-podium-name">{row.playerName}</span>
              <span className="nl-legends-podium-teams">{row.teams.join(" · ") || row.teamName || "—"}</span>
              <span className="nl-legends-podium-value">{formatNlNumber(row.totalPps, 1)} PPs</span>
              <span className="nl-legends-podium-sub">
                {formatNlNumber(row.appearances, 0)} Einsätze · {formatNlNumber(row.mvpTotal, 0)} MVP ·{" "}
                {formatNlNumber(row.seasonsPlayed, 0)} Saison{row.seasonsPlayed === 1 ? "" : "en"}
              </span>
            </button>
          ))}
        </div>

        <StatChipRow className="nl-records-career-stats" aria-label="Karriere-Rekordhalter">
          {records.careerAppearancesLeader ? (
            <StatChip
              label="Meiste Auftritte"
              value={formatNlNumber(records.careerAppearancesLeader.appearances, 0)}
              sub={records.careerAppearancesLeader.playerName}
              tone="accent"
              onClick={() => onOpenPlayer(records.careerAppearancesLeader!.playerId)}
              title={`${records.careerAppearancesLeader.playerName} öffnen`}
            />
          ) : null}
          {records.careerPpsLeader ? (
            <StatChip
              label="Karriere-PPs-Rekord"
              value={formatNlNumber(records.careerPpsLeader.totalPps, 1)}
              sub={records.careerPpsLeader.playerName}
              tone="good"
              onClick={() => onOpenPlayer(records.careerPpsLeader!.playerId)}
              title={`${records.careerPpsLeader.playerName} öffnen`}
            />
          ) : null}
          {records.careerMvpLeader ? (
            <StatChip
              label="Meiste MVP-Awards"
              value={formatNlNumber(records.careerMvpLeader.mvpTotal, 0)}
              sub={records.careerMvpLeader.playerName}
              tone="warn"
              onClick={() => onOpenPlayer(records.careerMvpLeader!.playerId)}
              title={`${records.careerMvpLeader.playerName} öffnen`}
            />
          ) : null}
        </StatChipRow>
      </NlCard>

      <NlCard className="nl-legends-table-card" title="Karriere-Bestenliste" eyebrow={`Top ${formatNlNumber(legends.length, 0)}`}>
        <NlTable
          columns={LEGENDS_TABLE_COLUMNS}
          rows={sortedRows}
          rowKey={(row) => row.playerId}
          sortState={{ key: sort.key, direction: sort.direction }}
          onSort={handleSort}
          data-testid="nl-legends-table"
          aria-label="Karriere-Bestenliste"
          renderCell={(row, column) => {
            const rank = sortedRows.indexOf(row) + 1;
            switch (column.key) {
              case "rank":
                return rank;
              case "playerName":
                return (
                  <button
                    type="button"
                    className="nl-legends-table-player"
                    onClick={() => onOpenPlayer(row.playerId)}
                    title={`${row.playerName} · Profil öffnen`}
                  >
                    <LeaderAvatar playerId={row.playerId} name={row.playerName} className="nl-legends-table-avatar" />
                    <strong>{row.playerName}</strong>
                  </button>
                );
              case "teams":
                return row.teams.length > 0 ? row.teams.join(", ") : row.teamName ?? "—";
              case "totalPps":
                return formatNlNumber(row.totalPps, 1);
              case "appearances":
                return formatNlNumber(row.appearances, 0);
              case "mvpTotal":
                return row.mvpTotal > 0 ? formatNlNumber(row.mvpTotal, 0) : "—";
              case "seasonsPlayed":
                return formatNlNumber(row.seasonsPlayed, 0);
              default:
                return null;
            }
          }}
        />
      </NlCard>

      {gameState ? <LegendCriteriaPanel gameState={gameState} legends={legends} onOpenPlayer={onOpenPlayer} /> : null}
      {gameState ? <EternalPlayerTablePanel gameState={gameState} ownTeamId={ownTeamId} onOpenPlayer={onOpenPlayer} /> : null}
    </div>
  );
}

type AllTimeDisciplineFocus =
  | { kind: "overall" }
  | { kind: "area"; id: SeasonDisciplineAreaId }
  | { kind: "discipline"; key: SeasonDisciplineKey; areaId: SeasonDisciplineAreaId };

type AllTimeDisciplineMetric = "points" | "pointsPerAppearance";

const ALL_TIME_DISCIPLINE_METRIC_TABS: Array<{ id: AllTimeDisciplineMetric; label: string }> = [
  { id: "points", label: "Gesamtpunkte" },
  { id: "pointsPerAppearance", label: "Punkte pro Einsatz" },
];

const ALL_TIME_DISCIPLINE_ROW_STEP = 30;

function encodeAllTimeFocus(focus: AllTimeDisciplineFocus): string {
  if (focus.kind === "overall") return "overall";
  if (focus.kind === "area") return `area:${focus.id}`;
  return `discipline:${focus.key}`;
}

function getAllTimeFocusCell(row: PlayerAllTimeDisciplineRow, focus: AllTimeDisciplineFocus): PlayerAllTimeStatCell {
  if (focus.kind === "overall") return row.overall;
  if (focus.kind === "area") return row.byArea[focus.id];
  return (
    row.byDiscipline[focus.key] ?? { points: 0, appearances: 0, pointsPerAppearance: null, seasonsPlayed: 0 }
  );
}

function getAllTimeAreaTone(areaId: SeasonDisciplineAreaId): NlTone {
  if (areaId === "pow") return "pow";
  if (areaId === "spe") return "spe";
  if (areaId === "men") return "men";
  return "soc";
}

/**
 * Eine Zelle der All-Time-Tabelle: Gesamtpunkte fett, Punkte/Einsatz daneben, und wie viele
 * Einsätze/Saisons dahinterstehen — genau Chris' Punkt: „10 Punkte mit einem Einsatz" und „10
 * Punkte mit 5 Einsätzen" müssen unterscheidbar bleiben, nicht nur an der Spitze, sondern in
 * JEDER Zelle (Bereich UND Einzeldisziplin).
 */
function AllTimeDisciplineCell({ cell }: { cell: PlayerAllTimeStatCell }) {
  if (cell.appearances <= 0) {
    return <span className="nl-alltime-cell is-empty">—</span>;
  }
  return (
    <span
      className="nl-alltime-cell"
      title={`${formatNlNumber(cell.points, 1)} Punkte aus ${formatNlNumber(cell.appearances, 0)} Einsätzen über ${formatNlNumber(cell.seasonsPlayed, 0)} Saison${cell.seasonsPlayed === 1 ? "" : "en"} — ${formatNlNumber(cell.pointsPerAppearance ?? 0, 2)} Punkte/Einsatz`}
    >
      <strong className="nl-tnum">{formatNlNumber(cell.points, 1)}</strong>
      <small className="nl-tnum">{formatNlNumber(cell.pointsPerAppearance ?? 0, 2)}/E</small>
      <small className="nl-alltime-cell-meta nl-tnum">
        {formatNlNumber(cell.appearances, 0)} E · {formatNlNumber(cell.seasonsPlayed, 0)} S
      </small>
    </span>
  );
}

/**
 * "All-Time nach Disziplin" — Chris, wörtlich (19.10.): „Diese Top-Listen müssten dann ja
 * eventuell auch mal erweitert werden, dass man da quasi noch filtern kann nach einzelnen
 * Bereichen und einzelnen Disziplinen. […] nach 5 Seasons schon sehen […] wer war der Beste in
 * Fechten? Ja, und auch in Fechten pro Einsatz." Und zur Spaltenstruktur: „erst die Bereiche
 * […] Power, Speed, Mental, Social, und dass man das dann nochmal aufklappen kann und es eine
 * eigene Spalte gibt für jede einzelne Disziplin."
 *
 * Spaltenstruktur folgt der Teamtabelle/Spieler-Historie: Bereichsspalten standardmäßig
 * eingeklappt (Vorbild: `PlayerDrawerHistoryTable`/`SeasonStandingsNewLook`), je Bereich ein
 * Expand-Header (`season-v2-expand-header`, dieselbe Klasse wie dort) öffnet die Einzeldisziplin-
 * Spalten dieses Bereichs (`SEASON_DISCIPLINE_AREA_GROUPS_IN_STANDARD_ORDER` — nicht neu erfunden,
 * dieselbe Bereichszuordnung wie überall sonst im Spiel).
 *
 * "Filtern" ist die Fokus-Auswahl (Select): sie sortiert die GANZE Tabelle nach dem gewählten
 * Bereich/der gewählten Disziplin (und klappt dessen Bereich automatisch auf) — die Antwort auf
 * „wer war der Beste in Fechten" ist dann schlicht Zeile 1. Der Metrik-Umschalter daneben
 * entscheidet, ob diese Sortierung nach Gesamtpunkten oder nach Punkten/Einsatz läuft; JEDE Zelle
 * zeigt aber immer BEIDE Zahlen, unabhängig von Fokus/Metrik.
 */
function AllTimeDisciplineLeadersPanel({
  rows,
  hasHistory,
  seasonCount,
  onOpenPlayer,
}: {
  rows: PlayerAllTimeDisciplineRow[];
  hasHistory: boolean;
  seasonCount: number;
  onOpenPlayer: (playerId: string) => void;
}) {
  const [metric, setMetric] = useState<AllTimeDisciplineMetric>("points");
  const [focus, setFocus] = useState<AllTimeDisciplineFocus>({ kind: "overall" });
  const [expandedAreas, setExpandedAreas] = useState<Record<SeasonDisciplineAreaId, boolean>>({
    pow: false,
    spe: false,
    men: false,
    soc: false,
  });
  const [visibleCount, setVisibleCount] = useState(ALL_TIME_DISCIPLINE_ROW_STEP);

  const sortedRows = useMemo(() => {
    return [...rows].sort((left, right) => {
      const leftValue = getAllTimeFocusCell(left, focus)[metric] ?? 0;
      const rightValue = getAllTimeFocusCell(right, focus)[metric] ?? 0;
      if (rightValue !== leftValue) return rightValue - leftValue;
      return left.playerName.localeCompare(right.playerName, "de");
    });
  }, [rows, focus, metric]);

  function handleFocusChange(value: string) {
    if (value === "overall") {
      setFocus({ kind: "overall" });
      return;
    }
    const [kind, id] = value.split(":");
    if (kind === "area" && (id === "pow" || id === "spe" || id === "men" || id === "soc")) {
      setFocus({ kind: "area", id });
      return;
    }
    if (kind === "discipline") {
      const group = SEASON_DISCIPLINE_AREA_GROUPS_IN_STANDARD_ORDER.find((candidate) =>
        candidate.keys.includes(id as SeasonDisciplineKey),
      );
      if (group) {
        setFocus({ kind: "discipline", key: id as SeasonDisciplineKey, areaId: group.id });
        setExpandedAreas((current) => ({ ...current, [group.id]: true }));
      }
    }
  }

  function toggleArea(areaId: SeasonDisciplineAreaId) {
    setExpandedAreas((current) => ({ ...current, [areaId]: !current[areaId] }));
  }

  if (!hasHistory && rows.length === 0) {
    return (
      <div className="nl-alltime-discipline" data-testid="nl-alltime-discipline-leaders">
        <NlCard className="nl-records-empty-card" title="Ewige Bestwerte nach Disziplin">
          <p className="nl-records-empty-text">
            Noch keine Karrieredaten — sobald der erste Spieltag gerechnet ist, entsteht hier die All-Time-Bestenliste je
            Bereich und Disziplin, mit Gesamtpunkten und Punkten pro Einsatz.
          </p>
        </NlCard>
      </div>
    );
  }

  const visibleRows = sortedRows.slice(0, visibleCount);
  const canShowMore = visibleCount < sortedRows.length;

  return (
    <div className="nl-alltime-discipline" data-testid="nl-alltime-discipline-leaders">
      <NlCard
        className="nl-alltime-discipline-card"
        eyebrow={
          hasHistory
            ? `${formatNlNumber(seasonCount, 0)} Saison${seasonCount === 1 ? "" : "en"} im Archiv · plus laufende`
            : "laufende Saison · noch nichts archiviert"
        }
        title="Ewige Bestwerte nach Disziplin"
      >
        <p className="nl-leaders-hint">
          Wer war über mehrere Saisons der Beste — in welchem Bereich, in welcher Disziplin? Jede Zelle zeigt
          Gesamtpunkte UND Punkte pro Einsatz, dazu wie viele Einsätze/Saisons dahinterstehen — zehn Punkte aus einem
          Einsatz sind nicht dasselbe wie zehn Punkte aus fünf.
        </p>
        <div className="nl-alltime-discipline-controls">
          <label className="nl-alltime-discipline-focus">
            <span>Sortiert nach</span>
            <select value={encodeAllTimeFocus(focus)} onChange={(event) => handleFocusChange(event.target.value)}>
              <option value="overall">Gesamt (alle Disziplinen)</option>
              {SEASON_DISCIPLINE_AREA_GROUPS_IN_STANDARD_ORDER.map((group) => (
                <optgroup key={group.id} label={group.label}>
                  <option value={`area:${group.id}`}>{group.label} (Bereich gesamt)</option>
                  {group.keys.map((key) => (
                    <option key={key} value={`discipline:${key}`}>
                      {SEASON_DISCIPLINE_LABELS[key]}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          <NlSubTabs
            items={ALL_TIME_DISCIPLINE_METRIC_TABS}
            activeId={metric}
            onSelect={(id) => setMetric(id as AllTimeDisciplineMetric)}
            aria-label="Metrik für die Sortierung"
            className="nl-alltime-discipline-metric-tabs"
          />
        </div>
        <div className="nl-table-shell nl-alltime-discipline-table-shell">
          <table className="nl-table nl-tnum is-zebra is-hoverable is-sticky-head nl-alltime-discipline-table">
            <thead>
              <tr>
                <th className="is-align-right">#</th>
                <th>Spieler</th>
                <th>Saisons</th>
                {SEASON_DISCIPLINE_AREA_GROUPS_IN_STANDARD_ORDER.map((group) => {
                  const expanded = expandedAreas[group.id];
                  const isFocused =
                    (focus.kind === "area" && focus.id === group.id) ||
                    (focus.kind === "discipline" && focus.areaId === group.id);
                  return (
                    <Fragment key={group.id}>
                      <th className={`${nlToneClass(getAllTimeAreaTone(group.id))}${isFocused ? " is-focused" : ""}`}>
                        <button
                          type="button"
                          className={`season-v2-expand-header${expanded ? " is-expanded" : ""}`}
                          onClick={() => toggleArea(group.id)}
                          aria-expanded={expanded}
                        >
                          <span>{group.label}</span>
                          <b>{expanded ? "−" : "+"}</b>
                        </button>
                      </th>
                      {expanded
                        ? group.keys.map((key) => (
                            <th
                              key={key}
                              className={`${nlToneClass(getAllTimeAreaTone(group.id))} is-discipline-child${
                                focus.kind === "discipline" && focus.key === key ? " is-focused" : ""
                              }`}
                              title={SEASON_DISCIPLINE_LABELS[key]}
                            >
                              {SEASON_DISCIPLINE_LABELS[key]}
                            </th>
                          ))
                        : null}
                    </Fragment>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {visibleRows.map((row, index) => (
                <tr key={row.playerId}>
                  <td className="is-align-right nl-tnum">{index + 1}</td>
                  <td>
                    {/* Opus-Review PR #1295 (Chris, Punkt A): Portrait wie in der Legenden-Tabelle
                        nebenan (`LeaderAvatar`, `nl-legends-table-avatar`) — vorher nur Name/Team. */}
                    <span className="nl-alltime-player-cell">
                      <LeaderAvatar playerId={row.playerId} name={row.playerName} className="nl-legends-table-avatar" />
                      <span>
                        <button type="button" className="nl-alltime-player-link" onClick={() => onOpenPlayer(row.playerId)}>
                          {row.playerName}
                        </button>
                        <span className="nl-alltime-player-team">{row.teamCode ?? row.teamName ?? "—"}</span>
                      </span>
                    </span>
                  </td>
                  <td className="is-align-right nl-tnum">{formatNlNumber(row.seasonsPlayed, 0)}</td>
                  {SEASON_DISCIPLINE_AREA_GROUPS_IN_STANDARD_ORDER.map((group) => (
                    <Fragment key={group.id}>
                      <td
                        className={
                          (focus.kind === "area" && focus.id === group.id) ||
                          (focus.kind === "discipline" && focus.areaId === group.id)
                            ? "is-focused"
                            : undefined
                        }
                      >
                        <AllTimeDisciplineCell cell={row.byArea[group.id]} />
                      </td>
                      {expandedAreas[group.id]
                        ? group.keys.map((key) => (
                            <td
                              key={key}
                              className={focus.kind === "discipline" && focus.key === key ? "is-focused" : undefined}
                            >
                              <AllTimeDisciplineCell
                                cell={
                                  row.byDiscipline[key] ?? {
                                    points: 0,
                                    appearances: 0,
                                    pointsPerAppearance: null,
                                    seasonsPlayed: 0,
                                  }
                                }
                              />
                            </td>
                          ))
                        : null}
                    </Fragment>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {canShowMore ? (
          <button
            type="button"
            className="nl-alltime-discipline-show-more"
            onClick={() => setVisibleCount((current) => current + ALL_TIME_DISCIPLINE_ROW_STEP)}
          >
            Mehr anzeigen ({sortedRows.length - visibleCount} weitere)
          </button>
        ) : null}
      </NlCard>
    </div>
  );
}

/**
 * "Wer wird unsterblich?" — die Legenden-Definition als sichtbares Langzeitziel.
 *
 * GEWÜNSCHT: „Legendäre spieler definieren."
 *
 * Vorher hieß „legendär" schlicht: steht in den Top 25 der Karriere-PPs. Das ist eine
 * Sortierung, keine Definition — in einer Liste der besten 25 sind immer 25 Spieler, auch am
 * ersten Spieltag. Ein Status, den man weder verfehlen noch verlieren kann, ist keiner.
 *
 * In Saison 1 kann es per Definition keine Legenden geben (Kriterium „Dauer" verlangt drei
 * Saisons). Statt eines Leerzustands zeigt der Reiter deshalb die KRITERIEN selbst und die
 * Anwärter mit Fortschritt — dieselben Resolver, die später den Status verleihen. Die Anzeige
 * graduiert, es entsteht keine zweite Ansicht.
 */
function LegendCriteriaPanel({
  gameState,
  legends,
  onOpenPlayer,
}: {
  gameState: GameState;
  legends: PlayerCareerLeaderRow[];
  onOpenPlayer: (playerId: string) => void;
}) {
  const bewertung = useMemo(() => buildLeagueLegends(gameState, legends), [gameState, legends]);
  const zeigeLegenden = bewertung.legends.length > 0;
  const liste = zeigeLegenden ? bewertung.legends : bewertung.anwaerter;

  // Audit-Befund 6: 10 Anwärter × 5 Kriterienzeilen, fast alle identisch auf 0/5.
  // Standard: nur Anwärter mit mindestens einem erfüllten Kriterium ausgeklappt
  // (ersatzweise die ersten drei, wenn noch niemand eines erfüllt) — der Rest
  // hinter einem Knopf mit ehrlicher Zählung statt einer halben Seite Wiederholung.
  const [alleAnwaerterSichtbar, setAlleAnwaerterSichtbar] = useState(false);
  const mitFortschritt = liste.filter((kandidat) => kandidat.erfuellteAnzahl > 0);
  const standardListe = zeigeLegenden ? liste : mitFortschritt.length > 0 ? mitFortschritt : liste.slice(0, 3);
  const sichtbareListe = alleAnwaerterSichtbar ? liste : standardListe;
  const verborgeneAnwaerter = liste.length - sichtbareListe.length;

  return (
    <NlCard
      className="nl-legend-criteria-card"
      eyebrow={
        zeigeLegenden
          ? `${formatNlNumber(bewertung.legends.length, 0)} Legende${bewertung.legends.length === 1 ? "" : "n"}`
          : `frühestens ab Saison ${formatNlNumber(bewertung.moeglichAbSaison, 0)} · aktuell Saison ${formatNlNumber(bewertung.aktuelleSaison, 0)}`
      }
      title={zeigeLegenden ? "Legenden" : "Auf dem Weg zur Legende"}
    >
      <p className="nl-leaders-hint">
        Legende wird, wer <strong>mindestens {formatNlNumber(bewertung.moeglichAbSaison, 0)} Saisons</strong> gespielt hat
        und dazu <strong>zwei weitere Kriterien</strong> erfüllt. Die Dauer ist Pflicht — sonst wäre jeder Saison-1-Leader
        sofort Legende.
      </p>

      <ol className="nl-legend-candidates" data-testid="legend-candidates">
        {sichtbareListe.map((kandidat) => (
          <li key={kandidat.playerId} className="nl-legend-candidate">
            <button type="button" className="nl-legend-candidate-head" onClick={() => onOpenPlayer(kandidat.playerId)}>
              <strong>{kandidat.playerName}</strong>
              <small>{kandidat.teamName ?? "—"}</small>
              <span className="nl-legend-score nl-tnum">
                {formatNlNumber(kandidat.erfuellteAnzahl, 0)}/5
              </span>
            </button>
            <ul className="nl-legend-criterialist">
              {kandidat.criteria.map((kriterium) => (
                <li
                  key={kriterium.id}
                  className={`nl-legend-criterion${kriterium.erfuellt ? " is-met" : ""}`}
                  title={kriterium.erklaerung}
                >
                  <span aria-hidden="true">{kriterium.erfuellt ? "✓" : "○"}</span>
                  <span className="nl-legend-criterion-label">{kriterium.label}</span>
                  <span className="nl-legend-criterion-stand">{kriterium.stand}</span>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
      {verborgeneAnwaerter > 0 ? (
        <button
          type="button"
          className="nl-rankdrawer-more"
          data-testid="legend-candidates-show-all"
          onClick={() => setAlleAnwaerterSichtbar(true)}
        >
          {formatNlNumber(verborgeneAnwaerter, 0)} weitere Anwärter anzeigen — bisher ohne erfülltes Kriterium
        </button>
      ) : null}
    </NlCard>
  );
}

/**
 * "Ewige Tabelle" — das Vereinsgedächtnis.
 *
 * GEWÜNSCHT: „…so ne ewige tabelle ALLER spieler aus dem team … alle spieler die das team je
 * hatte mit allen PPs usw. Aber dass man auch wechseln kann auf ALLE spieler und sehen kann wer
 * ist all time best."
 *
 * Der Umschalter beantwortet zwei verschiedene Fragen mit einer Tabelle: „was hat uns dieser
 * Spieler gebracht" (Team-Sicht, nur die für DIESES Team erspielten PPs) und „wer ist der Beste,
 * den die Liga je gesehen hat" (Liga-Sicht, Karrieresumme).
 *
 * Die Team-Sicht ist für jedes Team wählbar — Kader und PPs sind öffentliche Daten, die
 * Leader-Kacheln zeigen sie ohnehin für alle 32 Teams.
 */
function EternalPlayerTablePanel({
  gameState,
  ownTeamId,
  onOpenPlayer,
}: {
  gameState: GameState;
  ownTeamId: string | null;
  onOpenPlayer: (playerId: string) => void;
}) {
  const [scopeTeamId, setScopeTeamId] = useState<string | null>(ownTeamId);
  const [sichtbar, setSichtbar] = useState(ETERNAL_TABLE_STEP);

  const scope = useMemo<EternalPlayerScope>(
    () => (scopeTeamId ? { kind: "team", teamId: scopeTeamId } : { kind: "league" }),
    [scopeTeamId],
  );
  const tabelle = useMemo(() => buildEternalPlayerTable(gameState, scope), [gameState, scope]);
  const istTeamSicht = tabelle.scope.kind === "team";

  const teamsAlphabetisch = useMemo(
    () => [...(gameState.teams ?? [])].sort((links, rechts) => links.name.localeCompare(rechts.name, "de")),
    [gameState.teams],
  );

  function wechsle(naechsterTeamId: string | null) {
    setScopeTeamId(naechsterTeamId);
    // Beim Wechsel wieder einklappen — sonst reisst ein zuvor aufgeklapptes Team die 330 Zeilen
    // der Liga-Sicht ungefragt auf.
    setSichtbar(ETERNAL_TABLE_STEP);
  }

  return (
    <NlCard
      className="nl-eternal-card"
      eyebrow={
        tabelle.onlyCurrentSeason
          ? "bisher 1 Saison · wächst mit jedem Saisonabschluss"
          : `${formatNlNumber(tabelle.seasonCount, 0)} Saisons`
      }
      title="Ewige Tabelle"
    >
      <div className="nl-eternal-switch" role="group" aria-label="Auswahl der Ewigen Tabelle">
        {ownTeamId ? (
          <button
            type="button"
            className={`nl-eternal-pill${scopeTeamId === ownTeamId ? " is-active" : ""}`}
            onClick={() => wechsle(ownTeamId)}
            data-testid="eternal-scope-own"
          >
            Mein Team
          </button>
        ) : null}
        <button
          type="button"
          className={`nl-eternal-pill${scopeTeamId == null ? " is-active" : ""}`}
          onClick={() => wechsle(null)}
          data-testid="eternal-scope-league"
        >
          Ganze Liga
        </button>
        <label className="nl-eternal-teamselect">
          <span className="nl-eternal-teamselect-label">Team wählen</span>
          <select
            value={scopeTeamId ?? ""}
            onChange={(event) => wechsle(event.target.value === "" ? null : event.target.value)}
          >
            <option value="">— ganze Liga —</option>
            {teamsAlphabetisch.map((team) => (
              <option key={team.teamId} value={team.teamId}>
                {team.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <p className="nl-leaders-hint">
        {istTeamSicht
          ? "Alle Spieler, die je für dieses Team gespielt haben — gewertet werden nur die PPs, die sie FÜR DIESES TEAM geholt haben. Verkaufte Spieler bleiben mit ihrer Bilanz stehen."
          : "Alle Spieler mit Karrieredaten, sortiert nach Karriere-PPs — das ist die All-Time-Bestenliste."}
      </p>

      {tabelle.rows.length === 0 ? (
        <p className="nl-records-empty-text">Noch keine Einträge — sobald ein Spieltag gerechnet ist, füllt sich die Tabelle.</p>
      ) : (
        <>
          <ol className="nl-eternal-list" data-testid="eternal-player-table">
            {tabelle.rows.slice(0, sichtbar).map((row, index) => (
              <li key={row.playerId} className="nl-eternal-row">
                <button type="button" className="nl-eternal-rowbtn" onClick={() => onOpenPlayer(row.playerId)}>
                  <span className="nl-eternal-rank nl-tnum">#{index + 1}</span>
                  <span className="nl-eternal-name">
                    <strong>{row.playerName}</strong>
                    <small>
                      {istTeamSicht
                        ? `${row.zeitraum} · ${formatNlNumber(row.appearances, 0)} Einsätze · ${ETERNAL_STATUS_LABEL[row.status]}${
                            row.verkauftAn ? ` an ${row.verkauftAn}` : ""
                          }`
                        : `${row.zeitraum} · ${formatNlNumber(row.appearances, 0)} Einsätze · ${
                            row.teams.length > 0 ? row.teams.join(", ") : row.teamName ?? "—"
                          }`}
                    </small>
                  </span>
                  <span className="nl-eternal-points nl-tnum">{formatNlNumber(row.points, 1)}</span>
                  {istTeamSicht && row.careerPoints !== row.points ? (
                    <span className="nl-eternal-career nl-tnum" title="PPs über die ganze Karriere">
                      {formatNlNumber(row.careerPoints, 1)} ges.
                    </span>
                  ) : null}
                </button>
              </li>
            ))}
          </ol>
          {tabelle.rows.length > sichtbar ? (
            <button
              type="button"
              className="nl-rankdrawer-more"
              data-testid="eternal-show-all"
              onClick={() => setSichtbar(tabelle.rows.length)}
            >
              Alle {formatNlNumber(tabelle.rows.length, 0)} anzeigen
            </button>
          ) : null}
        </>
      )}
    </NlCard>
  );
}

/** Wie viele Zeilen die Ewige Tabelle zunächst zeigt — reine Render-Kappung, wie im Drawer. */
const ETERNAL_TABLE_STEP = 25;

const ETERNAL_STATUS_LABEL: Record<EternalPlayerStatus, string> = {
  im_kader: "im Kader",
  verkauft: "verkauft",
  weg: "nicht mehr im Team",
};

/**
 * D11 — Own-Team-Leaderboard-Footprint: kompakte Zusammenfassung im Header,
 * wie viele Top-5-Slots das Manager-Team hält und was die beste Platzierung ist.
 * Rein aus den öffentlichen Ranglisten-Einträgen (fog-safe).
 */
function OwnTeamFootprintSummary({
  footprint,
  onOpenPlayer,
}: {
  footprint: OwnTeamLeaderboardFootprint;
  onOpenPlayer: (playerId: string) => void;
}) {
  const hasTop5 = footprint.top5SlotCount > 0;
  return (
    <StatChipRow className="nl-leaders-footprint" aria-label="Dein Team in den Ranglisten">
      <StatChip
        label="Dein Team"
        value={hasTop5 ? `${formatNlNumber(footprint.top5SlotCount, 0)}× Top-5` : "—"}
        sub={
          hasTop5
            ? `in ${formatNlNumber(footprint.categoriesWithTop5, 0)} von ${formatNlNumber(footprint.trackedCategories, 0)} Kategorien`
            : "noch kein Top-5-Eintrag"
        }
        tone={hasTop5 ? "good" : "neutral"}
      />
      {footprint.bestPlacement ? (
        <StatChip
          label="Beste Platzierung"
          value={`#${formatNlNumber(footprint.bestPlacement.rank, 0)}`}
          sub={`${footprint.bestPlacement.categoryLabel} · ${footprint.bestPlacement.playerName}`}
          tone="accent"
          onClick={() => onOpenPlayer(footprint.bestPlacement!.playerId)}
          title={`${footprint.bestPlacement.playerName} öffnen`}
        />
      ) : null}
      {footprint.leaderCount > 0 ? (
        <StatChip
          label="Liga-Anführer"
          value={`${formatNlNumber(footprint.leaderCount, 0)}× Rang 1`}
          tone="warn"
        />
      ) : null}
    </StatChipRow>
  );
}

/**
 * D7 — "Saison-Bestwerte (laufend)": ab S1/MD1 lebendige Bestmarken aus
 * öffentlichen/laufenden Daten (Kategorie-Leader + höchster Kaderwert). Klar von
 * den archivierten All-Time-Rekorden abgegrenzt.
 */
function SeasonBestsSection({
  seasonBests,
  onOpenPlayer,
}: {
  seasonBests: LeagueSeasonBests;
  onOpenPlayer: (playerId: string) => void;
}) {
  return (
    <NlCard
      className="nl-records-seasonbests-card"
      eyebrow={saisonAnzeige(seasonBests.seasonLabel)}
      title="Saison-Bestwerte (laufend)"
      data-testid="nl-league-season-bests"
    >
      {seasonBests.entries.length > 0 ? (
        <div className="nl-records-grid nl-records-seasonbests-grid">
          {seasonBests.entries.map((entry) => (
            <RecordCard
              key={entry.key}
              label={entry.label}
              holder={entry.holderName}
              sub={entry.holderSub}
              value={entry.displayValue}
              tone={entry.tone}
              isOwn={entry.isOwn}
              onClick={entry.playerId ? () => onOpenPlayer(entry.playerId as string) : undefined}
            />
          ))}
        </div>
      ) : (
        <p className="nl-records-empty-text">
          Noch keine laufenden Bestwerte — sobald Spielerwerte vorliegen, erscheinen hier die aktuellen Saison-Bestmarken.
        </p>
      )}
    </NlCard>
  );
}

/**
 * D6 — "Erfolge / Meilensteine": read-time aus gameState + Kategorien
 * abgeleitete Meilensteine des Manager-Teams. Erreichte zuerst (mit Haken und —
 * wo bekannt — Saison), offene gesperrt mit Ziel. Fog-safe: nur öffentliche
 * Metriken des eigenen Teams.
 */
function LeagueAchievementsPanel({
  achievements,
  onOpenPlayer,
}: {
  achievements: LeagueAchievements;
  onOpenPlayer: (playerId: string) => void;
}) {
  if (!achievements.hasTeam) {
    return (
      <NlCard className="nl-achievements-empty-card" title="Erfolge & Meilensteine">
        <p className="nl-records-empty-text">
          Wähle ein Manager-Team, um seine Erfolge und Meilensteine zu sehen.
        </p>
      </NlCard>
    );
  }
  if (!achievements.hasData) {
    return (
      <NlCard className="nl-achievements-empty-card" title="Erfolge & Meilensteine">
        <div role="status" aria-busy="true">
          <span className="sr-only">Erfolge werden geladen …</span>
          <NlSkeletonCard lines={3} />
        </div>
      </NlCard>
    );
  }

  const reached = achievements.achievements.filter((achievement) => achievement.state === "reached");
  const locked = achievements.achievements.filter((achievement) => achievement.state === "locked");

  return (
    <div className="nl-achievements" data-testid="nl-league-achievements">
      <NlCard
        className="nl-achievements-head-card"
        eyebrow={achievements.teamName ?? undefined}
        title="Erfolge & Meilensteine"
      >
        <p className="nl-records-empty-text nl-achievements-progress">
          {formatNlNumber(achievements.reachedCount, 0)} von {formatNlNumber(achievements.totalCount, 0)} Meilensteinen erreicht.
        </p>
        <div
          className="nl-achievements-progress-track"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={achievements.totalCount}
          aria-valuenow={achievements.reachedCount}
          aria-label="Erreichte Meilensteine"
        >
          <span
            className="nl-achievements-progress-fill"
            style={{
              width: `${achievements.totalCount > 0 ? (achievements.reachedCount / achievements.totalCount) * 100 : 0}%`,
            }}
          />
        </div>
      </NlCard>

      {reached.length > 0 ? (
        <div className="nl-achievements-group">
          <h3 className="nl-achievements-group-title">Erreicht ({formatNlNumber(reached.length, 0)})</h3>
          <div className="nl-achievements-list">
            {reached.map((achievement) => (
              <AchievementRow key={achievement.id} achievement={achievement} onOpenPlayer={onOpenPlayer} />
            ))}
          </div>
        </div>
      ) : null}

      {locked.length > 0 ? (
        <div className="nl-achievements-group">
          <h3 className="nl-achievements-group-title">Als Nächstes ({formatNlNumber(locked.length, 0)})</h3>
          <div className="nl-achievements-list">
            {locked.map((achievement) => (
              <AchievementRow key={achievement.id} achievement={achievement} onOpenPlayer={onOpenPlayer} />
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function AchievementRow({
  achievement,
  onOpenPlayer,
}: {
  achievement: LeagueAchievement;
  onOpenPlayer: (playerId: string) => void;
}) {
  const isReached = achievement.state === "reached";
  const interactive = isReached && achievement.playerId != null;
  const metaLine = isReached
    ? achievement.detail ?? achievement.progressLabel
    : achievement.progressLabel ?? achievement.targetLabel;

  const body = (
    <>
      <span className={`nl-achievement-icon ${nlToneClass(isReached ? achievement.tone : "neutral")}`} aria-hidden="true">
        {isReached ? "✓" : "🔒"}
      </span>
      <span className="nl-achievement-copy">
        <span className="nl-achievement-headline">
          <strong className="nl-achievement-label">{achievement.label}</strong>
          <span className="nl-achievement-group-tag">{getLeagueAchievementGroupLabel(achievement.group)}</span>
        </span>
        <span className="nl-achievement-desc">{achievement.description}</span>
        {metaLine ? <span className="nl-achievement-meta nl-tnum">{metaLine}</span> : null}
        {!isReached && achievement.targetLabel && achievement.targetLabel !== metaLine ? (
          <span className="nl-achievement-target">{achievement.targetLabel}</span>
        ) : null}
      </span>
      {isReached && achievement.contextLabel ? (
        <span className="nl-achievement-context">{achievement.contextLabel}</span>
      ) : null}
    </>
  );

  const className = `nl-achievement-row${isReached ? " is-reached" : " is-locked"}`;

  if (interactive) {
    return (
      <button
        type="button"
        className={`${className} is-interactive`}
        onClick={() => onOpenPlayer(achievement.playerId as string)}
        title="Spielerprofil öffnen"
      >
        {body}
      </button>
    );
  }

  return <div className={className}>{body}</div>;
}
