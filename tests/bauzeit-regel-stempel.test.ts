import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { bauzeitRegelFuer, bauzeitRegelSchalter, stempleBauzeitRegel } from "@/lib/resolve/bauzeit-regel";

const ENV = ["OLY_BAUZEIT", "NEXT_PUBLIC_OLY_BAUZEIT"] as const;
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

describe("bauzeit-regel: Stempel und Rueckweg", () => {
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
    expect(bauzeitRegelSchalter()).toBe("neu");
    process.env.OLY_BAUZEIT = "alt";
    expect(bauzeitRegelSchalter()).toBe("alt");
    process.env.OLY_BAUZEIT = "irgendwas";
    expect(bauzeitRegelSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleBauzeitRegel(spielstand());
    expect(gs.seasonState.bauzeitRegel).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleBauzeitRegel(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleBauzeitRegel(spielstand(["md-1"]));
    expect(bauzeitRegelFuer(gs, "md-1")).toBe("alt");
    expect(bauzeitRegelFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleBauzeitRegel(spielstand());
    process.env.OLY_BAUZEIT = "alt";
    const mitRueckweg = stempleBauzeitRegel({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(bauzeitRegelFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(bauzeitRegelFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Gebaeude gibt es in jedem Spielmodus: auch der Manager-Spielstand wird gestempelt", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(stempleBauzeitRegel(gs).seasonState.bauzeitRegel).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
  });
});
