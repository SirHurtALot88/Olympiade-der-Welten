import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { entwicklungsplaetzeFuer, entwicklungsplaetzeSchalter, stempleEntwicklungsplaetze } from "@/lib/resolve/entwicklungsplaetze";

const ENV = ["OLY_ENTWICKLUNGSPLAETZE", "NEXT_PUBLIC_OLY_ENTWICKLUNGSPLAETZE"] as const;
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

describe("entwicklungsplaetze: Stempel und Rueckweg", () => {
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
    expect(entwicklungsplaetzeSchalter()).toBe("neu");
    process.env.OLY_ENTWICKLUNGSPLAETZE = "alt";
    expect(entwicklungsplaetzeSchalter()).toBe("alt");
    process.env.OLY_ENTWICKLUNGSPLAETZE = "irgendwas";
    expect(entwicklungsplaetzeSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleEntwicklungsplaetze(spielstand());
    expect(gs.seasonState.entwicklungsplaetze).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleEntwicklungsplaetze(gs)).toBe(gs);
  });

  it("laufender Spielstand: die ganze laufende Saison bleibt alt (erst ab Saisonwechsel neu)", () => {
    const gs = stempleEntwicklungsplaetze(spielstand(["md-1"]));
    expect(entwicklungsplaetzeFuer(gs, "md-1")).toBe("alt");
    expect(entwicklungsplaetzeFuer(gs, "md-2")).toBe("alt");
    const neueSaison = stempleEntwicklungsplaetze({
      ...gs,
      season: { id: "season-2", matchdayIds: ["s2-md-1"] },
      seasonState: { ...gs.seasonState, seasonId: "season-2", matchdayResults: [] },
    } as never);
    expect(entwicklungsplaetzeFuer(neueSaison, "s2-md-1")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleEntwicklungsplaetze(spielstand());
    process.env.OLY_ENTWICKLUNGSPLAETZE = "alt";
    const mitRueckweg = stempleEntwicklungsplaetze({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(entwicklungsplaetzeFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(entwicklungsplaetzeFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand: Stempel alt, keine Entwicklungsplaetze", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    const gestempelt = stempleEntwicklungsplaetze(gs);
    expect(entwicklungsplaetzeFuer(gestempelt, "md-1")).toBe("alt");
  });
});
