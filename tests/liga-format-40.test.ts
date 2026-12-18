import { afterEach, describe, expect, it, vi } from "vitest";
import { loadSourceTeams } from "@/lib/data/dataAdapter";
import { buildNewGameStateFromBaseline } from "@/lib/game/new-game-setup-service";
import { LIGA_40_NEUE_TEAM_IDS, LIGA_40_TABELLE, liga40Zuordnung, ligaFormatSchalter } from "@/lib/season/liga-format";
import { ligaGroesseFuer, rangraumFuer, teamAnzahlFuer } from "@/lib/season/league-split";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("Liga-Format 40 (18.12.): 40 Teams, zwei Ligen zu je 20, nur fuer NEUE Spiele", () => {
  it("ohne Schalter bleibt alles beim bisherigen Spiel mit 32 Teams", () => {
    vi.stubEnv("OLY_LIGA_FORMAT", "");
    expect(ligaFormatSchalter()).toBe("alt");
    const teams = loadSourceTeams();
    expect(teams).toHaveLength(32);
    expect(teams.some((team) => LIGA_40_NEUE_TEAM_IDS.includes(team.teamId))).toBe(false);
  });

  it("Rueckweg: OLY_LIGA_FORMAT=alt laedt wieder die 32 Teams", () => {
    vi.stubEnv("OLY_LIGA_FORMAT", "alt");
    expect(loadSourceTeams()).toHaveLength(32);
  });

  it("mit OLY_LIGA_FORMAT=40 starten 40 Teams, Budget aus der Startkasse, Liga laut Tabelle", () => {
    vi.stubEnv("OLY_LIGA_FORMAT", "40");
    const teams = loadSourceTeams();
    expect(teams).toHaveLength(40);
    expect(LIGA_40_NEUE_TEAM_IDS.every((id) => teams.some((team) => team.teamId === id))).toBe(true);

    const { gameState } = buildNewGameStateFromBaseline({ presetId: "solo_1", gameMode: "battle", saveId: "liga-format-40-test" } as never);
    expect(teamAnzahlFuer(gameState)).toBe(40);
    expect(ligaGroesseFuer(gameState)).toBe(20);
    expect(rangraumFuer(gameState)).toBe(20);

    const zuordnung = gameState.seasonState.leagueByTeamId ?? {};
    expect(zuordnung).toEqual(liga40Zuordnung(teams.map((team) => team.teamId)));
    expect(Object.values(zuordnung).filter((tier) => tier === "liga1")).toHaveLength(20);
    expect(Object.values(zuordnung).filter((tier) => tier === "liga2")).toHaveLength(20);
    // Ligatausche (Chris 18.12.): S-C, B-B, R-C hoch; T-T, V-D, W-L runter.
    for (const id of ["S-C", "B-B", "R-C", "L-D", "W-D", "C-D", "C-K"]) expect(zuordnung[id]).toBe("liga1");
    for (const id of ["T-T", "V-D", "W-L", "H-T", "P-I", "L-B", "S-E"]) expect(zuordnung[id]).toBe("liga2");

    // Startkasse = Tabelle (Budget plus Staffel-Aufschlag plus Kader-Zuschlag).
    for (const zeile of LIGA_40_TABELLE) {
      const team = gameState.teams.find((t) => t.teamId === zeile.teamId)!;
      expect(team.budget).toBe(zeile.budget);
      expect(team.cash).toBe(zeile.startkasse);
    }
    expect(gameState.scenarioMeta?.teamCount).toBe(40);
  });

  it("der Spielplan hat je Spieltag zehn Paarungen je Liga und keine Groessen-Warnung", () => {
    vi.stubEnv("OLY_LIGA_FORMAT", "40");
    const { gameState, preview } = buildNewGameStateFromBaseline({ presetId: "solo_1", gameMode: "battle", saveId: "liga-format-40-plan" } as never);
    expect(preview.warnings.filter((w: string) => w.startsWith("fixture_schedule"))).toEqual([]);
    const ersterTag = gameState.season.matchdayIds[0]!;
    const paarungen = (gameState.seasonState.schedule ?? []).filter((f) => f.matchdayId === ersterTag);
    expect(paarungen).toHaveLength(20);
    expect(paarungen.filter((f) => f.leagueTier === "liga1")).toHaveLength(10);
    const teamsAmTag = new Set(paarungen.flatMap((f) => [f.homeTeamId, f.awayTeamId]));
    expect(teamsAmTag.size).toBe(40);
  });
});
