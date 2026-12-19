import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { kiWechselLaufFuer, kiWechselLaufSchalter, stempleKiWechselLauf } from "@/lib/resolve/ki-wechsel-lauf";

const ENV = ["OLY_KI_WECHSEL_LAUF", "NEXT_PUBLIC_OLY_KI_WECHSEL_LAUF"] as const;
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

describe("ki-wechsel-lauf: Stempel und Rueckweg", () => {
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
    expect(kiWechselLaufSchalter()).toBe("neu");
    process.env.OLY_KI_WECHSEL_LAUF = "alt";
    expect(kiWechselLaufSchalter()).toBe("alt");
    process.env.OLY_KI_WECHSEL_LAUF = "irgendwas";
    expect(kiWechselLaufSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleKiWechselLauf(spielstand());
    expect(gs.seasonState.kiWechselLauf).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleKiWechselLauf(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleKiWechselLauf(spielstand(["md-1"]));
    expect(kiWechselLaufFuer(gs, "md-1")).toBe("alt");
    expect(kiWechselLaufFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleKiWechselLauf(spielstand());
    process.env.OLY_KI_WECHSEL_LAUF = "alt";
    const mitRueckweg = stempleKiWechselLauf({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(kiWechselLaufFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(kiWechselLaufFuer(mitRueckweg, "md-2")).toBe("alt");
  });
});
