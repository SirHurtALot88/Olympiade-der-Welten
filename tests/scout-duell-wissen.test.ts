import { describe, expect, it } from "vitest";
import type { GameState } from "@/lib/data/olyDataTypes";
import { lerneAusDuellen, scoutDuellAktivFuer, scoutDuellSicherheit, scoutDuellSicherheiten } from "@/lib/scouting/scout-duell-wissen";
import { SCOUT_DUELL_GEWINN, SCOUT_DUELL_JE_TEAM_MAX, SCOUT_DUELL_MAX } from "@/lib/scouting/scout-auftrag-tabelle";
import { getPlayerScoutCertainty } from "@/lib/scouting/scouting-reveal-state";

const MD = Array.from({ length: 20 }, (_, i) => `season-1-matchday-${i + 1}`);

function leistung(id: string, resultId: string, teamId: string, playerId: string) {
  return { id, matchdayResultId: resultId, teamId, playerId, disciplineId: "d-1" };
}

/** Zwei Teams A und B; an Spieltag 1 spielt A mit a1,a2 (Bank a3), B mit b1,b2. */
function spielstand(opts: { stempel?: boolean; spieltag?: number; perf?: ReturnType<typeof leistung>[] } = {}): GameState {
  const spieltag = opts.spieltag ?? 1;
  const perf = opts.perf ?? [
    leistung("l1", "r1", "A", "a1"), leistung("l2", "r1", "A", "a2"),
    leistung("l3", "r1", "B", "b1"), leistung("l4", "r1", "B", "b2"),
  ];
  return {
    season: { id: "season-1", year: 1, currentMatchday: spieltag, totalMatchdays: 20, matchdayIds: MD },
    teams: [{ teamId: "A" }, { teamId: "B" }],
    rosters: [
      { teamId: "A", playerId: "a1" }, { teamId: "A", playerId: "a2" }, { teamId: "A", playerId: "a3" },
      { teamId: "B", playerId: "b1" }, { teamId: "B", playerId: "b2" }, { teamId: "B", playerId: "b3" },
    ],
    seasonState: {
      seasonId: "season-1",
      ...(opts.stempel === false ? {} : { scoutDuell: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] } }),
      schedule: [{ id: "f1", homeTeamId: "A", awayTeamId: "B", matchdayId: MD[0], status: "resolved" }],
      matchdayResults: [{ id: "r1", seasonId: "season-1", matchdayId: MD[0] }],
      playerDisciplinePerformances: perf,
    },
  } as unknown as GameState;
}

describe("Kennenlernen im Duell (Chris, 21.12.)", () => {
  it("ohne Stempel: nichts gelernt, dieselbe Referenz", () => {
    const gs = spielstand({ stempel: false });
    expect(scoutDuellAktivFuer(gs)).toBe(false);
    expect(lerneAusDuellen(gs, MD[0]!)).toBe(gs);
    expect(scoutDuellSicherheit(gs, "A", "b1")).toBe(0);
  });

  it("beide Seiten lernen die EINGESETZTEN Spieler des Gegners, die Bank nicht, die eigenen nicht", () => {
    const gs = lerneAusDuellen(spielstand(), MD[0]!);
    expect(scoutDuellSicherheit(gs, "A", "b1")).toBe(SCOUT_DUELL_GEWINN);
    expect(scoutDuellSicherheit(gs, "A", "b2")).toBe(SCOUT_DUELL_GEWINN);
    expect(scoutDuellSicherheit(gs, "A", "b3")).toBe(0);
    expect(scoutDuellSicherheit(gs, "A", "a1")).toBe(0);
    expect(scoutDuellSicherheit(gs, "B", "a1")).toBe(SCOUT_DUELL_GEWINN);
    expect(scoutDuellSicherheit(gs, "B", "a3")).toBe(0);
    expect([...scoutDuellSicherheiten(gs, "A").keys()].sort()).toEqual(["b1", "b2"]);
  });

  it("idempotent je Spieltag: ein zweiter Lauf desselben Spieltags addiert nichts", () => {
    const einmal = lerneAusDuellen(spielstand(), MD[0]!);
    const zweimal = lerneAusDuellen(einmal, MD[0]!);
    expect(scoutDuellSicherheit(zweimal, "A", "b1")).toBe(SCOUT_DUELL_GEWINN);
  });

  it("weitere Duelle addieren sich bis zur Obergrenze, und die Wissensstufe des Reveal-Stands wächst mit", () => {
    let gs = lerneAusDuellen(spielstand(), MD[0]!);
    expect(getPlayerScoutCertainty(gs, "A", "b1")).toBe(SCOUT_DUELL_GEWINN);
    // zweiter Spieltag, selbes Paar
    const zwei = spielstand({ spieltag: 3, perf: [leistung("l1", "r1", "A", "a1"), leistung("l3", "r1", "B", "b1"), leistung("l5", "r2", "A", "a1"), leistung("l6", "r2", "B", "b1")] });
    gs = {
      ...zwei,
      seasonState: {
        ...zwei.seasonState,
        scoutDuellByTeamId: gs.seasonState.scoutDuellByTeamId,
        schedule: [...(zwei.seasonState.schedule ?? []), { id: "f2", homeTeamId: "B", awayTeamId: "A", matchdayId: MD[1]!, status: "resolved" }],
        matchdayResults: [...(zwei.seasonState.matchdayResults ?? []), { id: "r2", seasonId: "season-1", matchdayId: MD[1]! } as never],
      },
    } as GameState;
    gs = lerneAusDuellen(gs, MD[1]!);
    expect(scoutDuellSicherheit(gs, "A", "b1")).toBe(Math.min(SCOUT_DUELL_MAX, 2 * SCOUT_DUELL_GEWINN));
    // b2 wurde nur einmal gesehen
    expect(scoutDuellSicherheit(gs, "A", "b2")).toBe(SCOUT_DUELL_GEWINN);
    expect(SCOUT_DUELL_MAX).toBeGreaterThanOrEqual(SCOUT_DUELL_GEWINN);
  });

  it("verblasst wie eine Sichtung (je 16 Spieltage eine Stufe) und fällt dann beim nächsten Lernen aus der Liste", () => {
    const gs = lerneAusDuellen(spielstand(), MD[0]!);
    const spaeter = { ...gs, season: { ...gs.season, currentMatchday: 18 } } as GameState;
    expect(scoutDuellSicherheit(spaeter, "A", "b1")).toBe(0);
    expect(scoutDuellSicherheiten(spaeter, "A").size).toBe(0);
    const frueh = { ...gs, season: { ...gs.season, currentMatchday: 10 } } as GameState;
    expect(scoutDuellSicherheit(frueh, "A", "b1")).toBe(SCOUT_DUELL_GEWINN);
  });

  it("Rückweg: Stempel auf alt, das Wissen zählt nicht mehr", () => {
    const gs = lerneAusDuellen(spielstand(), MD[0]!);
    const alt = { ...gs, seasonState: { ...gs.seasonState, scoutDuell: { seasonId: "season-1", wechsel: [{ ab: null, format: "alt" }] } } } as unknown as GameState;
    expect(scoutDuellAktivFuer(alt)).toBe(false);
    expect(scoutDuellSicherheit(alt, "A", "b1")).toBe(0);
    expect(getPlayerScoutCertainty(alt, "A", "b1")).toBe(0);
  });

  it("der Spielstand wächst nicht über die Obergrenze je Team", () => {
    const viele = Array.from({ length: SCOUT_DUELL_JE_TEAM_MAX + 40 }, (_, i) => `x${i}`);
    const gs0 = spielstand({ perf: [leistung("l1", "r1", "A", "a1"), ...viele.map((id, i) => leistung(`lx${i}`, "r1", "B", id))] });
    const gs = lerneAusDuellen(gs0, MD[0]!);
    expect(Object.keys(gs.seasonState.scoutDuellByTeamId?.A ?? {}).length).toBe(SCOUT_DUELL_JE_TEAM_MAX);
  });
});
