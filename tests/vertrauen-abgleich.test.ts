import { afterEach, describe, expect, it, vi } from "vitest";

import type { GameState, TeamBoardConfidenceRecord } from "@/lib/data/olyDataTypes";

// Die Rechnung ist hier ein Platzhalter, der sich ohne Änderung am Stand bewegt: ohne Merker (`vertrauen-merker.test.ts`).
const berechnet = vi.hoisted(() => {
  process.env.OLY_VERTRAUEN_MERKEN = "aus";
  return { stand: {} as Record<string, unknown> };
});
vi.mock("@/lib/board/team-season-objectives-service", () => ({
  buildTeamObjectiveOverview: () => ({ boardConfidence: berechnet.stand }),
}));

import { gleicheVorstandsVertrauenAb } from "@/lib/board/vertrauen-abgleich";

function eintrag(value: number, extra: Partial<TeamBoardConfidenceRecord> = {}): TeamBoardConfidenceRecord {
  return { teamId: "A-A", value, pressure: 11 - value, warnings: [], perceivedPressure: 11 - value, pressureMomentum: 0.2, ...extra };
}

function spiel(gespeichert: TeamBoardConfidenceRecord, stempel = true): GameState {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1"] },
    seasonState: {
      seasonId: "season-1",
      matchdayResults: [],
      boardConfidence: { "A-A": gespeichert },
      ...(stempel ? { vertrauenAktuell: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" } } : {}),
    },
  } as unknown as GameState;
}

const wert = (gs: GameState) => gs.seasonState.boardConfidence!["A-A"]!;

describe("ein Vorstandsvertrauen: gespeicherter Wert folgt dem berechneten", () => {
  afterEach(() => {
    berechnet.stand = {};
  });

  it("ohne Stempel bleibt alles, wie es ist", () => {
    berechnet.stand = { "A-A": eintrag(4.4) };
    const gs = spiel(eintrag(7.6, { berechnet: 7.6 }), false);
    expect(gleicheVorstandsVertrauenAb(gs)).toBe(gs);
  });

  it("bewegt sich die Rechnung, wird der gespeicherte Wert ersetzt, der Schwung bleibt gespeichert", () => {
    berechnet.stand = { "A-A": eintrag(6.1, { pressureMomentum: 0.9 }) };
    const neu = wert(gleicheVorstandsVertrauenAb(spiel(eintrag(7.6, { berechnet: 7.6 }))));
    expect(neu).toMatchObject({ value: 6.1, pressure: 11 - 6.1, pressureMomentum: 0.2, berechnet: 6.1 });
  });

  it("direkt gebuchter Abzug (Eintrag ohne Rechenstand) bleibt stehen, bis sich die Rechnung aendert", () => {
    berechnet.stand = { "A-A": eintrag(7) };
    const erstes = gleicheVorstandsVertrauenAb(spiel(eintrag(6)));
    expect(wert(erstes)).toMatchObject({ value: 6, berechnet: 7 });
    expect(gleicheVorstandsVertrauenAb(erstes)).toBe(erstes);
    berechnet.stand = { "A-A": eintrag(7.3) };
    expect(wert(gleicheVorstandsVertrauenAb(erstes))).toMatchObject({ value: 7.3, berechnet: 7.3 });
  });
});
