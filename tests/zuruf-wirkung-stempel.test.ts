import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { eingriffeUmschlag, stempleEingriffeRegelNeuesSpiel } from "@/lib/resolve/eingriffe-regel";
import { zurufWirkungFuer, zurufWirkungSchalter, stempleZurufWirkung } from "@/lib/resolve/zuruf-wirkung";

const ENV = ["OLY_ZURUF_WIRKUNG", "NEXT_PUBLIC_OLY_ZURUF_WIRKUNG"] as const;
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

describe("zuruf-wirkung: Stempel und Rueckweg", () => {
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
    expect(zurufWirkungSchalter()).toBe("neu");
    process.env.OLY_ZURUF_WIRKUNG = "alt";
    expect(zurufWirkungSchalter()).toBe("alt");
    process.env.OLY_ZURUF_WIRKUNG = "irgendwas";
    expect(zurufWirkungSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleZurufWirkung(spielstand());
    expect(gs.seasonState.zurufWirkung).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleZurufWirkung(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleZurufWirkung(spielstand(["md-1"]));
    expect(zurufWirkungFuer(gs, "md-1")).toBe("alt");
    expect(zurufWirkungFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleZurufWirkung(spielstand());
    process.env.OLY_ZURUF_WIRKUNG = "alt";
    const mitRueckweg = stempleZurufWirkung({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(zurufWirkungFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(zurufWirkungFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Umschlag: nur zusammen mit den Zurufen, Rueckweg nimmt nur die Folgen weg", () => {
    const gs = stempleZurufWirkung(stempleEingriffeRegelNeuesSpiel(spielstand()));
    expect(eingriffeUmschlag(gs, "time-trial", "md-1")).toEqual({ eingriffe: "neu", zurufWirkung: "neu" });
    process.env.OLY_ZURUF_WIRKUNG = "alt";
    const zurueck = stempleZurufWirkung(gs);
    expect(eingriffeUmschlag(zurueck, "time-trial", "md-1")).toEqual({ eingriffe: "neu" });
    expect(eingriffeUmschlag(spielstand(), "time-trial", "md-1")).toEqual({});
  });
});
