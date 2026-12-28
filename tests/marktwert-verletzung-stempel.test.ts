import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { marktwertVerletzungFuer, marktwertVerletzungSchalter, stempleMarktwertVerletzung, stempleMarktwertVerletzungNeuesSpiel } from "@/lib/resolve/marktwert-verletzung";

const ENV = ["OLY_MARKTWERT_VERLETZUNG", "NEXT_PUBLIC_OLY_MARKTWERT_VERLETZUNG"] as const;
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

describe("marktwert-verletzung: Stempel und Rueckweg", () => {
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
    expect(marktwertVerletzungSchalter()).toBe("neu");
    process.env.OLY_MARKTWERT_VERLETZUNG = "alt";
    expect(marktwertVerletzungSchalter()).toBe("alt");
    process.env.OLY_MARKTWERT_VERLETZUNG = "irgendwas";
    expect(marktwertVerletzungSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleMarktwertVerletzungNeuesSpiel(spielstand());
    expect(marktwertVerletzungFuer(gs, "md-1")).toBe("neu");
    expect(stempleMarktwertVerletzung(gs)).toBe(gs);
  });

  it("laufender Spielstand bleibt alt, auch nach dem Laden", () => {
    const gs = stempleMarktwertVerletzung(spielstand(["md-1"]));
    expect(marktwertVerletzungFuer(gs, "md-2")).toBe("alt");
    expect(marktwertVerletzungFuer(spielstand(), "md-1")).toBe("alt");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleMarktwertVerletzungNeuesSpiel(spielstand());
    process.env.OLY_MARKTWERT_VERLETZUNG = "alt";
    const mitRueckweg = stempleMarktwertVerletzung({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(marktwertVerletzungFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(marktwertVerletzungFuer(mitRueckweg, "md-2")).toBe("alt");
  });
});
