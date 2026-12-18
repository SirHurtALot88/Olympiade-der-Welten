import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { kiDraftStoryFuer, kiDraftStorySchalter, stempleKiDraftStory } from "@/lib/resolve/ki-draft-story";

const ENV = ["OLY_KI_DRAFT_STORY", "NEXT_PUBLIC_OLY_KI_DRAFT_STORY"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(gewertet: string[] = []) {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2", "md-3"] },
    seasonState: {
      seasonId: "season-1",
      matchdayResults: gewertet.map((matchdayId) => ({ seasonId: "season-1", matchdayId })),
    },
  } as never;
}

describe("ki-draft-story: Stempel und Rueckweg", () => {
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

  it("Schalter: leer = neu, alt/aus = alt", () => {
    expect(kiDraftStorySchalter()).toBe("neu");
    process.env.OLY_KI_DRAFT_STORY = "alt";
    expect(kiDraftStorySchalter()).toBe("alt");
    process.env.OLY_KI_DRAFT_STORY = "irgendwas";
    expect(kiDraftStorySchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleKiDraftStory(spielstand());
    expect(gs.seasonState.kiDraftStory).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleKiDraftStory(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleKiDraftStory(spielstand(["md-1"]));
    expect(kiDraftStoryFuer(gs, "md-1")).toBe("alt");
    expect(kiDraftStoryFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleKiDraftStory(spielstand());
    process.env.OLY_KI_DRAFT_STORY = "alt";
    const mitRueckweg = stempleKiDraftStory({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(kiDraftStoryFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(kiDraftStoryFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand wird ebenfalls gestempelt (gilt fuer jeden Spielmodus)", () => {
    const gs = stempleKiDraftStory({ ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never);
    expect(kiDraftStoryFuer(gs, "md-1")).toBe("neu");
  });
});
