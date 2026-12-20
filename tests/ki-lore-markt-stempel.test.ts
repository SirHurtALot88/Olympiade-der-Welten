import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { kiLoreMarktFuer, kiLoreMarktSchalter, stempleKiLoreMarkt } from "@/lib/resolve/ki-lore-markt";

const ENV = ["OLY_KI_LORE_MARKT", "NEXT_PUBLIC_OLY_KI_LORE_MARKT"] as const;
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

describe("ki-lore-markt: Stempel und Rueckweg", () => {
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
    expect(kiLoreMarktSchalter()).toBe("neu");
    process.env.OLY_KI_LORE_MARKT = "alt";
    expect(kiLoreMarktSchalter()).toBe("alt");
    process.env.OLY_KI_LORE_MARKT = "irgendwas";
    expect(kiLoreMarktSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleKiLoreMarkt(spielstand());
    expect(gs.seasonState.kiLoreMarkt).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleKiLoreMarkt(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleKiLoreMarkt(spielstand(["md-1"]));
    expect(kiLoreMarktFuer(gs, "md-1")).toBe("alt");
    expect(kiLoreMarktFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleKiLoreMarkt(spielstand());
    process.env.OLY_KI_LORE_MARKT = "alt";
    const mitRueckweg = stempleKiLoreMarkt({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(kiLoreMarktFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(kiLoreMarktFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand wird ebenfalls gestempelt (gilt fuer jeden Spielmodus)", () => {
    const gs = stempleKiLoreMarkt({ ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never);
    expect(kiLoreMarktFuer(gs, "md-1")).toBe("neu");
  });
});
