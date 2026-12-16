import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { persoenlichkeitsRegelFuer, persoenlichkeitsRegelSchalter, stemplePersoenlichkeitsRegel } from "@/lib/resolve/persoenlichkeits-regel";

const ENV = ["OLY_PERSOENLICHKEIT", "NEXT_PUBLIC_OLY_PERSOENLICHKEIT"] as const;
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

describe("persoenlichkeits-regel: Stempel und Rueckweg", () => {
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
    expect(persoenlichkeitsRegelSchalter()).toBe("neu");
    process.env.OLY_PERSOENLICHKEIT = "alt";
    expect(persoenlichkeitsRegelSchalter()).toBe("alt");
    process.env.OLY_PERSOENLICHKEIT = "irgendwas";
    expect(persoenlichkeitsRegelSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stemplePersoenlichkeitsRegel(spielstand());
    expect(gs.seasonState.persoenlichkeitsRegel).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stemplePersoenlichkeitsRegel(gs)).toBe(gs);
  });

  it("laufender Spielstand: die ganze laufende Saison bleibt alt, erst der Saisonwechsel bringt die Regel", () => {
    const gs = stemplePersoenlichkeitsRegel(spielstand(["md-1"]));
    expect(persoenlichkeitsRegelFuer(gs, "md-1")).toBe("alt");
    expect(persoenlichkeitsRegelFuer(gs, "md-2")).toBe("alt");
    expect(persoenlichkeitsRegelFuer(gs, "md-3")).toBe("alt");
    const naechste = stemplePersoenlichkeitsRegel({
      scenarioMeta: { gameMode: "battle" },
      season: { id: "season-2", matchdayIds: ["s2-md-1"] },
      seasonState: { ...gs.seasonState, seasonId: "season-2", matchdayResults: [] },
    } as never);
    expect(persoenlichkeitsRegelFuer(naechste, "s2-md-1")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stemplePersoenlichkeitsRegel(spielstand());
    process.env.OLY_PERSOENLICHKEIT = "alt";
    const mitRueckweg = stemplePersoenlichkeitsRegel({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(persoenlichkeitsRegelFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(persoenlichkeitsRegelFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand: Regel gilt nie (Stempel gilt-nicht = alt)", () => {
    const gs = stemplePersoenlichkeitsRegel({ ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never) as never;
    expect(persoenlichkeitsRegelFuer(gs, "md-1")).toBe("alt");
  });
});
