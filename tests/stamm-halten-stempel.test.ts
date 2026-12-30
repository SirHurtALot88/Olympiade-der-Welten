import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { stammHaltenFuer, stammHaltenSchalter, stempleStammHalten, stempleStammHaltenNeuesSpiel } from "@/lib/resolve/stamm-halten";

const ENV = ["OLY_STAMM_HALTEN", "NEXT_PUBLIC_OLY_STAMM_HALTEN"] as const;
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

describe("stamm-halten: Stempel und Rueckweg", () => {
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
    expect(stammHaltenSchalter()).toBe("neu");
    process.env.OLY_STAMM_HALTEN = "alt";
    expect(stammHaltenSchalter()).toBe("alt");
    process.env.OLY_STAMM_HALTEN = "irgendwas";
    expect(stammHaltenSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleStammHaltenNeuesSpiel(spielstand());
    expect(gs.seasonState.stammHalten).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleStammHalten(gs)).toBe(gs);
  });

  it("laufender Spielstand ohne die Regel bleibt alt, auch beim Laden", () => {
    const gs = spielstand(["md-1"]);
    expect(stempleStammHalten(gs)).toBe(gs);
    expect(stammHaltenFuer(gs, "md-2")).toBe("alt");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleStammHaltenNeuesSpiel(spielstand());
    process.env.OLY_STAMM_HALTEN = "alt";
    const mitRueckweg = stempleStammHalten({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(stammHaltenFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(stammHaltenFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand wird nicht gestempelt", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(stempleStammHaltenNeuesSpiel(gs)).toBe(gs);
  });
});
