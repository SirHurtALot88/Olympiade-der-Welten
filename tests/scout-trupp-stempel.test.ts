import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { scoutTruppFuer, scoutTruppSchalter, stempleScoutTrupp } from "@/lib/resolve/scout-trupp";

const ENV = ["OLY_SCOUT_TRUPP", "NEXT_PUBLIC_OLY_SCOUT_TRUPP"] as const;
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

describe("scout-trupp: Stempel und Rueckweg", () => {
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
    expect(scoutTruppSchalter()).toBe("neu");
    process.env.OLY_SCOUT_TRUPP = "alt";
    expect(scoutTruppSchalter()).toBe("alt");
    process.env.OLY_SCOUT_TRUPP = "irgendwas";
    expect(scoutTruppSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleScoutTrupp(spielstand());
    expect(gs.seasonState.scoutTrupp).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleScoutTrupp(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleScoutTrupp(spielstand(["md-1"]));
    expect(scoutTruppFuer(gs, "md-1")).toBe("alt");
    expect(scoutTruppFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleScoutTrupp(spielstand());
    process.env.OLY_SCOUT_TRUPP = "alt";
    const mitRueckweg = stempleScoutTrupp({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(scoutTruppFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(scoutTruppFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand wird ebenfalls gestempelt (gilt fuer jeden Spielmodus)", () => {
    const gs = stempleScoutTrupp({ ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never);
    expect(scoutTruppFuer(gs, "md-1")).toBe("neu");
  });
});
