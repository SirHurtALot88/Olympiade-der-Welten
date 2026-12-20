import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { loadSourceTeams } from "@/lib/data/dataAdapter";
import { buildNewGameStateFromBaseline } from "@/lib/game/new-game-setup-service";
import { LIGA_40_NEUE_TEAM_IDS, LIGA_40_TABELLE, liga40Zuordnung, ligaFormatSchalter } from "@/lib/season/liga-format";
import { buildInitialLeagueAssignment, ligaGroesseFuer, rangraumFuer, teamAnzahlFuer } from "@/lib/season/league-split";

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
    // Bestand bleibt (Chris/PM 19.12.): W-L, T-T, V-D bleiben Liga 1, R-C, S-C, B-B bleiben Liga 2; nur die acht neuen Teams kommen aus der Tabelle.
    for (const id of ["W-L", "T-T", "V-D", "L-D", "W-D", "C-D", "C-K"]) expect(zuordnung[id]).toBe("liga1");
    for (const id of ["R-C", "S-C", "B-B", "H-T", "P-I", "L-B", "S-E"]) expect(zuordnung[id]).toBe("liga2");

    // Startbudget = Tabelle, mit dem Stempel `ligageld` = neu je Liga skaliert (Gehaltskonzept Schritt 7, `ligageldStart`); Startkasse = Budget plus Staffel-Aufschlag (inkl. Kader-Zuschlag).
    const faktoren = gameState.seasonState.startbudgetStaffel?.ligageldStart;
    for (const zeile of LIGA_40_TABELLE) {
      const team = gameState.teams.find((t) => t.teamId === zeile.teamId)!;
      expect(team.budget).toBe(faktoren ? Math.round(zeile.budget * faktoren[zeile.liga]) : zeile.budget);
      expect(team.cash).toBe(team.budget + (gameState.seasonState.startbudgetStaffel?.aufschlag[zeile.teamId] ?? 0));
      if (!faktoren) expect(team.cash).toBe(zeile.startkasse);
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

  it("Bestand schuetzen (19.12.): die 32 Bestandsteams behalten im 40er-Spiel genau ihre Liga aus dem 32er-Spiel", () => {
    vi.stubEnv("OLY_LIGA_FORMAT", "alt");
    const bisher = buildInitialLeagueAssignment(loadSourceTeams());
    expect(Object.keys(bisher)).toHaveLength(32);

    vi.stubEnv("OLY_LIGA_FORMAT", "40");
    const teams40 = loadSourceTeams();
    const neu = buildInitialLeagueAssignment(teams40);
    expect(Object.keys(neu)).toHaveLength(40);
    for (const [teamId, liga] of Object.entries(bisher)) expect(neu[teamId], teamId).toBe(liga);
    expect(liga40Zuordnung(teams40.map((t) => t.teamId))).toEqual(neu);

    // Chris' Liste "Liga vorher" (19.12.), unabhaengig von der Rechnung.
    const liga1 = ["M-M", "Z-H", "C-S", "G-G", "L-R", "P-S", "R-L", "W-L", "H-R", "S-S", "B-P", "N-N", "N-W", "T-T", "W-W", "V-D"];
    const liga2 = ["M-S", "D-P", "V-V", "T-G", "L-K", "R-C", "C-C", "T-C", "S-C", "P-C", "D-L", "U-A", "B-B", "V-W", "A-A", "R-R"];
    for (const id of liga1) expect(neu[id], id).toBe("liga1");
    for (const id of liga2) expect(neu[id], id).toBe("liga2");

    // Die Tabelle gilt nur fuer die acht neuen Teams: vier je Liga, damit es 20 : 20 wird.
    expect(LIGA_40_NEUE_TEAM_IDS.filter((id) => neu[id] === "liga1")).toHaveLength(4);
    expect(LIGA_40_NEUE_TEAM_IDS.filter((id) => neu[id] === "liga2")).toHaveLength(4);
  });
});

describe("Server-Standard (20.12.): der Live-Server legt neue Spiele mit 40 Teams an", () => {
  it("docker-compose.yml setzt OLY_LIGA_FORMAT mit Standard 40 (ohne .env-Eintrag)", () => {
    const compose = readFileSync("deploy/hetzner/docker-compose.yml", "utf8");
    expect(compose).toMatch(/OLY_LIGA_FORMAT:\s*\$\{OLY_LIGA_FORMAT:-40\}/);
  });
});
