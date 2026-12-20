import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { laufzeitTendenzFuer, laufzeitTendenzSchalter, stempleLaufzeitTendenz } from "@/lib/resolve/laufzeit-tendenz";

const ENV = ["OLY_LAUFZEIT_TENDENZ", "NEXT_PUBLIC_OLY_LAUFZEIT_TENDENZ"] as const;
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

describe("laufzeit-tendenz: Stempel und Rueckweg", () => {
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
    expect(laufzeitTendenzSchalter()).toBe("neu");
    process.env.OLY_LAUFZEIT_TENDENZ = "alt";
    expect(laufzeitTendenzSchalter()).toBe("alt");
    process.env.OLY_LAUFZEIT_TENDENZ = "irgendwas";
    expect(laufzeitTendenzSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleLaufzeitTendenz(spielstand());
    expect(gs.seasonState.laufzeitTendenz).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleLaufzeitTendenz(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleLaufzeitTendenz(spielstand(["md-1"]));
    expect(laufzeitTendenzFuer(gs, "md-1")).toBe("alt");
    expect(laufzeitTendenzFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleLaufzeitTendenz(spielstand());
    process.env.OLY_LAUFZEIT_TENDENZ = "alt";
    const mitRueckweg = stempleLaufzeitTendenz({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(laufzeitTendenzFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(laufzeitTendenzFuer(mitRueckweg, "md-2")).toBe("alt");
  });
});
