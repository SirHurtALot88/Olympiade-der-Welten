import { afterEach, describe, expect, it, vi } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { pruefeArena, pruefeChromiumPfad } from "../scripts/saisonlauf-arena-pruefung";

const stand = (quelle: string, ausfall = false) =>
  ({
    seasonState: {
      matchdayResults: [{ id: "m1", seasonId: "s1", matchdayId: "matchday-1" }, { id: "m2", seasonId: "s1", matchdayId: "matchday-2" }],
      disciplineResults: [
        { matchdayResultId: "m1", disciplineId: "football", resolutionSource: quelle, ...(ausfall ? { arenaAusfall: { grund: "chromium_start", detail: "kein Browser\nmehr" } } : {}) },
        { matchdayResultId: "m2", disciplineId: "hockey", resolutionSource: "arena" },
      ],
    },
  }) as unknown as GameState;

afterEach(() => vi.restoreAllMocks());

describe("Arena-Ausfall im Messlauf", () => {
  it("bricht beim ersten Spieltag ab und warnt spaeter laut", () => {
    const laut = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => pruefeArena(stand("pps_duell", true), "s1", "matchday-1", true)).toThrow(/football.*chromium_start: kein Browser\)/);
    expect(() => pruefeArena(stand("pps_duell"), "s1", "matchday-1", false)).not.toThrow();
    expect(laut).toHaveBeenCalledTimes(2);
  });
  it("schweigt, wenn die Arena gespielt hat oder nur ein anderer Spieltag betroffen war", () => {
    const laut = vi.spyOn(console, "error").mockImplementation(() => {});
    pruefeArena(stand("arena"), "s1", "matchday-1", true);
    pruefeArena(stand("mini_dm_pod"), "s1", "matchday-1", true);
    pruefeArena(stand("pps_duell"), "s1", "matchday-2", true);
    expect(laut).not.toHaveBeenCalled();
  });
});

describe("Chromium-Pfad vor dem Lauf", () => {
  it("bricht bei gesetztem, fehlendem Pfad ab, sonst nicht", () => {
    expect(() => pruefeChromiumPfad("/fehlt/chrome", () => false)).toThrow(/keinen Browser: \/fehlt\/chrome/);
    expect(() => pruefeChromiumPfad("/da/chrome", () => true)).not.toThrow();
    expect(() => pruefeChromiumPfad(undefined, () => false)).not.toThrow();
  });
});
