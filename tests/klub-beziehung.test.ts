import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { direkteDuelle } from "@/lib/klub/klub-akte-modell";
import { klubGedaechtnisFortschreiben, klubStartwert, klubStufe, klubTischWirkung, klubWert, mitBremse, erinnerungenAn } from "@/lib/klub/klub-beziehung";

const ENV = "OLY_KLUB_GEDAECHTNIS";
let gemerkt: string | undefined;

function spielstand(angebote: unknown[] = [], mensch: string | null = "T-G"): GameState {
  const ids = ["H-T", "C-K", "N-N", "T-G"];
  return {
    season: { id: "season-1", currentMatchday: 3, matchdayIds: [] },
    scenarioMeta: { gameMode: "battle" },
    players: [{ id: "p1", name: "Spieler Eins" }],
    teams: ids.map((teamId) => ({ teamId, name: teamId, humanControlled: teamId === mensch })),
    teamIdentities: [],
    seasonState: {
      seasonId: "season-1",
      matchdayResults: [],
      klubGedaechtnis: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" },
      teamGeneralManagers: Object.fromEntries(ids.map((teamId, i) => [teamId, { teamId, gmId: `gm-bargain-hunter-0${i + 1}`, assignedSeasonId: "season-1", influencePct: 30, source: "auto_generated" }])),
      angebote,
    },
  } as unknown as GameState;
}

const angebot = (extra: Record<string, unknown>) => ({
  id: "a1",
  seasonId: "season-1",
  playerId: "p1",
  kaeuferTeamId: "T-G",
  verkaeuferTeamId: "H-T",
  betrag: 10,
  status: "ausgefuehrt",
  ...extra,
});

describe("Klub-Beziehung und Gedächtnis", () => {
  beforeEach(() => {
    gemerkt = process.env[ENV];
    delete process.env[ENV];
  });
  afterEach(() => {
    if (gemerkt === undefined) delete process.env[ENV];
    else process.env[ENV] = gemerkt;
  });

  it("ein Geschäft merken sich beide Klubs, genau einmal", () => {
    const eins = klubGedaechtnisFortschreiben(spielstand([angebot({})]));
    expect(klubGedaechtnisFortschreiben(eins)).toBe(eins);
    expect(klubWert(eins, "H-T", "T-G")).toBeGreaterThan(klubStartwert("H-T", "T-G"));
    expect(erinnerungenAn(eins, "H-T", "T-G")).toHaveLength(1);
    // Der Mensch erinnert sich selbst: für sein Team gibt es keine Akte.
    expect(erinnerungenAn(eins, "T-G", "H-T")).toHaveLength(0);
  });

  it("geplatztes Gespräch und freches Gebot machen es teurer, nie wird es billiger", () => {
    const gs = klubGedaechtnisFortschreiben(spielstand([angebot({ status: "abgelehnt", grund: "verhandlung_geplatzt", betrag: 4, gegenBetrag: 10 })]));
    expect(erinnerungenAn(gs, "H-T", "T-G").map((e) => e.tat).sort()).toEqual(["frech", "geplatzt"]);
    const nachher = klubTischWirkung(gs, "H-T", "T-G");
    expect(nachher.stimmung).toBeLessThan(klubTischWirkung(spielstand(), "H-T", "T-G").stimmung);
    expect(nachher.aufschlag).toBeGreaterThanOrEqual(0);
  });

  it("ein Mensch als Verkäufer ändert keine Preise", () => {
    expect(klubTischWirkung(spielstand(), "T-G", "H-T")).toEqual({ stimmung: 0, aufschlag: 0, geduld: 0 });
  });

  it("Saisonwechsel: ein Viertel zurück zum Startwert, Erinnerung verblasst, der Manager nimmt sie mit", () => {
    const eins = klubGedaechtnisFortschreiben(spielstand([angebot({})]));
    const vorher = klubWert(eins, "H-T", "T-G");
    const start = klubStartwert("H-T", "T-G");
    const gmId = eins.seasonState.teamGeneralManagers!["H-T"]!.gmId;
    const zwei = {
      ...eins,
      season: { ...eins.season, id: "season-2" },
      seasonState: {
        ...eins.seasonState,
        seasonId: "season-2",
        angebote: [],
        klubGedaechtnis: { seasonId: "season-2", wechsel: [{ ab: null, format: "neu" as const }], ursprung: "neu" as const },
        // Der Manager wechselt den Klub.
        teamGeneralManagers: { ...eins.seasonState.teamGeneralManagers, "C-K": { teamId: "C-K", gmId, assignedSeasonId: "season-2", influencePct: 30, source: "auto_generated" as const } },
      },
    } as GameState;
    expect(klubWert(zwei, "H-T", "T-G")).toBeCloseTo(vorher + (start - vorher) * 0.25, 1);
    const mitgenommen = erinnerungenAn(zwei, "C-K", "T-G");
    expect(mitgenommen).toHaveLength(1);
    expect(Math.abs(mitgenommen[0]!.gewicht)).toBeLessThan(0.5);
  });

  it("ohne die Regel bleibt alles beim Beziehungsblatt", () => {
    const gs = spielstand([angebot({})]);
    delete (gs.seasonState as { klubGedaechtnis?: unknown }).klubGedaechtnis;
    expect(klubGedaechtnisFortschreiben(gs)).toBe(gs);
    expect(klubWert(gs, "H-T", "T-G")).toBe(klubStartwert("H-T", "T-G"));
  });

  it("Stufen und weiche Bremse", () => {
    expect([klubStufe(-5), klubStufe(-2), klubStufe(0), klubStufe(2), klubStufe(3)]).toEqual(["verfeindet", "angespannt", "neutral", "gut bekannt", "befreundet"]);
    expect(mitBremse(4, 0.6) - 4).toBeLessThan(mitBremse(0, 0.6));
    expect(mitBremse(4, -0.6)).toBeCloseTo(3.4, 5);
  });

  it("Duelle zählen nur, wenn die beiden laut Spielplan gegeneinander gespielt haben", () => {
    const basis = spielstand();
    const mit = (homeTeamId: string, awayTeamId: string) =>
      ({
        ...basis,
        seasonState: {
          ...basis.seasonState,
          schedule: [{ id: "f", homeTeamId, awayTeamId, matchdayId: "matchday-1", status: "resolved" }],
          matchdayResults: [{ id: "r1", seasonId: "season-1", matchdayId: "matchday-1" }],
          disciplineResults: ["T-G", "H-T"].map((teamId, i) => ({ matchdayResultId: "r1", teamId, disciplineSide: "d1", totalScore: 10 - i })),
        },
      }) as unknown as GameState;
    expect(direkteDuelle(mit("T-G", "C-K"), "T-G", "H-T")).toBeNull();
    expect(direkteDuelle(mit("H-T", "T-G"), "T-G", "H-T")).toEqual({ vorn: 1, hinten: 0 });
  });

  it("Tempo: drei gute Geschäfte sind eine Stufe, Kleinkram zählt kaum", () => {
    const nach = (betraege: number[]) => betraege.reduce((wert, b) => mitBremse(wert, 0.8 * Math.min(1, b / 10) ** 2), 0);
    expect(klubStufe(nach([10, 10]))).toBe("neutral");
    expect(klubStufe(nach([10, 10, 10]))).toBe("gut bekannt");
    expect(klubStufe(nach(Array(10).fill(2)))).toBe("neutral");
  });
});
