import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { erkenneNamen } from "@/lib/namen/erkennen";

const gs = {
  players: [
    { id: "p1", name: "Shin Chan" },
    { id: "p2", name: "Samurai Shogun" },
    { id: "p3", name: "Shogun" },
    { id: "p4", name: "Smoke" },
  ],
  rosters: [{ playerId: "p2", teamId: "T" }],
  teams: [{ teamId: "T", name: "Lost Kingdom", shortCode: "L-K" }],
} as unknown as GameState;

describe("Namen in Geschichten (02.01.)", () => {
  it("nimmt den längsten ganzen Namen, setzt das Kürzel dahinter und lässt Alltagswörter und die Person selbst in Ruhe", () => {
    const teile = erkenneNamen("Shin Chan trägt Samurai Shoguns Rüstung durch den Smoke.", gs, "p1");
    const namen = teile.filter((s) => typeof s !== "string").map((s) => [(s as { name: string }).name, (s as { kuerzel?: string }).kuerzel ?? null]);
    expect(namen).toEqual([["Shin Chan", null], ["Samurai Shoguns", "L-K"]]);
    expect(teile[teile.length - 1]).toBe(" Rüstung durch den Smoke.");
  });
});
