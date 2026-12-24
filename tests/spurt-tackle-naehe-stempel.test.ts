import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { spurtTackleNaeheFuer, spurtTackleNaeheSchalter, stempleSpurtTackleNaehe } from "@/lib/resolve/spurt-tackle-naehe";

const ENV = ["OLY_SPURT_TACKLE_NAEHE", "NEXT_PUBLIC_OLY_SPURT_TACKLE_NAEHE"] as const;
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

describe("spurt-tackle-naehe: Stempel und Rueckweg", () => {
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
    expect(spurtTackleNaeheSchalter()).toBe("neu");
    process.env.OLY_SPURT_TACKLE_NAEHE = "alt";
    expect(spurtTackleNaeheSchalter()).toBe("alt");
    process.env.OLY_SPURT_TACKLE_NAEHE = "irgendwas";
    expect(spurtTackleNaeheSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleSpurtTackleNaehe(spielstand());
    expect(gs.seasonState.spurtTackleNaehe).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleSpurtTackleNaehe(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleSpurtTackleNaehe(spielstand(["md-1"]));
    expect(spurtTackleNaeheFuer(gs, "md-1")).toBe("alt");
    expect(spurtTackleNaeheFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleSpurtTackleNaehe(spielstand());
    process.env.OLY_SPURT_TACKLE_NAEHE = "alt";
    const mitRueckweg = stempleSpurtTackleNaehe({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(spurtTackleNaeheFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(spurtTackleNaeheFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand rechnet immer alt (die Arena bucht nur im Battle-Modus)", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(spurtTackleNaeheFuer(stempleSpurtTackleNaehe(gs), "md-1")).toBe("alt");
  });
});
