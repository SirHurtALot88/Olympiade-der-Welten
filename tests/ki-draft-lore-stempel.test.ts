import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { kiDraftLoreFuer, kiDraftLoreSchalter, stempleKiDraftLore } from "@/lib/resolve/ki-draft-lore";

const ENV = ["OLY_KI_DRAFT_LORE", "NEXT_PUBLIC_OLY_KI_DRAFT_LORE"] as const;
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

describe("ki-draft-lore: Stempel und Rueckweg", () => {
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
    expect(kiDraftLoreSchalter()).toBe("neu");
    process.env.OLY_KI_DRAFT_LORE = "alt";
    expect(kiDraftLoreSchalter()).toBe("alt");
    process.env.OLY_KI_DRAFT_LORE = "irgendwas";
    expect(kiDraftLoreSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleKiDraftLore(spielstand());
    expect(gs.seasonState.kiDraftLore).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleKiDraftLore(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleKiDraftLore(spielstand(["md-1"]));
    expect(kiDraftLoreFuer(gs, "md-1")).toBe("alt");
    expect(kiDraftLoreFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleKiDraftLore(spielstand());
    process.env.OLY_KI_DRAFT_LORE = "alt";
    const mitRueckweg = stempleKiDraftLore({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(kiDraftLoreFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(kiDraftLoreFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand wird ebenfalls gestempelt (gilt fuer jeden Spielmodus)", () => {
    const gs = stempleKiDraftLore({ ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never);
    expect(kiDraftLoreFuer(gs, "md-1")).toBe("neu");
  });
});
