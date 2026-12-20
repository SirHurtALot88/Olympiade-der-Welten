import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { schattenWertungFuer, schattenWertungSchalter, stempleSchattenWertung } from "@/lib/resolve/schatten-wertung";

const ENV = ["OLY_SCHATTEN_WERTUNG", "NEXT_PUBLIC_OLY_SCHATTEN_WERTUNG"] as const;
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

describe("schatten-wertung: Stempel und Rueckweg", () => {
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
    expect(schattenWertungSchalter()).toBe("neu");
    process.env.OLY_SCHATTEN_WERTUNG = "alt";
    expect(schattenWertungSchalter()).toBe("alt");
    process.env.OLY_SCHATTEN_WERTUNG = "irgendwas";
    expect(schattenWertungSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleSchattenWertung(spielstand());
    expect(gs.seasonState.schattenWertung).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleSchattenWertung(gs)).toBe(gs);
  });

  it("laufender Spielstand: die Saison rechnet alt zu Ende, neu gilt erst ab dem Saisonwechsel", () => {
    const gs = stempleSchattenWertung(spielstand(["md-1"]));
    expect(schattenWertungFuer(gs, "md-1")).toBe("alt");
    expect(schattenWertungFuer(gs, "md-2")).toBe("alt");
    const naechsteSaison = stempleSchattenWertung({ ...gs, season: { id: "season-2", matchdayIds: ["md-1"] }, seasonState: { seasonId: "season-2", matchdayResults: [] } } as never);
    expect(schattenWertungFuer(naechsteSaison, "md-1")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleSchattenWertung(spielstand());
    process.env.OLY_SCHATTEN_WERTUNG = "alt";
    const mitRueckweg = stempleSchattenWertung({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(schattenWertungFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(schattenWertungFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand: Regel gilt dort nie (alt)", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(schattenWertungFuer(stempleSchattenWertung(gs), "md-1")).toBe("alt");
  });
});
