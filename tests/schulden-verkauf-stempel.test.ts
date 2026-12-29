import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { schuldenVerkaufFuer, schuldenVerkaufSchalter, stempleSchuldenVerkauf } from "@/lib/resolve/schulden-verkauf";

const ENV = ["OLY_SCHULDEN_VERKAUF", "NEXT_PUBLIC_OLY_SCHULDEN_VERKAUF"] as const;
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

describe("schulden-verkauf: Stempel und Rueckweg", () => {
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
    expect(schuldenVerkaufSchalter()).toBe("neu");
    process.env.OLY_SCHULDEN_VERKAUF = "alt";
    expect(schuldenVerkaufSchalter()).toBe("alt");
    process.env.OLY_SCHULDEN_VERKAUF = "irgendwas";
    expect(schuldenVerkaufSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleSchuldenVerkauf(spielstand());
    expect(gs.seasonState.schuldenVerkauf).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleSchuldenVerkauf(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleSchuldenVerkauf(spielstand(["md-1"]));
    expect(schuldenVerkaufFuer(gs, "md-1")).toBe("alt");
    expect(schuldenVerkaufFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleSchuldenVerkauf(spielstand());
    process.env.OLY_SCHULDEN_VERKAUF = "alt";
    const mitRueckweg = stempleSchuldenVerkauf({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(schuldenVerkaufFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(schuldenVerkaufFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand wird nicht gestempelt", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(stempleSchuldenVerkauf(gs)).toBe(gs);
  });
});
