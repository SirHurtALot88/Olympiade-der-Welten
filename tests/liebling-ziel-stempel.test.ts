import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { lieblingZielFuer, lieblingZielSchalter, stempleLieblingZiel } from "@/lib/resolve/liebling-ziel";

const ENV = ["OLY_LIEBLING_ZIEL", "NEXT_PUBLIC_OLY_LIEBLING_ZIEL"] as const;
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

describe("liebling-ziel: Stempel und Rueckweg", () => {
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
    expect(lieblingZielSchalter()).toBe("neu");
    process.env.OLY_LIEBLING_ZIEL = "alt";
    expect(lieblingZielSchalter()).toBe("alt");
    process.env.OLY_LIEBLING_ZIEL = "irgendwas";
    expect(lieblingZielSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleLieblingZiel(spielstand());
    expect(gs.seasonState.lieblingZiel).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleLieblingZiel(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleLieblingZiel(spielstand(["md-1"]));
    expect(lieblingZielFuer(gs, "md-1")).toBe("alt");
    expect(lieblingZielFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleLieblingZiel(spielstand());
    process.env.OLY_LIEBLING_ZIEL = "alt";
    const mitRueckweg = stempleLieblingZiel({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(lieblingZielFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(lieblingZielFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("das Vorstandsziel gibt es in jedem Modus: auch der Manager-Spielstand wird gestempelt", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(lieblingZielFuer(stempleLieblingZiel(gs))).toBe("neu");
  });

  it("eine durchgespielte Saison ohne Stempel bleibt alt: keine Nachbuchung", () => {
    expect(lieblingZielFuer(stempleLieblingZiel(spielstand(["md-1", "md-2", "md-3"])))).toBe("alt");
  });
});
