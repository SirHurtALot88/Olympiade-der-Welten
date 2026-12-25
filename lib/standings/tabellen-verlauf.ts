/**
 * DIE EINE QUELLE FÜR „WELCHEN PLATZ HATTE EIN TEAM NACH SPIELTAG N" (25.12., Chris: „Platzänderungen wurden nicht getrackt,
 * obwohl sie in der Zeitung belegt sind").
 *
 * Vorher rechnete jede Anzeige ihren Vorher-Platz selbst, mit anderer Gleichstandsregel: Saisonstand (Gleichstand nach dem HEUTIGEN
 * Platz, die Linie blieb dadurch flach), Spieltagswertung (vor Spieltag 1 alphabetisch), Zeitung (nur Punkte und Name).
 * Saisonstand, Home, Spieltagswertung, Arena-Tabelle, Inbox, Spieltagsübersicht und Zeitung lesen jetzt hier.
 *
 * Regeln:
 * - Der jüngste gebuchte Spieltag ist die gebuchte Tabelle selbst (`standings[team].points/rank`), nie nachgerechnet.
 * - Frühere Spieltage entstehen aus den gebuchten Ergebnissen mit derselben Kette wie beim Buchen: Punkte, Diff, erzielte Punkte,
 *   Tagesleistung, Platz davor, Name (`standings-preview-engine.ts`).
 * - Vor dem ersten Spieltag gilt der Startplatz (`standings[team].startplatz`), je Liga durchgezählt.
 * - Ränge zählen je Liga. Rein lesend: nichts davon wird gespeichert, ein laufender Spielstand braucht keine Umstellung.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { resolveTeamMutatorPpsBonus } from "@/lib/foundation/player-points-total";
import { buildSeasonPointsLedger } from "@/lib/foundation/season-points-ledger";
import { ligaVonAusSpielstand, rangJeLiga } from "@/lib/season/liga-raenge";
import { vergleicheTabellenKennzahlen } from "@/lib/standings/standings-tiebreaker-policy";
import { summiereSaisonSeitenstand, summiereSaisonVerhaeltnis } from "@/lib/standings/standings-verhaeltnis";

export type TabellenStandNachSpieltag = { rang: number; punkte: number };

export type TabellenVerlauf = {
  /** Gewertete Spieltage in Spielplan-Reihenfolge. */
  matchdayIds: string[];
  /** Platz vor dem ersten Spieltag (Startplatz je Liga); leer, wenn der Spielstand keine Startplätze trägt. */
  start: Map<string, number>;
  /** Je gewertetem Spieltag (Index wie `matchdayIds`): Stand je Team. */
  nach: Array<Map<string, TabellenStandNachSpieltag>>;
};

const LEER: TabellenVerlauf = { matchdayIds: [], start: new Map(), nach: [] };

type Eingabe = Pick<GameState, "seasonState"> & Partial<Pick<GameState, "season" | "teams" | "disciplines">>;

const MERKER = new WeakMap<object, { teams: unknown; standings: unknown; disciplineResults: unknown; verlauf: TabellenVerlauf }>();

const runde = (wert: number) => Math.round(wert * 10) / 10;
const zahl = (wert: unknown): number | null => (typeof wert === "number" && Number.isFinite(wert) ? wert : null);

export function baueTabellenVerlauf(gameState: Eingabe | null | undefined): TabellenVerlauf {
  const seasonState = gameState?.seasonState;
  if (!gameState || !seasonState || !gameState.season?.id || !gameState.disciplines) return LEER;
  const gemerkt = MERKER.get(seasonState);
  if (
    gemerkt &&
    gemerkt.teams === gameState.teams &&
    gemerkt.standings === seasonState.standings &&
    gemerkt.disciplineResults === seasonState.disciplineResults
  ) {
    return gemerkt.verlauf;
  }
  const verlauf = rechne(gameState);
  MERKER.set(seasonState, {
    teams: gameState.teams,
    standings: seasonState.standings,
    disciplineResults: seasonState.disciplineResults,
    verlauf,
  });
  return verlauf;
}

function rechne(gameState: Eingabe): TabellenVerlauf {
  const seasonState = gameState.seasonState;
  const seasonId = gameState.season!.id;
  const teams = (gameState.teams ?? []).map((team) => ({ teamId: team.teamId, teamName: team.name }));
  if (teams.length === 0) return LEER;
  const standings = seasonState.standings ?? {};
  const ligaVon = ligaVonAusSpielstand(gameState);

  // Startplatz je Liga neu durchgezählt: alte Stände tragen nach einem Ligawechsel Plätze aus der anderen Liga.
  const hatStartplatz = teams.some((team) => zahl(standings[team.teamId]?.startplatz) != null);
  const start = hatStartplatz
    ? rangJeLiga(teams, ligaVon, (gruppe) => {
        const sortiert = [...gruppe].sort(
          (a, b) =>
            (zahl(standings[a.teamId]?.startplatz) ?? Infinity) - (zahl(standings[b.teamId]?.startplatz) ?? Infinity) ||
            a.teamName.localeCompare(b.teamName, "de"),
        );
        return new Map(sortiert.map((team, index) => [team.teamId, index + 1] as const));
      })
    : new Map<string, number>();

  const ergebnisse = (seasonState.matchdayResults ?? []).filter((r) => r.seasonId === seasonId && r.status === "preview_applied");
  if (ergebnisse.length === 0) return { matchdayIds: [], start, nach: [] };

  const reihenfolge = gameState.season!.matchdayIds ?? [];
  const stelle = (matchdayId: string) => {
    const i = reihenfolge.indexOf(matchdayId);
    return i < 0 ? Number.MAX_SAFE_INTEGER : i;
  };
  let matchdayIds = [...new Set(ergebnisse.map((r) => r.matchdayId))].sort((a, b) => stelle(a) - stelle(b));
  // Die Tabelle gilt bis zum zuletzt GEBUCHTEN Spieltag: ein aufgelöster, aber noch nicht verbuchter Spieltag zählt nicht.
  const gebuchtBis = teams
    .map((team) => standings[team.teamId]?.matchdayBaselineId)
    .filter((id): id is string => typeof id === "string" && matchdayIds.includes(id))
    .sort((a, b) => stelle(b) - stelle(a))[0];
  // Nur dann darf die gebuchte Tabelle den jüngsten Stand vorgeben; sonst (kein Buchungsstempel) zählen allein die Ergebnisse.
  if (gebuchtBis) matchdayIds = matchdayIds.slice(0, matchdayIds.indexOf(gebuchtBis) + 1);
  const letzter = matchdayIds.length - 1;

  const punkteJeTag = new Map<string, Map<string, number>>();
  const addiere = (matchdayId: string, teamId: string, wert: number) => {
    const je = punkteJeTag.get(matchdayId) ?? new Map<string, number>();
    je.set(teamId, (je.get(teamId) ?? 0) + wert);
    punkteJeTag.set(matchdayId, je);
  };
  for (const beitrag of buildSeasonPointsLedger(gameState as GameState, seasonId).tableGroupContributions) {
    if (beitrag.matchdayId != null) addiere(beitrag.matchdayId, beitrag.teamId, beitrag.points);
  }
  for (const ergebnis of ergebnisse) {
    for (const team of teams) {
      const bonus = resolveTeamMutatorPpsBonus({
        performances: seasonState.playerDisciplinePerformances ?? [],
        matchdayResultId: ergebnis.id,
        teamId: team.teamId,
      });
      if (bonus !== 0) addiere(ergebnis.matchdayId, team.teamId, bonus);
    }
  }

  // Punktestände rückwärts von der gebuchten Tabelle aus, damit der letzte (und der vorletzte) Stand exakt der gebuchte ist.
  const punkte = matchdayIds.map(() => new Map<string, number>());
  for (const team of teams) {
    const record = standings[team.teamId];
    let summe = 0;
    const vorwaerts = matchdayIds.map((id) => (summe += punkteJeTag.get(id)?.get(team.teamId) ?? 0));
    const jetzt = (gebuchtBis ? zahl(record?.points) : null) ?? vorwaerts[letzter] ?? 0;
    const davor =
      record?.matchdayBaselineId === matchdayIds[letzter] ? zahl(record?.matchdayBaselinePoints) : null;
    let stand = jetzt;
    for (let i = letzter; i >= 0; i -= 1) {
      punkte[i]!.set(team.teamId, runde(stand));
      stand = i === letzter && davor != null ? davor : stand - (punkteJeTag.get(matchdayIds[i]!)?.get(team.teamId) ?? 0);
    }
  }

  const nach: TabellenVerlauf["nach"] = [];
  let davorRang: Map<string, number> = start;
  for (const [i, matchdayId] of matchdayIds.entries()) {
    const bisher = new Set(matchdayIds.slice(0, i + 1));
    const quelle = {
      seasonState: { ...seasonState, matchdayResults: ergebnisse.filter((r) => bisher.has(r.matchdayId)) },
    };
    const diff = summiereSaisonVerhaeltnis(quelle, seasonId);
    const seiten = summiereSaisonSeitenstand(quelle, seasonId);
    const tagesIds = new Set(ergebnisse.filter((r) => r.matchdayId === matchdayId).map((r) => r.id));
    const tagesLeistung = new Map<string, number>();
    for (const zeile of seasonState.disciplineResults ?? []) {
      if (!tagesIds.has(zeile.matchdayResultId)) continue;
      tagesLeistung.set(zeile.teamId, (tagesLeistung.get(zeile.teamId) ?? 0) + (zahl(zeile.totalScore) ?? 0));
    }
    const kennzahlen = (teamId: string) => ({
      punkte: punkte[i]!.get(teamId) ?? 0,
      diff: diff ? diff.get(teamId) ?? 0 : null,
      erzielt: seiten ? seiten.get(teamId)?.fuer ?? 0 : null,
    });
    const davor = davorRang;
    const raenge = rangJeLiga(teams, ligaVon, (gruppe) => {
      const sortiert = [...gruppe].sort(
        (a, b) =>
          vergleicheTabellenKennzahlen(kennzahlen(a.teamId), kennzahlen(b.teamId)) ||
          (tagesLeistung.get(b.teamId) ?? 0) - (tagesLeistung.get(a.teamId) ?? 0) ||
          (davor.get(a.teamId) ?? Infinity) - (davor.get(b.teamId) ?? Infinity) ||
          a.teamName.localeCompare(b.teamName, "de"),
      );
      return new Map(sortiert.map((team, index) => [team.teamId, index + 1] as const));
    });
    // Der jüngste Stand ist die gebuchte Tabelle: ihr Platz gilt, sobald sie einen trägt (auch geteilte Plätze).
    const rang = (teamId: string) => (i === letzter && gebuchtBis ? zahl(standings[teamId]?.rank) : null) ?? raenge.get(teamId)!;
    nach.push(new Map(teams.map((team) => [team.teamId, { rang: rang(team.teamId), punkte: punkte[i]!.get(team.teamId) ?? 0 }])));
    davorRang = raenge;
  }

  return { matchdayIds, start, nach };
}

/** Platz nach dem gewerteten Spieltag `matchdayId`; `null`, wenn er nicht gewertet ist. */
export function platzNachSpieltag(verlauf: TabellenVerlauf, matchdayId: string, teamId: string): number | null {
  const i = verlauf.matchdayIds.indexOf(matchdayId);
  return i < 0 ? null : verlauf.nach[i]!.get(teamId)?.rang ?? null;
}

/** Platz VOR dem gewerteten Spieltag `matchdayId` (vor dem ersten: Startplatz); `null` ohne Angabe. */
export function platzVorSpieltag(verlauf: TabellenVerlauf, matchdayId: string, teamId: string): number | null {
  const i = verlauf.matchdayIds.indexOf(matchdayId);
  if (i < 0) return null;
  return (i === 0 ? verlauf.start.get(teamId) : verlauf.nach[i - 1]!.get(teamId)?.rang) ?? null;
}
