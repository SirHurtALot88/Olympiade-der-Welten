import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { spielerWuenscheFuer, spielerWuenscheSchalter, stempleSpielerWuensche } from "@/lib/resolve/spieler-wuensche";

const ENV = ["OLY_SPIELER_WUENSCHE", "NEXT_PUBLIC_OLY_SPIELER_WUENSCHE"] as const;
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

describe("spieler-wuensche: Stempel und Rueckweg", () => {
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
    expect(spielerWuenscheSchalter()).toBe("neu");
    process.env.OLY_SPIELER_WUENSCHE = "alt";
    expect(spielerWuenscheSchalter()).toBe("alt");
    process.env.OLY_SPIELER_WUENSCHE = "irgendwas";
    expect(spielerWuenscheSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleSpielerWuensche(spielstand());
    expect(gs.seasonState.spielerWuensche).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleSpielerWuensche(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleSpielerWuensche(spielstand(["md-1"]));
    expect(spielerWuenscheFuer(gs, "md-1")).toBe("alt");
    expect(spielerWuenscheFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleSpielerWuensche(spielstand());
    process.env.OLY_SPIELER_WUENSCHE = "alt";
    const mitRueckweg = stempleSpielerWuensche({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(spielerWuenscheFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(spielerWuenscheFuer(mitRueckweg, "md-2")).toBe("alt");
  });
});
