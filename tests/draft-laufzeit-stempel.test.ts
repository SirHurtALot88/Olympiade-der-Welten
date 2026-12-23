import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { draftLaufzeitAktivFuer, stempleDraftLaufzeit, stempleDraftLaufzeitNeuesSpiel } from "@/lib/resolve/draft-laufzeit";

const ENV = ["OLY_DRAFT_LAUFZEIT", "NEXT_PUBLIC_OLY_DRAFT_LAUFZEIT"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(gewertet: string[] = []) {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2"] },
    seasonState: { seasonId: "season-1", matchdayResults: gewertet.map((matchdayId) => ({ seasonId: "season-1", matchdayId })) },
  } as never;
}

describe("draft-laufzeit: Stempel und Rueckweg", () => {
  beforeEach(() => {
    for (const n of ENV) {
      gemerkt[n] = process.env[n];
      delete process.env[n];
    }
  });
  afterEach(() => {
    for (const n of ENV) {
      if (gemerkt[n] === undefined) delete process.env[n];
      else process.env[n] = gemerkt[n];
    }
  });

  it("neues Spiel: aktiv und idempotent", () => {
    const gs = stempleDraftLaufzeitNeuesSpiel(spielstand());
    expect(draftLaufzeitAktivFuer(gs)).toBe(true);
    expect(stempleDraftLaufzeit(gs)).toBe(gs);
  });

  it("laufender Spielstand bleibt alt", () => {
    expect(draftLaufzeitAktivFuer(stempleDraftLaufzeit(spielstand(["md-1"])))).toBe(false);
    expect(draftLaufzeitAktivFuer(null)).toBe(false);
  });

  it("Rueckweg beim Anlegen", () => {
    process.env.OLY_DRAFT_LAUFZEIT = "alt";
    expect(draftLaufzeitAktivFuer(stempleDraftLaufzeitNeuesSpiel(spielstand()))).toBe(false);
  });
});
