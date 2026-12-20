/**
 * WOHER DIE SAISONSTAND-ZEILEN IHRE PUNKTE NEHMEN — die reine Rechnung hinter `useSeasonStandRows`.
 *
 * GEMELDET VON CHRIS (28.11.): „nach dem ersten spieltag in der neuen season wurde der saisonstand gar
 * nicht auf 0 gesetzt!" Saisonstand „Season 2 · nach Spieltag 1 von 20": Death Peaches 0-0-2, aber
 * 45 Punkte; Undercover Agents 0-0-2, 49 Punkte; Terrible Teachers 33. „Zum Titel −4 / zur
 * Abstiegszone +10" rechneten damit.
 *
 * BEFUND (Live-Abbild 28.11., Save `nzr0z9`): der GEBUCHTE Stand war richtig — `seasonState.standings`
 * trägt nach S2-Spieltag 1 genau die S2-Punkte (D-P 0, U-A 0, N-N 4; Nachrechnung aus den gebuchten
 * Disziplin-Ergebnissen: 0 Abweichungen von 32). Die 45/49/33 sind EXAKT die S1-Endpunkte aus dem
 * Saisonarchiv (`seasonSnapshots[season-1].finalStandings`), und „−4 / +10" ergibt sich genau, wenn
 * man diese Archivpunkte in die heutige Liga-1-Besetzung legt. Weg dorthin: der Browser hielt einen
 * Saisonstand-Feed (`/api/season/standings-overview`), der für `season-1` angefragt worden war —
 * angefragt mit der veralteten `seasonOverviewSeasonId` (Closure) oder als langsamere, ältere Antwort,
 * die nach der für `season-2` ankam. Weil der Server da schon in Saison 2 stand, antwortete er mit dem
 * ARCHIV von Saison 1 (`source.kind: "season_snapshot"`). `useSeasonStandRows` prüfte die Saison des
 * Feeds nicht: `kind === "season_snapshot"` schaltete die Tabelle auf den Archivpfad, und die
 * Archivpunkte überschrieben `gameState.seasonState.standings` — während S-U-N, Bereiche und
 * Formpunkte (die `seasonOverviewSeasonId` = season-2 lesen) richtig frisch waren.
 *
 * DIE REGEL: ein Feed zählt nur für die Saison, für die er gebaut wurde (`scope.seasonId`). Für die
 * laufende Saison kommen die Punkte aus `seasonState.standings` — derselben Quelle, aus der Sponsor-
 * Leistungsteil, Vorstand, Rangprämien und Auf-/Abstieg lesen (`buildTeamSeasonOverviewRows`). Die
 * Archivpunkte einer Vorsaison erscheinen nur, wenn genau diese Vorsaison gewählt ist.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import type { SeasonGuvPosten } from "@/lib/finance/season-end-guv";
import {
  buildLightweightTeamSeasonStandRows,
  buildTeamSeasonOverviewRows,
  type TeamManagementSnapshotRow,
} from "@/lib/foundation/team-management-overview";
import { hydrateTeamOverviewSliceRows, type TeamOverviewSliceRow } from "@/lib/foundation/team-overview-slice";
import { vergleicheTabellenKennzahlen } from "@/lib/standings/standings-tiebreaker-policy";
import { tabellenKennzahlenVon } from "@/lib/standings/tabellen-kennzahlen";
import { ligaVonAusSpielstand, rangJeLiga } from "@/lib/season/liga-raenge";

export type SeasonStandingsFeedItem = {
  teamId: string;
  rank: number | null;
  points: number | null;
  /** Task #159: Punkteverhältnis — `null` außerhalb von Battle-Saves, s. `foundation-page-types.ts`. */
  verhaeltnis: number | null;
  cash: number | null;
  cashFc: number | null;
  startplatz: number | null;
  rankDiff: number | null;
  sponsorBasis: number | null;
  sponsorRank: number | null;
  sponsorTotal: number | null;
  guv: number | null;
  guvPosten: SeasonGuvPosten[] | null;
  tvGeldCash?: number | null;
  cashTotal: number | null;
  form: number | null;
  transfers: number | null;
  rosterCount: number | null;
  salaryTotal: number | null;
  marketValueTotal: number | null;
  disciplineValues: Record<string, number | null>;
};

export type SeasonStandingsFeed = {
  items: SeasonStandingsFeedItem[];
  source: { kind: string };
  /** Für welche Saison der Server den Feed gebaut hat. Fehlt nur bei Fehlerantworten und Alt-Feeds. */
  scope?: { saveId?: string; seasonId: string } | null;
} | null;

export type SeasonManagementFeed = {
  items: Array<{
    teamId: string;
    startBudget: number | null;
    playerMin: number | null;
    playerOpt: number | null;
  }>;
} | null;

type StandingsByTeamId = NonNullable<Parameters<typeof buildLightweightTeamSeasonStandRows>[0]["standingsByTeamId"]>;
type TransferSummaryByTeamId = NonNullable<Parameters<typeof buildLightweightTeamSeasonStandRows>[0]["transferSummaryByTeamId"]>;

/**
 * Der Feed, falls er zur gezeigten Saison gehört — sonst `null`. Ein Feed ohne `scope` (Fehlerantwort,
 * Alt-Feed) wird nur dann verworfen, wenn er ein Archiv ist und die gezeigte Saison die laufende: ein
 * Archiv-Feed kann nie die laufende Saison beschreiben.
 */
export function standingsFeedFuerSaison<F extends { source?: { kind?: string } | null; scope?: { seasonId?: string | null } | null }>(
  feed: F | null | undefined,
  gezeigteSaisonId: string,
  laufendeSaisonId: string,
): F | null {
  if (!feed) return null;
  const feedSaisonId = feed.scope?.seasonId ?? null;
  if (feedSaisonId) return feedSaisonId === gezeigteSaisonId ? feed : null;
  if (feed.source?.kind === "season_snapshot" && gezeigteSaisonId === laufendeSaisonId) return null;
  return feed;
}

/** Zeigt die Tabelle ein Archiv? Nur wenn eine andere als die laufende Saison gewählt ist (oder der passende Feed ein Archiv ist). */
export function istSaisonstandArchivAnsicht(input: {
  gezeigteSaisonId: string;
  laufendeSaisonId: string;
  feed: SeasonStandingsFeed;
}): boolean {
  return input.gezeigteSaisonId !== input.laufendeSaisonId || input.feed?.source.kind === "season_snapshot";
}

/** Feed-Zeilen je Team (nur die Felder, die die Tabelle liest). */
export function standingsAusFeed(feed: SeasonStandingsFeed): Record<string, Omit<SeasonStandingsFeedItem, "teamId">> {
  return Object.fromEntries(
    (feed?.items ?? []).map((item) => [
      item.teamId,
      {
        rank: item.rank,
        points: item.points,
        verhaeltnis: item.verhaeltnis,
        cash: item.cash,
        cashFc: item.cashFc,
        startplatz: item.startplatz,
        rankDiff: item.rankDiff,
        sponsorBasis: item.sponsorBasis,
        sponsorRank: item.sponsorRank,
        sponsorTotal: item.sponsorTotal,
        guv: item.guv,
        guvPosten: item.guvPosten ?? null,
        tvGeldCash: item.tvGeldCash ?? null,
        cashTotal: item.cashTotal,
        form: item.form,
        transfers: item.transfers,
        rosterCount: item.rosterCount,
        salaryTotal: item.salaryTotal,
        marketValueTotal: item.marketValueTotal,
        disciplineValues: item.disciplineValues,
      },
    ]),
  );
}

export function managementAusFeed(feed: SeasonManagementFeed): Record<string, { budget: number | null; playerMin: number | null; playerOpt: number | null }> {
  return Object.fromEntries(
    (feed?.items ?? []).map((item) => [
      item.teamId,
      { budget: item.startBudget, playerMin: item.playerMin, playerOpt: item.playerOpt },
    ]),
  );
}

/**
 * Gespeicherter Saisonstand (`seasonState.standings`, Rang je Liga) als Grundlage, darüber die Zeilen
 * des (schon nach Saison geprüften) Feeds.
 */
export function mergeSaisonstandStandings(input: {
  gameState: GameState;
  feedStandingsByTeamId: Record<string, Omit<SeasonStandingsFeedItem, "teamId">>;
  managementByTeamId: Record<string, { budget: number | null; playerMin: number | null; playerOpt: number | null }>;
}): StandingsByTeamId {
  const { gameState, feedStandingsByTeamId, managementByTeamId } = input;
  const fallbackSorted = [...gameState.teams]
    .map((team) => {
      const gespeichert = gameState.seasonState.standings[team.teamId];
      return {
        teamId: team.teamId,
        points: gespeichert?.points ?? 0,
        // Der gebuchte Rang (Tiebreaker Punkteverhältnis, `standings-preview-engine.ts`) entscheidet bei
        // Punktgleichheit — sonst ordnete die leichte Zeile Gleichstände nach Kasse, anders als die Buchung.
        gebuchterRang: typeof gespeichert?.rank === "number" && Number.isFinite(gespeichert.rank) ? gespeichert.rank : null,
        cash: team.cash,
        kennzahlen: tabellenKennzahlenVon(gameState, team.teamId),
      };
    })
    .sort((left, right) => {
      // Punkte, Diff, erzielte Punkte: die eine Kette; erst danach der gebuchte Rang und die Kasse.
      const kette = vergleicheTabellenKennzahlen(left.kennzahlen, right.kennzahlen);
      if (kette !== 0) {
        return kette;
      }
      if (left.gebuchterRang != null && right.gebuchterRang != null && left.gebuchterRang !== right.gebuchterRang) {
        return left.gebuchterRang - right.gebuchterRang;
      }
      return right.cash - left.cash;
    });

  // Rückfall-Rang je Liga (21.11., `lib/season/liga-raenge.ts`) — wie der kanonische Saisonstand.
  const fallbackRankByTeamId = rangJeLiga(
    fallbackSorted,
    ligaVonAusSpielstand(gameState),
    (gruppe) => new Map(gruppe.map((row, index) => [row.teamId, index + 1] as const)),
  );
  const mitManagement = (teamId: string) => ({
    budget: managementByTeamId[teamId]?.budget ?? null,
    playerMin: managementByTeamId[teamId]?.playerMin ?? null,
    playerOpt: managementByTeamId[teamId]?.playerOpt ?? null,
  });

  return {
    ...Object.fromEntries(
      fallbackSorted.map((row, index) => [
        row.teamId,
        {
          rank: fallbackRankByTeamId.get(row.teamId) ?? index + 1,
          points: row.points,
          cash: row.cash,
          ...mitManagement(row.teamId),
        },
      ]),
    ),
    ...Object.fromEntries(
      Object.entries(feedStandingsByTeamId).map(([teamId, row]) => [teamId, { ...row, ...mitManagement(teamId) }]),
    ),
  } as StandingsByTeamId;
}

/**
 * Die EINE Zeilenrechnung des Saisonstands. Reihenfolge der Quellen wie bisher (Slice → leichte
 * Zeilen → voller Aufbau), aber der Feed wird vorher auf die gezeigte Saison geprüft.
 */
export function baueSaisonstandZeilen(input: {
  gameState: GameState;
  activeSaveId: string;
  gezeigteSaisonId: string;
  seasonStandingsFeed: SeasonStandingsFeed;
  seasonManagementFeed: SeasonManagementFeed;
  teamOverviewSlice: { enabled: boolean; rows: TeamOverviewSliceRow[]; error: string | null };
  /** `false`: nur die leichten Zeilen (Cockpit). */
  vollstaendig: boolean;
  transferSummaryByTeamId?: TransferSummaryByTeamId;
}): TeamManagementSnapshotRow[] {
  const { gameState, gezeigteSaisonId } = input;
  const laufendeSaisonId = gameState.season.id;
  const feed = standingsFeedFuerSaison(input.seasonStandingsFeed, gezeigteSaisonId, laufendeSaisonId);
  const standingsByTeamId = mergeSaisonstandStandings({
    gameState,
    feedStandingsByTeamId: standingsAusFeed(feed),
    managementByTeamId: managementAusFeed(input.seasonManagementFeed),
  });

  if (!input.vollstaendig) {
    return buildLightweightTeamSeasonStandRows({ gameState, standingsByTeamId });
  }

  const archiv = istSaisonstandArchivAnsicht({ gezeigteSaisonId, laufendeSaisonId, feed });
  const transferSummaryByTeamId = input.transferSummaryByTeamId ?? {};

  if (input.teamOverviewSlice.rows.length > 0 && !input.teamOverviewSlice.error && !archiv) {
    return hydrateTeamOverviewSliceRows(input.teamOverviewSlice.rows, gameState);
  }

  if (input.teamOverviewSlice.enabled) {
    return buildLightweightTeamSeasonStandRows({ gameState, standingsByTeamId, transferSummaryByTeamId });
  }

  return buildTeamSeasonOverviewRows({
    gameState,
    saveId: input.activeSaveId,
    seasonId: gezeigteSaisonId,
    preferStandingDisciplineValues: archiv,
    standingsByTeamId,
    transferSummaryByTeamId,
  });
}
