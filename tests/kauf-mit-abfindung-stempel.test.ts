import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { kaufMitAbfindungFuer, kaufMitAbfindungSchalter, stempleKaufMitAbfindung } from "@/lib/resolve/kauf-mit-abfindung";

const ENV = ["OLY_KAUF_MIT_ABFINDUNG", "NEXT_PUBLIC_OLY_KAUF_MIT_ABFINDUNG"] as const;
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

describe("kauf-mit-abfindung: Stempel und Rueckweg", () => {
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
    expect(kaufMitAbfindungSchalter()).toBe("neu");
    process.env.OLY_KAUF_MIT_ABFINDUNG = "alt";
    expect(kaufMitAbfindungSchalter()).toBe("alt");
    process.env.OLY_KAUF_MIT_ABFINDUNG = "irgendwas";
    expect(kaufMitAbfindungSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleKaufMitAbfindung(spielstand());
    expect(gs.seasonState.kaufMitAbfindung).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleKaufMitAbfindung(gs)).toBe(gs);
  });

  it("laufender Spielstand: die laufende Saison bleibt ganz alt (erst ab dem Saisonwechsel)", () => {
    const gs = stempleKaufMitAbfindung(spielstand(["md-1"]));
    expect(kaufMitAbfindungFuer(gs, "md-1")).toBe("alt");
    expect(kaufMitAbfindungFuer(gs, "md-2")).toBe("alt");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleKaufMitAbfindung(spielstand());
    process.env.OLY_KAUF_MIT_ABFINDUNG = "alt";
    const mitRueckweg = stempleKaufMitAbfindung({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(kaufMitAbfindungFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(kaufMitAbfindungFuer(mitRueckweg, "md-2")).toBe("alt");
  });
});
