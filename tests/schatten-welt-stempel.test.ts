import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { schattenWeltFuer, schattenWeltSchalter, stempleSchattenWelt } from "@/lib/resolve/schatten-welt";

const ENV = ["OLY_SCHATTEN_WELT", "NEXT_PUBLIC_OLY_SCHATTEN_WELT"] as const;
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

describe("schatten-welt: Stempel und Rueckweg", () => {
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
    expect(schattenWeltSchalter()).toBe("neu");
    process.env.OLY_SCHATTEN_WELT = "alt";
    expect(schattenWeltSchalter()).toBe("alt");
    process.env.OLY_SCHATTEN_WELT = "irgendwas";
    expect(schattenWeltSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleSchattenWelt(spielstand());
    expect(gs.seasonState.schattenWelt).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleSchattenWelt(gs)).toBe(gs);
  });

  it("laufender Spielstand: die Saison rechnet alt zu Ende, neu gilt erst ab dem Saisonwechsel", () => {
    const gs = stempleSchattenWelt(spielstand(["md-1"]));
    expect(schattenWeltFuer(gs, "md-1")).toBe("alt");
    expect(schattenWeltFuer(gs, "md-2")).toBe("alt");
    const naechsteSaison = stempleSchattenWelt({ ...gs, season: { id: "season-2", matchdayIds: ["md-1"] }, seasonState: { seasonId: "season-2", matchdayResults: [] } } as never);
    expect(schattenWeltFuer(naechsteSaison, "md-1")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleSchattenWelt(spielstand());
    process.env.OLY_SCHATTEN_WELT = "alt";
    const mitRueckweg = stempleSchattenWelt({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(schattenWeltFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(schattenWeltFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand: Regel gilt dort nie (alt)", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(schattenWeltFuer(stempleSchattenWelt(gs), "md-1")).toBe("alt");
  });
});
