import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { draftGehaltSpanneAktivFuer, stempleDraftGehaltSpanne, stempleDraftGehaltSpanneNeuesSpiel } from "@/lib/resolve/draft-gehalt-spanne";

const ENV = ["OLY_DRAFT_GEHALT_SPANNE", "NEXT_PUBLIC_OLY_DRAFT_GEHALT_SPANNE"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(gewertet: string[] = []) {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2"] },
    seasonState: { seasonId: "season-1", matchdayResults: gewertet.map((matchdayId) => ({ seasonId: "season-1", matchdayId })) },
  } as never;
}

describe("draft-gehalt-spanne: Stempel und Rueckweg", () => {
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
    const gs = stempleDraftGehaltSpanneNeuesSpiel(spielstand());
    expect(draftGehaltSpanneAktivFuer(gs)).toBe(true);
    expect(stempleDraftGehaltSpanne(gs)).toBe(gs);
  });

  it("laufender Spielstand bleibt alt", () => {
    expect(draftGehaltSpanneAktivFuer(stempleDraftGehaltSpanne(spielstand(["md-1"])))).toBe(false);
    expect(draftGehaltSpanneAktivFuer(null)).toBe(false);
  });

  it("Rueckweg beim Anlegen", () => {
    process.env.OLY_DRAFT_GEHALT_SPANNE = "alt";
    expect(draftGehaltSpanneAktivFuer(stempleDraftGehaltSpanneNeuesSpiel(spielstand()))).toBe(false);
  });
});
