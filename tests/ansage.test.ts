/**
 * Ansage vor dem Spieltag (P8): nur neue Spiele mit Kalender, höchstens eine je Spieltag und Klub, gezeigt = gebucht, zu nach
 * dem Öffnen der Arena, nie Punkte, jede wird genau einmal gebucht, die KI sagt nur für KI-Klubs und sparsam an.
 */
import { describe, expect, it, vi } from "vitest";

import {
  ANSAGE_EINSATZ,
  ansageEintraege,
  ansageOffen,
  ansageVon,
  ansageVorschlaege,
  bucheAnsagen,
  kiAnsagen,
  schliesseAnsage,
  setzeAnsage,
} from "@/lib/ansage/ansage";
import type { GameState } from "@/lib/data/olyDataTypes";
// Ansagen gibt es nur noch in Spielen ohne den Teil „herausforderung“ (02.01.).
import { MENSCHEN_TEILE, stempleMenschenRegelNeuesSpiel } from "@/lib/resolve/menschen-regel";
import { stempleSaisonKalenderNeuesSpiel } from "@/lib/resolve/saison-kalender";

vi.mock("@/lib/season/mini-dm-pod-schedule", async (original) => ({
  ...(await original<typeof import("@/lib/season/mini-dm-pod-schedule")>()),
  getSpieltagsGegnerFuerTeam: (_gs: GameState, teamId: string) => [
    { disciplineId: "takeshi", displayName: "Takeshi", disciplineSide: "d1", art: "duell", gegnerTeamIds: [teamId === "A-A" ? "B-B" : "A-A"] },
  ],
}));
vi.mock("@/lib/season/season-discipline-schedule", async (original) => ({
  ...(await original<typeof import("@/lib/season/season-discipline-schedule")>()),
  getSeasonDisciplineScheduleEntry: () => ({ discipline1: { disciplineId: "takeshi", displayName: "Takeshi", playerCount: 6 }, discipline2: null }),
}));
// Papierform: B-B hat den besten Kader, A-A den schwächsten, also ist A-A Außenseiter.
vi.mock("@/lib/foundation/team-discipline-rank-engine", async (original) => ({
  ...(await original<typeof import("@/lib/foundation/team-discipline-rank-engine")>()),
  buildTeamDisciplineRankRowsFromGameState: (gs: GameState) =>
    gs.teams.map((t) => ({ teamId: t.teamId, scorePack: { disciplines: { takeshi: t.teamId === "B-B" ? 900 : t.teamId === "A-A" ? 10 : 100 - gs.teams.indexOf(t) } } })),
}));

const SPIELTAGE = Array.from({ length: 10 }, (_, i) => `md-${i + 1}`);
const TEAMS = ["A-A", "B-B", "C-C", "D-D", "E-E", "F-F", "G-G", "H-H"];

function stand(opts: { alt?: boolean } = {}): GameState {
  const roh = {
    scenarioMeta: { gameMode: "battle" },
    gamePhase: "season_active",
    season: { id: "season-1", matchdayIds: SPIELTAGE, currentMatchday: 2 },
    matchdayState: { matchdayId: "md-2", status: "planning" },
    teams: TEAMS.map((teamId) => ({ teamId, name: teamId, humanControlled: teamId === "A-A" })),
    players: [{ id: "p1", name: "Grimbolt", disciplineRatings: { takeshi: 80 } }],
    rosters: [{ teamId: "A-A", playerId: "p1", contractLength: 1 }],
    disciplines: [{ id: "takeshi", name: "Takeshi", category: "power" }],
    seasonState: {
      seasonId: "season-1",
      schedule: [],
      matchdayResults: [],
      arena: { "A-A": { stimmung: 50 }, "B-B": { stimmung: 99 } },
      teamControlSettings: { "A-A": { teamId: "A-A", controlMode: "manual", ownerId: "user_local" } },
    },
  } as unknown as GameState;
  return opts.alt ? roh : stempleSaisonKalenderNeuesSpiel(stempleMenschenRegelNeuesSpiel(roh, MENSCHEN_TEILE.filter((t) => t !== "herausforderung")));
}

function gewertet(gs: GameState, punkteA: number, punkteB: number): GameState {
  return {
    ...gs,
    seasonState: {
      ...gs.seasonState,
      matchdayResults: [{ id: "r1", seasonId: "season-1", matchdayId: "md-2", status: "preview_applied" }],
      disciplineResults: [
        { matchdayResultId: "r1", teamId: "A-A", disciplineId: "takeshi", opponentTeamId: "B-B", teamPoints: punkteA },
        { matchdayResultId: "r1", teamId: "B-B", disciplineId: "takeshi", opponentTeamId: "A-A", teamPoints: punkteB },
      ],
    },
  } as unknown as GameState;
}

function angesagt(gs: GameState): GameState {
  const v = ansageVorschlaege(gs, "A-A", "md-2").find((x) => x.art === "disziplin")!;
  const r = setzeAnsage(gs, { teamId: "A-A", matchdayId: "md-2", wahl: { art: "disziplin", disciplineId: "takeshi", mut: v.mut } });
  if (!r.ok) throw new Error(r.meldung);
  return r.gameState;
}

describe("Ansage vor dem Spieltag", () => {
  it("gibt es in laufenden Spielständen nicht, und nichts ändert sich", () => {
    const alt = stand({ alt: true });
    expect(ansageOffen(alt, "A-A", "md-2")).toBe(false);
    expect(setzeAnsage(alt, { teamId: "A-A", matchdayId: "md-2", wahl: { art: "nichts" } })).toMatchObject({ ok: false, fehler: "nicht_in_diesem_spiel" });
    expect(schliesseAnsage(alt, "A-A")).toBe(alt);
    expect(kiAnsagen(alt, "md-2", "s")).toBe(alt);
    expect(bucheAnsagen(gewertet(alt, 3, 0), "md-2").seasonState.ansagen).toBeUndefined();
  });

  it("schlägt Disziplin und besten Spieler vor und nennt den Außenseiter mutig", () => {
    const v = ansageVorschlaege(stand(), "A-A", "md-2");
    expect(v.map((x) => x.schluessel)).toEqual(["disziplin:takeshi", "spieler:p1"]);
    expect(v[0]).toMatchObject({ titel: "Heute holen wir Takeshi", mut: "mutig" });
    expect(ansageVorschlaege(stand(), "B-B", "md-2")[0]!.mut).toBe("sicher");
  });

  it("bucht nur, was gezeigt wurde, und hält höchstens eine je Spieltag", () => {
    const gs = stand();
    expect(setzeAnsage(gs, { teamId: "A-A", matchdayId: "md-2", wahl: { art: "disziplin", disciplineId: "takeshi", mut: "sicher" } })).toMatchObject({ ok: false, fehler: "lage_geaendert" });
    const eins = angesagt(gs);
    const zwei = setzeAnsage(eins, { teamId: "A-A", matchdayId: "md-2", wahl: { art: "nichts" } });
    expect(zwei.ok && ansageEintraege(zwei.gameState)).toHaveLength(1);
  });

  it("ist zu, sobald die Arena offen war oder ein Ergebnis steht", () => {
    const zu = schliesseAnsage(stand(), "A-A");
    expect(ansageOffen(zu, "A-A", "md-2")).toBe(false);
    expect(ansageVon(zu, "A-A", "md-2")).toMatchObject({ art: "nichts", zu: true });
    expect(ansageOffen(gewertet(stand(), 3, 0), "A-A", "md-2")).toBe(false);
  });

  it("bewegt Fans und Moral genau einmal, nie Punkte", () => {
    const geklappt = bucheAnsagen(gewertet(angesagt(stand()), 3, 0), "md-2");
    expect(geklappt.seasonState.arena!["A-A"]!.stimmung).toBe(50 + ANSAGE_EINSATZ.mutig.fans);
    expect(ansageVon(geklappt, "A-A", "md-2")).toMatchObject({ ergebnis: "geklappt", fans: 6, team: 3 });
    expect(bucheAnsagen(geklappt, "md-2")).toBe(geklappt);
    expect(geklappt.seasonState.disciplineResults).toEqual(gewertet(stand(), 3, 0).seasonState.disciplineResults);

    const schief = bucheAnsagen(gewertet(angesagt(stand()), 0, 3), "md-2");
    expect(schief.seasonState.arena!["A-A"]!.stimmung).toBe(50 + ANSAGE_EINSATZ.mutig.fansSchief);
    expect(ansageVon(schief, "A-A", "md-2")).toMatchObject({ ergebnis: "schief" });

    const remis = bucheAnsagen(gewertet(angesagt(stand()), 1, 1), "md-2");
    expect(remis.seasonState.arena!["A-A"]!.stimmung).toBe(50);
    expect(ansageVon(remis, "A-A", "md-2")).toMatchObject({ ergebnis: "ohne" });
  });

  it("lässt nur KI-Klubs ansagen und nicht jeden", () => {
    let zahl = 0;
    for (const matchdayId of SPIELTAGE) {
      const gs = kiAnsagen(stand(), matchdayId, "s");
      const eintraege = ansageEintraege(gs);
      expect(eintraege.some((e) => e.teamId === "A-A")).toBe(false);
      zahl += eintraege.length;
    }
    // 7 KI-Klubs an 10 Spieltagen: sparsam, aber nicht nie.
    expect(zahl).toBeGreaterThan(0);
    expect(zahl).toBeLessThan(25);
  });
});
