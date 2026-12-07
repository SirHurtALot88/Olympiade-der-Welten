import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { basketballDreierUhrFuer, basketballDreierUhrSchalter, basketballDreierUhrUmschlag, stempleBasketballDreierUhr } from "@/lib/resolve/basketball-dreier-uhr";

const ENV = ["OLY_BASKETBALL_DREIER_UHR", "NEXT_PUBLIC_OLY_BASKETBALL_DREIER_UHR"] as const;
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

describe("basketball-dreier-uhr: Stempel und Rueckweg", () => {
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
    expect(basketballDreierUhrSchalter()).toBe("neu");
    process.env.OLY_BASKETBALL_DREIER_UHR = "alt";
    expect(basketballDreierUhrSchalter()).toBe("alt");
    process.env.OLY_BASKETBALL_DREIER_UHR = "irgendwas";
    expect(basketballDreierUhrSchalter()).toBe("neu");
  });

  it("Notbremse aus-sofort / alt-sofort heisst alt (nicht neu)", () => {
    process.env.OLY_BASKETBALL_DREIER_UHR = "aus-sofort";
    expect(basketballDreierUhrSchalter()).toBe("alt");
    process.env.OLY_BASKETBALL_DREIER_UHR = "alt-sofort";
    expect(basketballDreierUhrSchalter()).toBe("alt");
  });

  it("Umschlag: knapp nur im Dreier-Shootout mit neuer Regel, sonst leer (byte-gleich)", () => {
    const gs = stempleBasketballDreierUhr(spielstand(["md-1"]));
    expect(basketballDreierUhrUmschlag(gs, "md-2", true)).toEqual({ basketballDreierUhr: "knapp" });
    expect(basketballDreierUhrUmschlag(gs, "md-2", false)).toEqual({});
    expect(basketballDreierUhrUmschlag(gs, "md-1", true)).toEqual({});
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleBasketballDreierUhr(spielstand());
    expect(gs.seasonState.basketballDreierUhr).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleBasketballDreierUhr(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleBasketballDreierUhr(spielstand(["md-1"]));
    expect(basketballDreierUhrFuer(gs, "md-1")).toBe("alt");
    expect(basketballDreierUhrFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleBasketballDreierUhr(spielstand());
    process.env.OLY_BASKETBALL_DREIER_UHR = "alt";
    const mitRueckweg = stempleBasketballDreierUhr({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(basketballDreierUhrFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(basketballDreierUhrFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand wird nicht gestempelt", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(stempleBasketballDreierUhr(gs)).toBe(gs);
  });
});
