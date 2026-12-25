import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { buildStandingsMatchdayRankPair } from "@/lib/foundation/season-standings-matchday-rank-delta";
import { baueTabellenVerlauf, platzNachSpieltag, platzVorSpieltag } from "@/lib/standings/tabellen-verlauf";

/**
 * Gemeldet von Chris (25.12.): Saisonstand ohne Platzänderungen, Spieltagswertung und Zeitung mit anderen Zahlen. Jede Anzeige
 * rechnete den Vorher-Platz selbst, mit eigener Gleichstandsregel. Hier die Regeln der einen gemeinsamen Quelle.
 */
const namen = { A: "Alpha", B: "Beta", C: "Gamma" } as const;
type Id = keyof typeof namen;

/** Je Spieltag: [Punkte, Tagesleistung] je Team. */
const spieltage: Array<Record<Id, [number, number]>> = [
  { A: [2, 10], B: [2, 20], C: [0, 5] },
  { A: [2, 30], B: [0, 1], C: [2, 25] },
];

const zustand = () =>
  ({
    season: { id: "season-1", matchdayIds: ["matchday-1", "matchday-2"] },
    disciplines: [{ id: "hockey", category: "team" }],
    teams: (Object.keys(namen) as Id[]).map((teamId) => ({ teamId, name: namen[teamId] })),
    seasonState: {
      standings: {
        A: { points: 4, rank: 1, startplatz: 3, matchdayBaselinePoints: 2, matchdayBaselineId: "matchday-2" },
        B: { points: 2, rank: 3, startplatz: 2, matchdayBaselinePoints: 2, matchdayBaselineId: "matchday-2" },
        C: { points: 2, rank: 2, startplatz: 1, matchdayBaselinePoints: 0, matchdayBaselineId: "matchday-2" },
      },
      matchdayResults: spieltage.map((_, i) => ({
        id: `r${i + 1}`,
        seasonId: "season-1",
        matchdayId: `matchday-${i + 1}`,
        status: "preview_applied",
      })),
      disciplineResults: spieltage.flatMap((tag, i) =>
        (Object.keys(namen) as Id[]).map((teamId) => ({
          id: `d${i + 1}-${teamId}`,
          matchdayResultId: `r${i + 1}`,
          teamId,
          disciplineId: "hockey",
          disciplineSide: "d1",
          resolutionSource: "arena",
          teamPoints: tag[teamId][0],
          totalScore: tag[teamId][1],
        })),
      ),
      playerDisciplinePerformances: spieltage.flatMap((tag, i) =>
        (Object.keys(namen) as Id[]).map((teamId) => ({
          id: `p${i + 1}-${teamId}`,
          matchdayResultId: `r${i + 1}`,
          teamId,
          playerId: `spieler-${teamId}`,
          disciplineId: "hockey",
          disciplineSide: "d1",
          contribution: tag[teamId][1],
          finalScore: tag[teamId][1],
        })),
      ),
    },
  }) as unknown as GameState;

describe("Tabellen-Verlauf: eine Quelle für den Platz nach jedem Spieltag", () => {
  it("nimmt vor dem ersten Spieltag den Startplatz, nicht die Namensfolge", () => {
    const verlauf = baueTabellenVerlauf(zustand());

    expect(platzVorSpieltag(verlauf, "matchday-1", "C")).toBe(1);
    expect(platzVorSpieltag(verlauf, "matchday-1", "B")).toBe(2);
    expect(platzVorSpieltag(verlauf, "matchday-1", "A")).toBe(3);
  });

  it("löst einen früheren Gleichstand mit den Zahlen von damals, nicht mit dem heutigen Platz", () => {
    const verlauf = baueTabellenVerlauf(zustand());

    // Nach Spieltag 1 gleich viele Punkte: Beta hatte die höhere Tagesleistung, auch wenn Alpha heute vorne steht.
    expect(platzNachSpieltag(verlauf, "matchday-1", "B")).toBe(1);
    expect(platzNachSpieltag(verlauf, "matchday-1", "A")).toBe(2);
    expect(platzNachSpieltag(verlauf, "matchday-1", "C")).toBe(3);
    expect(verlauf.nach[0]!.get("B")!.punkte).toBe(2);
  });

  it("gibt für den jüngsten Spieltag die gebuchte Tabelle aus und reicht sie an die Spieltagswertung weiter", () => {
    const gameState = zustand();
    const verlauf = baueTabellenVerlauf(gameState);

    expect((["A", "B", "C"] as const).map((id) => platzNachSpieltag(verlauf, "matchday-2", id))).toEqual([1, 3, 2]);
    const paare = buildStandingsMatchdayRankPair(
      gameState.teams.map((team) => ({ teamId: team.teamId, teamName: team.name })),
      gameState.seasonState.standings,
      gameState,
    );
    expect(paare.get("A")).toMatchObject({ previousRank: 2, currentRank: 1 });
    expect(paare.get("B")).toMatchObject({ previousRank: 1, currentRank: 3 });
  });
});
