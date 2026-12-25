import type { GameState, StandingRecord } from "@/lib/data/olyDataTypes";
import { rangJeLiga } from "@/lib/season/liga-raenge";
import { vergleicheTabellenKennzahlen, type TabellenKennzahlen } from "@/lib/standings/standings-tiebreaker-policy";
import { baueTabellenVerlauf, platzNachSpieltag, platzVorSpieltag } from "@/lib/standings/tabellen-verlauf";
import { summiereSaisonSeitenstand, summiereSaisonVerhaeltnis } from "@/lib/standings/standings-verhaeltnis";

/**
 * Rang-Bewegung gegenüber der LETZTEN Wertung — direkt aus `seasonState.standings`.
 *
 * Warum es diese zweite Quelle neben dem Feld-Rennen-Ledger gibt:
 *
 * Der Ledger (`build-field-race-ledger.ts`) rechnet die Bewegung aus den
 * Spieltags-Ergebnissen der ganzen Saison. Auf dem Saisonstand steht er aber
 * nicht zur Verfügung, und zwar aus zwei voneinander unabhängigen Gründen:
 *
 * 1. `useSeasonDerivations` läuft nur, wenn eine Ansicht sie ausdrücklich
 *    anfordert (`shouldLoadSeasonDerivations`) — das ist die Teams-Ansicht, nicht
 *    der Saisonstand. Sonst liefert der Hook `EMPTY_DERIVATIONS`, also ein
 *    Punkte-Ledger ganz ohne `pointEntries`.
 * 2. Selbst wenn man ihn dort neu bauen wollte, ginge es nicht: der Foundation-
 *    Client hält nur den kompakten Payload, und der beschneidet
 *    `seasonState.matchdayResults` auf den AKTIVEN Spieltag
 *    (`compactFoundationInitialGameState`). Aus einem einzigen Spieltag lässt
 *    sich kein "gegenüber dem Spieltag davor" ableiten.
 *
 * Ergebnis war eine Rang-Spalte, die die ganze Saison über gar keine Bewegung
 * zeigte: das Spieltags-Delta war `null`, und die Rückfallebene `rankDiff` wird
 * erst beim Saisonabschluss geschrieben.
 *
 * `standings` überlebt den kompakten Payload dagegen vollständig — und trägt
 * bereits alles Nötige: `matchdayBaselinePoints` ist der Punktestand VOR dem
 * zuletzt gewerteten Spieltag, geschrieben von `standings-apply-service.ts` für
 * jedes Team bei jeder Wertung. Punktestand davor und Punktestand jetzt ergeben
 * zwei Ranglisten, deren Differenz genau die gesuchte Bewegung ist.
 *
 * Rein lesend, keine neue Spiel-Logik, keine Persistenz — dieselbe Zahl, die der
 * Ledger liefern würde, nur aus der Quelle, die auf dieser Seite wirklich da ist.
 */

type RangDeltaSpielstand = Pick<GameState, "seasonState"> & Partial<Pick<GameState, "season" | "teams" | "disciplines">>;

export type StandingsRankDeltaTeam = {
  teamId: string;
  /** Nur für den Gleichstand-Vergleich — identisch zum Ledger (`localeCompare`, "de"). */
  teamName: string;
  /**
   * Liga des Teams (`seasonState.leagueByTeamId`). Gesetzt = Vorher- und Nachher-Rang zählen NUR
   * innerhalb dieser Liga (21.11., `lib/season/liga-raenge.ts`) — derselbe Maßstab wie
   * `standings[team].rank`. Ohne Angabe (kein Liga-Split) eine gemeinsame Tabelle wie bisher.
   */
  league?: string | null;
};

/**
 * Ordnet Teams wie die gebuchte Tabelle (Punkte, Diff, erzielt), bei Gleichstand alphabetisch.
 *
 * Vorher-Rang und Nachher-Rang müssen nach exakt derselben Regel entstehen, sonst erzeugt allein
 * ein anders aufgelöster Gleichstand eine Bewegung, die es nie gab.
 */
function rankTeams(
  teams: StandingsRankDeltaTeam[],
  kennzahlenByTeamId: Map<string, TabellenKennzahlen>,
): Map<string, number> {
  return new Map(
    [...teams]
      .sort((left, right) => {
        const vergleich = vergleicheTabellenKennzahlen(
          kennzahlenByTeamId.get(left.teamId) ?? { punkte: 0 },
          kennzahlenByTeamId.get(right.teamId) ?? { punkte: 0 },
        );
        if (vergleich !== 0) return vergleich;
        return left.teamName.localeCompare(right.teamName, "de");
      })
      .map((team, index) => [team.teamId, index + 1] as const),
  );
}

/**
 * Diff und erzielte Punkte je Team aus den gebuchten Ergebniszeilen, einmal mit und einmal ohne den
 * Spieltag `ohneMatchdayId`. Ohne `gameState` leer: dann zählen nur die Punkte.
 */
function seitenwerte(gameState: Pick<GameState, "seasonState"> | null | undefined, ohneMatchdayId: string | null) {
  const seasonState = gameState?.seasonState;
  if (!seasonState?.seasonId) return { diff: null, seiten: null };
  const quelle = {
    seasonState: {
      ...seasonState,
      matchdayResults: (seasonState.matchdayResults ?? []).filter((r) => r.matchdayId !== ohneMatchdayId),
    },
  };
  return {
    diff: summiereSaisonVerhaeltnis(quelle, seasonState.seasonId),
    seiten: summiereSaisonSeitenstand(quelle, seasonState.seasonId),
  };
}

/** Vorher-/Nachher-Rang der letzten Wertung samt Bewegung — eine Rechnung, zwei Abnehmer. */
export type StandingsMatchdayRankPair = {
  /** Saisonrang VOR der zuletzt gewerteten Runde (aus `matchdayBaselinePoints`). */
  previousRank: number;
  /** Saisonrang nach der Wertung (aus `points`), nach derselben Regel gerechnet. */
  currentRank: number;
  /** previousRank − currentRank: > 0 = Plätze gutgemacht, < 0 = abgerutscht. */
  delta: number;
};

/**
 * Vorher- und Nachher-Rang je Team gegenüber dem Stand vor der letzten Wertung.
 *
 * `null` (für ALLE Teams), solange noch nichts gewertet wurde: ohne Baseline gibt
 * es keinen "Stand davor". Dann lieber gar keine Angabe als ein erfundenes ±0 —
 * "keine Bewegung" und "noch keine Daten" dürfen nicht gleich aussehen.
 *
 * Neben dem Δ (Saisonstand-Spalte) braucht die Spieltags-Wertung auch den
 * AUSGANGSRANG selbst („12 → 9"). Beides entsteht hier aus EINER Rechnung —
 * zwei Stellen, die Vorher-Rangliste je selbst bauen, drifteten bei der ersten
 * abweichenden Gleichstandsregel auseinander.
 */
export function buildStandingsMatchdayRankPair(
  teams: StandingsRankDeltaTeam[],
  standings: Record<string, StandingRecord | undefined> | null | undefined,
  /** Spielstand: daraus kommen die Plätze der einen Quelle (`tabellen-verlauf.ts`). */
  gameState?: RangDeltaSpielstand | null,
): Map<string, StandingsMatchdayRankPair | null> {
  const result = new Map<string, StandingsMatchdayRankPair | null>();
  if (teams.length === 0) {
    return result;
  }

  const standingsById = standings ?? {};
  const hasAnyBaseline = teams.some((team) => standingsById[team.teamId]?.matchdayBaselineId != null);
  if (!hasAnyBaseline) {
    for (const team of teams) result.set(team.teamId, null);
    return result;
  }

  const baselineId = teams.map((team) => standingsById[team.teamId]?.matchdayBaselineId).find((id) => id != null) ?? null;
  const jetzt = seitenwerte(gameState, null);
  const davor = seitenwerte(gameState, baselineId);
  const kennzahlen = (werte: typeof jetzt, teamId: string, punkte: number): TabellenKennzahlen => ({
    punkte,
    diff: werte.diff ? werte.diff.get(teamId) ?? 0 : null,
    erzielt: werte.seiten ? werte.seiten.get(teamId)?.fuer ?? 0 : null,
  });

  const current = new Map<string, TabellenKennzahlen>();
  const previous = new Map<string, TabellenKennzahlen>();
  for (const team of teams) {
    const record = standingsById[team.teamId] ?? null;
    const points = typeof record?.points === "number" && Number.isFinite(record.points) ? record.points : 0;
    current.set(team.teamId, kennzahlen(jetzt, team.teamId, points));
    // Ohne eigene Baseline (Team erst nach der Wertung dazugekommen) zählt der
    // aktuelle Stand auch als Stand davor — das ergibt ±0 statt eines Sprungs,
    // den es nie gab.
    const baseline = standingsById[team.teamId]?.matchdayBaselinePoints;
    previous.set(
      team.teamId,
      kennzahlen(
        davor,
        team.teamId,
        record?.matchdayBaselineId != null && typeof baseline === "number" && Number.isFinite(baseline)
          ? baseline
          : points,
      ),
    );
  }

  // Je Liga gerankt, sobald irgendein Team eine Liga trägt — sonst stand „26. → 12.“ in einer
  // 16er-Liga (Vorher über alle 32, Nachher aus dem ligalokalen Saisonstand).
  const leagueByTeamId = new Map(teams.map((team) => [team.teamId, team.league ?? null] as const));
  const ligaVon = teams.some((team) => team.league != null) ? (teamId: string) => leagueByTeamId.get(teamId) ?? null : null;
  const currentRanks = rangJeLiga(teams, ligaVon, (gruppe) => rankTeams(gruppe, current));
  const previousRanks = rangJeLiga(teams, ligaVon, (gruppe) => rankTeams(gruppe, previous));
  // Mit Spielstand gelten die Plätze der einen Quelle (`tabellen-verlauf.ts`): derselbe Vorher-Platz wie im Saisonstand und in der
  // Zeitung, auch bei Gleichstand und vor Spieltag 1 (Startplatz). Die Rechnung oben bleibt für Aufrufer ohne Ergebniszeilen.
  const verlauf = baselineId != null ? baueTabellenVerlauf(gameState) : null;

  for (const team of teams) {
    const before = (verlauf && platzVorSpieltag(verlauf, baselineId!, team.teamId)) ?? previousRanks.get(team.teamId);
    const now = (verlauf && platzNachSpieltag(verlauf, baselineId!, team.teamId)) ?? currentRanks.get(team.teamId);
    result.set(
      team.teamId,
      before != null && now != null ? { previousRank: before, currentRank: now, delta: before - now } : null,
    );
  }
  return result;
}

/**
 * Δ Rang je Team gegenüber dem Stand vor der letzten Wertung.
 * > 0 = Plätze gutgemacht, < 0 = abgerutscht, 0 = Platz gehalten.
 *
 * Dieselbe Rechnung wie `buildStandingsMatchdayRankPair`, nur auf das Δ verengt —
 * der Saisonstand braucht ausschließlich die Bewegung.
 */
export function buildStandingsMatchdayRankDelta(
  teams: StandingsRankDeltaTeam[],
  standings: Record<string, StandingRecord | undefined> | null | undefined,
  gameState?: RangDeltaSpielstand | null,
): Map<string, number | null> {
  const result = new Map<string, number | null>();
  for (const [teamId, pair] of buildStandingsMatchdayRankPair(teams, standings, gameState)) {
    result.set(teamId, pair == null ? null : pair.delta);
  }
  return result;
}
