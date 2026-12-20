import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { schattenHandschriftFuer, schattenHandschriftSchalter, stempleSchattenHandschrift } from "@/lib/resolve/schatten-handschrift";

const ENV = ["OLY_SCHATTEN_HANDSCHRIFT", "NEXT_PUBLIC_OLY_SCHATTEN_HANDSCHRIFT"] as const;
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

describe("schatten-handschrift: Stempel und Rueckweg", () => {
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
    expect(schattenHandschriftSchalter()).toBe("neu");
    process.env.OLY_SCHATTEN_HANDSCHRIFT = "alt";
    expect(schattenHandschriftSchalter()).toBe("alt");
    process.env.OLY_SCHATTEN_HANDSCHRIFT = "irgendwas";
    expect(schattenHandschriftSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleSchattenHandschrift(spielstand());
    expect(gs.seasonState.schattenHandschrift).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleSchattenHandschrift(gs)).toBe(gs);
  });

  it("laufender Spielstand: die Saison rechnet alt zu Ende, neu gilt erst ab dem Saisonwechsel", () => {
    const gs = stempleSchattenHandschrift(spielstand(["md-1"]));
    expect(schattenHandschriftFuer(gs, "md-1")).toBe("alt");
    expect(schattenHandschriftFuer(gs, "md-2")).toBe("alt");
    const naechsteSaison = stempleSchattenHandschrift({ ...gs, season: { id: "season-2", matchdayIds: ["md-1"] }, seasonState: { seasonId: "season-2", matchdayResults: [] } } as never);
    expect(schattenHandschriftFuer(naechsteSaison, "md-1")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleSchattenHandschrift(spielstand());
    process.env.OLY_SCHATTEN_HANDSCHRIFT = "alt";
    const mitRueckweg = stempleSchattenHandschrift({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(schattenHandschriftFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(schattenHandschriftFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand: Regel gilt dort nie (alt)", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(schattenHandschriftFuer(stempleSchattenHandschrift(gs), "md-1")).toBe("alt");
  });
});
