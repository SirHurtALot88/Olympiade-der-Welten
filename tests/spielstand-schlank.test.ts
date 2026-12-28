import { describe, expect, it } from "vitest";

import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { buildPlayerAverageMatchdayFatigueBySeason } from "@/lib/foundation/player-season-fatigue-stats";
import { macheSpielstandSchlank } from "@/lib/persistence/spielstand-schlank";
import {
  buildLeagueMarketValuePlayerSignature,
  istGleicheMarktwertSignatur,
} from "@/lib/player-formulas/league-market-value-snapshot";

const wurf = (seasonId: string, matchdayId: string, fatigueBefore: number, result: "healthy" | "injured") => ({
  eventId: `${seasonId}-${matchdayId}-p1`,
  seasonId,
  matchdayId,
  teamId: "T",
  playerId: "p1",
  fatigueBefore,
  riskPercent: 0,
  roll: 0,
  result,
  timestamp: "2026-01-01T00:00:00.000Z",
});

function stand(saison: string, extra: Record<string, unknown> = {}) {
  return {
    season: { id: saison },
    seasonState: {
      injuryEvents: [wurf("season-1", "matchday-1", 10, "healthy"), wurf("season-1", "matchday-2", 30, "injured")],
      seasonSnapshots: [
        {
          seasonId: "season-1",
          einsatzSpieltage: { p1: ["matchday-1", "matchday-2"] },
          playerDisciplinePerformances: [],
          matchdayResults: [],
        },
      ],
      ...extra,
    },
  } as unknown as GameState;
}

describe("Spielstand schlank", () => {
  it("schreibt die Belastung vergangener Saisonen fest und zeigt dasselbe wie vorher", () => {
    const vorher = stand("season-2", { spielstandSchlankAb: 1 });
    const nachher = macheSpielstandSchlank(vorher);

    expect(nachher.seasonState.injuryEvents?.map((e) => e.result)).toEqual(["injured"]);
    expect(buildPlayerAverageMatchdayFatigueBySeason(nachher, "p1")).toEqual(
      buildPlayerAverageMatchdayFatigueBySeason(vorher, "p1"),
    );
    expect(macheSpielstandSchlank(nachher)).toBe(nachher);
  });

  it("lässt die laufende Saison und schon Vergangenes eines bestehenden Stands liegen", () => {
    const laufend = macheSpielstandSchlank(stand("season-1"));
    expect(laufend.seasonState.spielstandSchlankAb).toBe(1);
    expect(laufend.seasonState.injuryEvents).toHaveLength(2);

    const bestehend = stand("season-2", { spielstandSchlankAb: 2 });
    expect(macheSpielstandSchlank(bestehend)).toBe(bestehend);
  });

  it("lässt ohne Schnappschuss alle Würfe liegen", () => {
    const ohne = stand("season-2", { spielstandSchlankAb: 1, seasonSnapshots: [] });
    expect(macheSpielstandSchlank(ohne)).toBe(ohne);
  });

  it("räumt Zwischenstände der Vorsaison weg, die der laufenden bleiben", () => {
    const ausgang = {
      ...stand("season-2", { matchdayResolveSnapshots: [{ seasonId: "season-1" }, { seasonId: "season-2" }] }),
      ausruestung: { schnappschuss: { "season-1|matchday-9": {}, "season-2|matchday-1": {} } },
    } as unknown as GameState;
    const nachher = macheSpielstandSchlank(ausgang);
    expect(nachher.seasonState.matchdayResolveSnapshots).toHaveLength(1);
    expect(Object.keys(nachher.ausruestung!.schnappschuss!)).toEqual(["season-2|matchday-1"]);
  });

  it("erkennt die kurze und die lange Marktwert-Signatur", () => {
    const players = [{ id: "a", disciplineRatings: { tdm: 50 } }] as unknown as Player[];
    const kurz = buildLeagueMarketValuePlayerSignature(players);
    expect(kurz).toMatch(/^1:h:[0-9a-f]+$/);
    expect(istGleicheMarktwertSignatur(kurz, players)).toBe(true);
    expect(istGleicheMarktwertSignatur("1:a|tdm:50.00|fix:none", players)).toBe(true);
    expect(istGleicheMarktwertSignatur("1:a|tdm:51.00|fix:none", players)).toBe(false);
  });
});
