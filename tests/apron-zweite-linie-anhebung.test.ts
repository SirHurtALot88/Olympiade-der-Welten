import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { apronLinienFaktoren, snapshotMitHeutigerLinie2 } from "@/lib/season/apron-service";

const stempel = (format: string) => ({ seasonId: "season-1", wechsel: [{ ab: null, format }] });
const spiel = (gebucht = false) =>
  ({
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1"] },
    seasonState: {
      seasonId: "season-1",
      apronRegel: stempel("neu"),
      ligageld: { ...stempel("laufend"), ursprung: "laufend" },
      apronSettlementLogs: gebucht ? [{ seasonId: "season-1", phase: "season_end" }] : [],
    },
  }) as unknown as GameState;

const alterStand = { medianSalary: 97.2, line1: 111.8, line2: 131.2, usedReferenceSalary: false };

describe("2nd Apron angehoben (Chris 31.12.)", () => {
  it("ein mit 1,35 eingefrorener Stand bekommt die neue 2. Linie, die 1. bleibt", () => {
    const state = spiel();
    expect(apronLinienFaktoren(state)).toEqual({ line1: 1.15, line2: 1.42 });
    expect(snapshotMitHeutigerLinie2(state, alterStand)).toEqual({ ...alterStand, line2: 138 });
  });

  it("eine schon gebuchte Saison bleibt, wie sie abgerechnet wurde", () => {
    expect(snapshotMitHeutigerLinie2(spiel(true), alterStand)).toBe(alterStand);
  });
});
