import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { kiVormerkenFuer, kiVormerkenSchalter, stempleKiVormerken } from "@/lib/resolve/ki-vormerken";

const ENV = ["OLY_KI_VORMERKEN", "NEXT_PUBLIC_OLY_KI_VORMERKEN"] as const;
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

describe("ki-vormerken: Stempel und Rueckweg", () => {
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
    expect(kiVormerkenSchalter()).toBe("neu");
    process.env.OLY_KI_VORMERKEN = "alt";
    expect(kiVormerkenSchalter()).toBe("alt");
    process.env.OLY_KI_VORMERKEN = "irgendwas";
    expect(kiVormerkenSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleKiVormerken(spielstand());
    expect(gs.seasonState.kiVormerken).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleKiVormerken(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleKiVormerken(spielstand(["md-1"]));
    expect(kiVormerkenFuer(gs, "md-1")).toBe("alt");
    expect(kiVormerkenFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleKiVormerken(spielstand());
    process.env.OLY_KI_VORMERKEN = "alt";
    const mitRueckweg = stempleKiVormerken({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(kiVormerkenFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(kiVormerkenFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("gilt in jedem Spielmodus (Manager-Spielstand wird auch gestempelt)", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(stempleKiVormerken(gs).seasonState.kiVormerken).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
  });
});
