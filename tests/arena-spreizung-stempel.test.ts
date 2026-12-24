import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { arenaSpreizungFuer, arenaSpreizungSchalter, stempleArenaSpreizung, stempleArenaSpreizungNeuesSpiel } from "@/lib/resolve/arena-spreizung";

const ENV = ["OLY_ARENA_SPREIZUNG", "NEXT_PUBLIC_OLY_ARENA_SPREIZUNG"] as const;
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

const naechsteSaison = (gs: { seasonState: object }) =>
  ({ ...gs, season: { id: "season-2", matchdayIds: ["md-1"] }, seasonState: { ...gs.seasonState, seasonId: "season-2", matchdayResults: [] } }) as never;

describe("arena-spreizung: Stempel und Rueckweg", () => {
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
    expect(arenaSpreizungSchalter()).toBe("neu");
    process.env.OLY_ARENA_SPREIZUNG = "alt";
    expect(arenaSpreizungSchalter()).toBe("alt");
  });

  it("neues Spiel: Stempel neu mit Ursprung, idempotent, auch in der naechsten Saison", () => {
    const gs = stempleArenaSpreizungNeuesSpiel(spielstand());
    expect(gs.seasonState.arenaSpreizung).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleArenaSpreizung(gs)).toBe(gs);
    expect(arenaSpreizungFuer(stempleArenaSpreizung(naechsteSaison(gs)))).toBe("neu");
  });

  it("laufender Spielstand (auch ohne gewerteten Spieltag): bleibt alt, auch nach dem Saisonwechsel", () => {
    for (const gs of [spielstand(), spielstand(["md-1"])]) {
      const geladen = stempleArenaSpreizung(gs);
      expect(arenaSpreizungFuer(geladen, "md-1")).toBe("alt");
      expect(arenaSpreizungFuer(geladen, "md-2")).toBe("alt");
      expect(arenaSpreizungFuer(stempleArenaSpreizung(naechsteSaison(geladen)))).toBe("alt");
    }
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleArenaSpreizungNeuesSpiel(spielstand());
    process.env.OLY_ARENA_SPREIZUNG = "alt";
    const mitRueckweg = stempleArenaSpreizung({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(arenaSpreizungFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(arenaSpreizungFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("neues Spiel mit Rueckweg: alt ohne Ursprung", () => {
    process.env.OLY_ARENA_SPREIZUNG = "alt";
    const gs = stempleArenaSpreizungNeuesSpiel(spielstand());
    expect(gs.seasonState.arenaSpreizung).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "alt" }] });
  });
});
