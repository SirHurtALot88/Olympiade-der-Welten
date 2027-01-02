import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { GameState } from "@/lib/data/olyDataTypes";
import { eingriffeUmschlag, stempleEingriffeRegelNeuesSpiel } from "@/lib/resolve/eingriffe-regel";
import { stempleZurufSchutz, stempleZurufSchutzNeuesSpiel, zurufSchutzFuer, zurufSchutzSchalter } from "@/lib/resolve/zuruf-schutz";
import { stempleZurufWirkung } from "@/lib/resolve/zuruf-wirkung";

const ENV = ["OLY_ZURUF_SCHUTZ", "NEXT_PUBLIC_OLY_ZURUF_SCHUTZ", "OLY_ZURUF_WIRKUNG", "NEXT_PUBLIC_OLY_ZURUF_WIRKUNG"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(gewertet: string[] = []) {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2", "md-3"] },
    seasonState: {
      seasonId: "season-1",
      matchdayResults: gewertet.map((matchdayId) => ({ seasonId: "season-1", matchdayId })),
    },
  } as unknown as GameState;
}
const neuesSpiel = () => stempleZurufSchutzNeuesSpiel(stempleZurufWirkung(stempleEingriffeRegelNeuesSpiel(spielstand())));
const nachSpieltag = (gs: GameState) =>
  ({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } }) as unknown as GameState;

describe("zuruf-schutz: Stempel und Rueckweg", () => {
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
    expect(zurufSchutzSchalter()).toBe("neu");
    process.env.OLY_ZURUF_SCHUTZ = "alt";
    expect(zurufSchutzSchalter()).toBe("alt");
  });

  it("neues Spiel: Stempel ab Saisonbeginn mit Ursprung, idempotent", () => {
    const gs = stempleZurufSchutzNeuesSpiel(spielstand());
    expect(gs.seasonState.zurufSchutz).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleZurufSchutzNeuesSpiel(gs)).toBe(gs);
    expect(stempleZurufSchutz(gs)).toBe(gs);
  });

  it("laufender Spielstand bekommt die Regel nicht, auch wenn er die Zurufe schon hat", () => {
    for (const gewertet of [[], ["md-1"]]) {
      const gs = stempleZurufSchutz(stempleZurufWirkung(stempleEingriffeRegelNeuesSpiel(spielstand(gewertet))));
      expect(zurufSchutzFuer(gs, "md-2")).toBe("alt");
      expect(eingriffeUmschlag(gs, "time-trial", "md-2")).not.toHaveProperty("zurufSchutz");
    }
    // ein spaeterer Neues-Spiel-Lauf macht aus einem "alt" nie "neu"
    const alt = stempleZurufSchutz(spielstand());
    expect(zurufSchutzFuer(stempleZurufSchutzNeuesSpiel(alt), "md-1")).toBe("alt");
  });

  it("Rueckweg wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt; Notbremse sofort", () => {
    const gs = neuesSpiel();
    process.env.OLY_ZURUF_SCHUTZ = "alt";
    const zurueck = stempleZurufSchutz(nachSpieltag(gs));
    expect(zurufSchutzFuer(zurueck, "md-1")).toBe("neu");
    expect(zurufSchutzFuer(zurueck, "md-2")).toBe("alt");
    process.env.OLY_ZURUF_SCHUTZ = "alt-sofort";
    expect(zurufSchutzFuer(gs, "md-1")).toBe("alt");
  });

  it("Umschlag: nur mit Zurufen UND spuerbaren Folgen", () => {
    const gs = neuesSpiel();
    expect(eingriffeUmschlag(gs, "time-trial", "md-1")).toEqual({ eingriffe: "neu", zurufWirkung: "neu", zurufSchutz: "neu" });
    expect(eingriffeUmschlag(gs, "hockey", "md-1")).toEqual({});
    expect(eingriffeUmschlag(stempleZurufSchutzNeuesSpiel(spielstand()), "time-trial", "md-1")).toEqual({});
    process.env.OLY_ZURUF_WIRKUNG = "alt";
    expect(eingriffeUmschlag(stempleZurufWirkung(gs), "time-trial", "md-1")).toEqual({ eingriffe: "neu" });
  });
});
