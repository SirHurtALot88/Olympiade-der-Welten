/**
 * SAISON-RÜCKBLICKE KOMPAKT (19.12.): vergangene Saisons geben die Einzelzeilen ab, jede Anzeige liest dasselbe wie vorher.
 *
 * Der Vertrag ist nicht „etwas ist weg", sondern „nichts, was gelesen wird, ändert sich": Ewige Tabelle, Ermüdungs-Anzeige,
 * Formbonus und Spielerzeilen müssen vorher und nachher Zeichen für Zeichen dasselbe liefern.
 */
import { describe, expect, it } from "vitest";

import type { GameState, SeasonSnapshotRecord } from "@/lib/data/olyDataTypes";
import { buildEternalPlayerTable } from "@/lib/foundation/eternal-player-table";
import { berechnePpAreaFormBonusJeSpieltag } from "@/lib/foundation/pp-area-form-bonus";
import { computePlayerSeasonAverageMatchdayFatigue } from "@/lib/foundation/player-season-fatigue-stats";
import { getSnapshotPlayerPerformances } from "@/lib/foundation/snapshot-player-performance";
import { slimGameStateForWrite } from "@/lib/persistence/save-payload-slimming";
import { rueckblickKompaktAktiv, verdichteSchnappschuss } from "@/lib/season/rueckblick-kompakt";

const PUNKTE = [4.14, 2.26, 3.349, 0.04, 5.55, 1.05, 2.95];

function auftritt(index: number, spieler: string, team: string, spieltag: number) {
  return {
    id: `pdp-${index}-lang-lang-lang`,
    matchdayResultId: `mr-${spieltag}`,
    teamId: team,
    playerId: spieler,
    activePlayerId: `roster-${spieler}`,
    disciplineId: "d1",
    disciplineSide: "d1",
    slotIndex: 0,
    baseValue: 50,
    finalPlayerScore: 60,
    scoreContribution: PUNKTE[index % PUNKTE.length]!,
    rankInTeam: 1,
    rankInDiscipline: 2,
    isTop10: false,
    isMvpCandidate: false,
    storyWeight: 0.37520661,
    createdAt: "2026-12-07T18:52:55.927Z",
  };
}

function schnappschuss(seasonId = "season-1", mitBereichswerten = true): SeasonSnapshotRecord {
  const zeilen = [
    auftritt(0, "p-1", "A", 1),
    auftritt(1, "p-1", "A", 1),
    auftritt(2, "p-1", "A", 2),
    auftritt(3, "p-1", "B", 3),
    auftritt(4, "p-2", "A", 2),
    auftritt(5, "p-2", "A", 3),
    auftritt(6, "p-3", "B", 3),
  ];
  return {
    snapshotId: `season-snapshot__${seasonId}`,
    seasonId,
    seasonName: seasonId,
    archivedAt: "2026-12-08T00:00:00.000Z",
    status: "completed",
    finalStandings: [{ teamId: "A", teamCode: "A-A", teamName: "Team A", rank: 1, points: 10 }],
    matchdayResults: [1, 2, 3].map((m) => ({ id: `mr-${m}`, saveId: "s", seasonId, matchdayId: `md-${m}`, status: "preview_applied" })),
    disciplineResults: [1, 2, 3].flatMap((m) =>
      ["A", "B"].map((team) => ({
        id: `dr-${m}-${team}-lang`,
        matchdayResultId: `mr-${m}`,
        teamId: team,
        disciplineId: "d1",
        disciplineSide: "d1",
        rank: 1,
        baseScore: 1,
        totalScore: 1,
        formModifier: m === 2 && team === "A" ? 1.5 : 0,
        readinessStatus: "ready",
        warnings: ["x"],
        createdAt: "2026-12-07T18:52:55.927Z",
        arenaMatchSeed: "seed-seed-seed",
      })),
    ),
    playerDisciplinePerformances: zeilen,
    disciplineHighlights: [{ id: "h1", matchdayResultId: "mr-1", highlightType: "best_player_discipline" }],
    playerPerformances: ["p-1", "p-2", "p-3"].map((playerId) => ({
      playerId,
      playerName: playerId,
      seasonId,
      appearances: 2,
      totalContribution: 3,
      totalPoints: 3,
      ...(mitBereichswerten ? { powPoints: 1, spePoints: 1, menPoints: 1, socPoints: 0 } : {}),
    })),
  } as unknown as SeasonSnapshotRecord;
}

function spielstand(snapshots: SeasonSnapshotRecord[], aktuell = "season-9"): GameState {
  return {
    gamePhase: "season_active",
    season: { id: aktuell, name: aktuell, year: 9, currentMatchday: 1, matchdayIds: ["md-1"] },
    teams: [
      { teamId: "A", shortCode: "A-A", name: "Team A", cash: 10 },
      { teamId: "B", shortCode: "B-B", name: "Team B", cash: 10 },
    ],
    players: ["p-1", "p-2", "p-3"].map((id) => ({ id, name: id })),
    rosters: [],
    disciplines: [{ id: "d1", name: "D", category: "power" }],
    matchdayState: { matchdayId: "md-1", status: "open" },
    seasonState: {
      seasonId: aktuell,
      schedule: [],
      standings: {},
      seasonSnapshots: snapshots,
      matchdayResults: [],
      disciplineResults: [],
      playerDisciplinePerformances: [],
      injuryEvents: [],
      lineupDrafts: [],
    },
    transferHistory: [],
  } as never;
}

describe("verdichteSchnappschuss", () => {
  it("ersetzt Auftrittszeilen durch Summen und Einsatz-Spieltage und lässt Spielerzeilen und Tabelle unberührt", () => {
    const voll = schnappschuss();
    const kompakt = verdichteSchnappschuss(voll);
    expect(kompakt.verdichtet).toEqual({ version: 1, auftritte: 7 });
    expect(kompakt.playerDisciplinePerformances).toEqual([]);
    expect(kompakt.disciplineHighlights).toEqual([]);
    expect(kompakt.auftrittsSummen).toHaveLength(4);
    expect(kompakt.einsatzSpieltage).toEqual({ "p-1": ["md-1", "md-2", "md-3"], "p-2": ["md-2", "md-3"], "p-3": ["md-3"] });
    expect(kompakt.playerPerformances).toBe(voll.playerPerformances);
    expect(kompakt.finalStandings).toBe(voll.finalStandings);
    expect(kompakt.disciplineResults?.[0]).toEqual({ matchdayResultId: "mr-1", teamId: "A", disciplineId: "d1", formModifier: 0 });
    expect(JSON.stringify(kompakt).length).toBeLessThan(JSON.stringify(voll).length);
  });

  it("ist idempotent und gibt bei nichts zu tun dasselbe Objekt zurück", () => {
    const kompakt = verdichteSchnappschuss(schnappschuss());
    expect(verdichteSchnappschuss(kompakt)).toBe(kompakt);
  });

  it("lässt Rückblicke ohne Bereichswerte voll (die Rekonstruktion braucht dort die Einzelzeilen)", () => {
    const arm = schnappschuss("season-1", false);
    expect(verdichteSchnappschuss(arm)).toBe(arm);
  });

  it("lässt Probeläufe und Rückblicke ohne Auftrittszeilen unberührt", () => {
    const probe = { ...schnappschuss(), status: "dry_run" as const };
    expect(verdichteSchnappschuss(probe)).toBe(probe);
    const leer = { ...schnappschuss(), playerDisciplinePerformances: [] };
    expect(verdichteSchnappschuss(leer)).toBe(leer);
  });

  it("lässt einen Rückblick voll, in dem ein Spieler mit Auftritt keine Spielerzeile hat", () => {
    const voll = schnappschuss();
    const luecke = { ...voll, playerPerformances: voll.playerPerformances.filter((z) => z.playerId !== "p-3") };
    expect(verdichteSchnappschuss(luecke)).toBe(luecke);
  });
});

describe("slimGameStateForWrite verdichtet nur vergangene Saisons", () => {
  it("die laufende Saison bleibt voll, die vergangene wird kompakt, ein zweiter Durchlauf ändert nichts", () => {
    const voll = spielstand([schnappschuss("season-1"), schnappschuss("season-9")]);
    const kompakt = slimGameStateForWrite(voll);
    const [alt, laufend] = kompakt.seasonState.seasonSnapshots!;
    expect(alt!.verdichtet).toBeDefined();
    expect(laufend!.verdichtet).toBeUndefined();
    expect(laufend!.playerDisciplinePerformances).toHaveLength(7);
    expect(slimGameStateForWrite(kompakt)).toBe(kompakt);
  });

  it("Rückweg OLY_RUECKBLICK_KOMPAKT=alt", () => {
    expect(rueckblickKompaktAktiv({})).toBe(true);
    expect(rueckblickKompaktAktiv({ OLY_RUECKBLICK_KOMPAKT: "alt" })).toBe(false);
    const vorher = process.env.OLY_RUECKBLICK_KOMPAKT;
    process.env.OLY_RUECKBLICK_KOMPAKT = "alt";
    try {
      const voll = spielstand([schnappschuss("season-1")]);
      expect(slimGameStateForWrite(voll).seasonState.seasonSnapshots![0]!.verdichtet).toBeUndefined();
    } finally {
      if (vorher === undefined) delete process.env.OLY_RUECKBLICK_KOMPAKT;
      else process.env.OLY_RUECKBLICK_KOMPAKT = vorher;
    }
  });
});

describe("Anzeigen lesen vorher und nachher dasselbe", () => {
  const voll = spielstand([schnappschuss("season-1"), schnappschuss("season-2")]);
  const kompakt = slimGameStateForWrite(voll);

  it("Ewige Spielertabelle (Liga und je Team)", () => {
    expect(buildEternalPlayerTable(kompakt, { kind: "league" })).toEqual(buildEternalPlayerTable(voll, { kind: "league" }));
    for (const teamId of ["A", "B"]) {
      expect(buildEternalPlayerTable(kompakt, { kind: "team", teamId })).toEqual(buildEternalPlayerTable(voll, { kind: "team", teamId }));
    }
  });

  it("Ermüdung je Spieler und Saison", () => {
    const wurf = (matchdayId: string, fatigueBefore: number) => ({ playerId: "p-1", seasonId: "season-1", matchdayId, fatigueBefore });
    const injuryEvents = [wurf("md-1", 20), wurf("md-2", 31), wurf("md-3", 44)] as never;
    const eingabe = (zustand: GameState) => {
      const snap = zustand.seasonState.seasonSnapshots![0]!;
      return {
        playerId: "p-1",
        seasonId: "season-1",
        performances: snap.playerDisciplinePerformances ?? [],
        matchdayResults: snap.matchdayResults ?? [],
        injuryEvents,
        einsatzSpieltage: snap.einsatzSpieltage?.["p-1"] ?? null,
      };
    };
    const vorher = computePlayerSeasonAverageMatchdayFatigue(eingabe(voll));
    expect(vorher).not.toBeNull();
    expect(computePlayerSeasonAverageMatchdayFatigue(eingabe(kompakt))).toBe(vorher);
  });

  it("Formbonus je Spieltag einer vergangenen Saison", () => {
    const ergebnis = (zustand: GameState) => [...berechnePpAreaFormBonusJeSpieltag(zustand, "season-1")].map(([tag, teams]) => [tag, [...teams]]);
    expect(ergebnis(kompakt)).toEqual(ergebnis(voll));
    expect(ergebnis(voll).length).toBeGreaterThan(0);
  });

  it("Spielerzeilen des Rückblicks", () => {
    expect(getSnapshotPlayerPerformances(kompakt.seasonState.seasonSnapshots![0]!)).toEqual(
      getSnapshotPlayerPerformances(voll.seasonState.seasonSnapshots![0]!),
    );
  });
});
