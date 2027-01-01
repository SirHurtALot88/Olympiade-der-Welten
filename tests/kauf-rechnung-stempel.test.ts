import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { kaufRechnungFuer, kaufRechnungSchalter, stempleKaufRechnung } from "@/lib/resolve/kauf-rechnung";

const ENV = ["OLY_KAUF_RECHNUNG", "NEXT_PUBLIC_OLY_KAUF_RECHNUNG"] as const;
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

describe("kauf-rechnung: Stempel und Rueckweg", () => {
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
    expect(kaufRechnungSchalter()).toBe("neu");
    process.env.OLY_KAUF_RECHNUNG = "alt";
    expect(kaufRechnungSchalter()).toBe("alt");
    process.env.OLY_KAUF_RECHNUNG = "irgendwas";
    expect(kaufRechnungSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleKaufRechnung(spielstand());
    expect(gs.seasonState.kaufRechnung).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleKaufRechnung(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleKaufRechnung(spielstand(["md-1"]));
    expect(kaufRechnungFuer(gs, "md-1")).toBe("alt");
    expect(kaufRechnungFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleKaufRechnung(spielstand());
    process.env.OLY_KAUF_RECHNUNG = "alt";
    const mitRueckweg = stempleKaufRechnung({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(kaufRechnungFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(kaufRechnungFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand: die Regel gilt dort nicht", () => {
    const gs = stempleKaufRechnung({ ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never);
    expect(kaufRechnungFuer(gs, "md-1")).toBe("alt");
  });
});
