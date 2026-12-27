import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { interesseStufenAktivFuer, interesseStufenFuer, interesseStufenSchalter, stempleInteresseStufen, stempleInteresseStufenNeuesSpiel } from "@/lib/resolve/interesse-stufen";

const ENV = ["OLY_INTERESSE_STUFEN", "NEXT_PUBLIC_OLY_INTERESSE_STUFEN"] as const;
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

describe("interesse-stufen: Stempel und Rueckweg", () => {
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
    expect(interesseStufenSchalter()).toBe("neu");
    process.env.OLY_INTERESSE_STUFEN = "alt";
    expect(interesseStufenSchalter()).toBe("alt");
    process.env.OLY_INTERESSE_STUFEN = "irgendwas";
    expect(interesseStufenSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn mit Ursprungsmarke, idempotent", () => {
    const gs = stempleInteresseStufenNeuesSpiel(spielstand());
    expect(gs.seasonState.interesseStufen).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleInteresseStufenNeuesSpiel(gs)).toBe(gs);
    expect(interesseStufenAktivFuer(gs)).toBe(true);
  });

  it("laufender Spielstand bleibt alt, auch wenn der Server neu sagt", () => {
    const gs = stempleInteresseStufen(spielstand(["md-1"]));
    expect(interesseStufenFuer(gs, "md-2")).toBe("alt");
    expect(interesseStufenAktivFuer(gs)).toBe(false);
  });

  it("Rueckweg: alt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt; alt-sofort sofort", () => {
    const gs = stempleInteresseStufenNeuesSpiel(spielstand());
    process.env.OLY_INTERESSE_STUFEN = "alt";
    const mitRueckweg = stempleInteresseStufen({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(interesseStufenFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(interesseStufenFuer(mitRueckweg, "md-2")).toBe("alt");
    process.env.OLY_INTERESSE_STUFEN = "alt-sofort";
    expect(interesseStufenAktivFuer(gs, "md-1")).toBe(false);
  });

  it("alter Manager-Spielstand bekommt beim Laden nur den alten Wert", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(interesseStufenAktivFuer(stempleInteresseStufen(gs))).toBe(false);
  });
});
