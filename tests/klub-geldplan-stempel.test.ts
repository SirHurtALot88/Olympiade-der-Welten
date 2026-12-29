import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { klubGeldplanFuer, klubGeldplanSchalter, stempleKlubGeldplan, stempleKlubGeldplanNeuesSpiel } from "@/lib/resolve/klub-geldplan";

const ENV = ["OLY_GELD_PLAN", "NEXT_PUBLIC_OLY_GELD_PLAN"] as const;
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

describe("klub-geldplan: Stempel und Rueckweg", () => {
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
    expect(klubGeldplanSchalter()).toBe("neu");
    process.env.OLY_GELD_PLAN = "alt";
    expect(klubGeldplanSchalter()).toBe("alt");
    process.env.OLY_GELD_PLAN = "irgendwas";
    expect(klubGeldplanSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleKlubGeldplanNeuesSpiel(spielstand());
    expect(gs.seasonState.klubGeldplan).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleKlubGeldplan(gs)).toBe(gs);
  });

  it("laufender Spielstand ohne Geldplan bleibt alt, auch beim Laden", () => {
    const gs = spielstand(["md-1"]);
    expect(stempleKlubGeldplan(gs)).toBe(gs);
    expect(klubGeldplanFuer(gs, "md-2")).toBe("alt");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleKlubGeldplanNeuesSpiel(spielstand());
    process.env.OLY_GELD_PLAN = "alt";
    const mitRueckweg = stempleKlubGeldplan({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(klubGeldplanFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(klubGeldplanFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand wird nicht gestempelt", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(stempleKlubGeldplanNeuesSpiel(gs)).toBe(gs);
  });
});
