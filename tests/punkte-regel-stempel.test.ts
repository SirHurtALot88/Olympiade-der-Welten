import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { punkteRegelFuer, punkteRegelNotbremse, punkteRegelSchalter, stemplePunkteRegel } from "@/lib/resolve/punkte-regel";

const ENV = ["OLY_PUNKTE_REGEL", "NEXT_PUBLIC_OLY_PUNKTE_REGEL"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(gewertet: string[] = [], seasonId = "season-1") {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: seasonId, matchdayIds: ["md-1", "md-2", "md-3"] },
    seasonState: {
      seasonId,
      matchdayResults: gewertet.map((matchdayId) => ({ seasonId, matchdayId })),
    },
  } as never;
}

function mitGebucht<T>(gs: T, gewertet: string[]): T {
  const g = gs as unknown as { seasonState: { seasonId: string } };
  return { ...g, seasonState: { ...g.seasonState, matchdayResults: gewertet.map((matchdayId) => ({ seasonId: g.seasonState.seasonId, matchdayId })) } } as unknown as T;
}

function naechsteSaison<T>(gs: T): T {
  const g = gs as unknown as { seasonState: object };
  return {
    ...g,
    season: { id: "season-2", matchdayIds: ["s2-md-1", "s2-md-2"] },
    seasonState: { ...g.seasonState, seasonId: "season-2", matchdayResults: [] },
  } as unknown as T;
}

describe("punkte-regel: Stempel und Rueckweg (07.12.)", () => {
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

  it("Schalter: leer = neu, alt/aus = alt, alt-sofort = alt mit Notbremse", () => {
    expect(punkteRegelSchalter()).toBe("neu");
    expect(punkteRegelNotbremse()).toBe(false);
    process.env.OLY_PUNKTE_REGEL = "alt";
    expect(punkteRegelSchalter()).toBe("alt");
    expect(punkteRegelNotbremse()).toBe(false);
    process.env.OLY_PUNKTE_REGEL = "alt-sofort";
    expect(punkteRegelSchalter()).toBe("alt");
    expect(punkteRegelNotbremse()).toBe(true);
    process.env.OLY_PUNKTE_REGEL = "irgendwas";
    expect(punkteRegelSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn (Saison 1), idempotent", () => {
    const gs = stemplePunkteRegel(spielstand());
    expect(gs.seasonState.punkteRegel).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stemplePunkteRegel(gs)).toBe(gs);
    expect(punkteRegelFuer(gs, "md-1")).toBe("neu");
  });

  it("laufender Spielstand ohne Stempel: die laufende Saison bleibt ganz alt (nie mitten in der Saison umrechnen)", () => {
    const gs = stemplePunkteRegel(spielstand(["md-1"]));
    expect(punkteRegelFuer(gs, "md-1")).toBe("alt");
    expect(punkteRegelFuer(gs, "md-2")).toBe("alt");
    expect(punkteRegelFuer(gs, "md-3")).toBe("alt");
    // Ein spaeteres Laden mitten in der Saison holt die neue Regel NICHT nach.
    expect(punkteRegelFuer(stemplePunkteRegel(mitGebucht(gs, ["md-1", "md-2"])), "md-3")).toBe("alt");
  });

  it("Saisonwechsel: der laufende Spielstand bekommt die neue Regel ab Spieltag 1 der neuen Saison", () => {
    const alt = stemplePunkteRegel(spielstand(["md-1", "md-2", "md-3"]));
    expect(punkteRegelFuer(alt, "md-2")).toBe("alt");
    const naechste = stemplePunkteRegel(naechsteSaison(alt));
    expect(punkteRegelFuer(naechste, "s2-md-1")).toBe("neu");
    expect((naechste as { seasonState: { punkteRegel: unknown } }).seasonState.punkteRegel).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }] });
  });

  it("Rueckweg alt: wirkt erst ab dem naechsten Saisonwechsel, gebuchte und laufende Spieltage bleiben neu", () => {
    const gs = stemplePunkteRegel(spielstand());
    process.env.OLY_PUNKTE_REGEL = "alt";
    const mitRueckweg = stemplePunkteRegel(mitGebucht(gs, ["md-1"]));
    expect(punkteRegelFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(punkteRegelFuer(mitRueckweg, "md-2")).toBe("neu");
    const naechste = stemplePunkteRegel(naechsteSaison(mitRueckweg));
    expect(punkteRegelFuer(naechste, "s2-md-1")).toBe("alt");
  });

  it("Rueckweg alt vor dem ersten gewerteten Spieltag: gilt sofort fuer die ganze Saison", () => {
    const gs = stemplePunkteRegel(spielstand());
    process.env.OLY_PUNKTE_REGEL = "alt";
    expect(punkteRegelFuer(stemplePunkteRegel(gs), "md-1")).toBe("alt");
  });

  it("Notbremse alt-sofort: ab dem naechsten gewerteten Spieltag alt, Gebuchtes bleibt neu", () => {
    const gs = stemplePunkteRegel(spielstand());
    process.env.OLY_PUNKTE_REGEL = "alt-sofort";
    const gebremst = stemplePunkteRegel(mitGebucht(gs, ["md-1"]));
    expect(punkteRegelFuer(gebremst, "md-1")).toBe("neu");
    expect(punkteRegelFuer(gebremst, "md-2")).toBe("alt");
    expect(punkteRegelFuer(gebremst, "md-3")).toBe("alt");
  });

  it("Manager-Spielstand wird nicht gestempelt", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(stemplePunkteRegel(gs)).toBe(gs);
  });
});
