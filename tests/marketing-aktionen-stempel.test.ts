import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { GameState } from "@/lib/data/olyDataTypes";
import { marketingAktionenFuer, marketingAktionenSchalter, stempleMarketingAktionen } from "@/lib/resolve/marketing-aktionen";

const ENV = ["OLY_MARKETING_AKTIONEN", "NEXT_PUBLIC_OLY_MARKETING_AKTIONEN"] as const;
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

describe("marketing-aktionen: Stempel und Rueckweg", () => {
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
    expect(marketingAktionenSchalter()).toBe("neu");
    process.env.OLY_MARKETING_AKTIONEN = "alt";
    expect(marketingAktionenSchalter()).toBe("alt");
    process.env.OLY_MARKETING_AKTIONEN = "irgendwas";
    expect(marketingAktionenSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleMarketingAktionen(spielstand());
    expect(gs.seasonState.marketingAktionen).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleMarketingAktionen(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleMarketingAktionen(spielstand(["md-1"]));
    expect(marketingAktionenFuer(gs, "md-1")).toBe("alt");
    expect(marketingAktionenFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleMarketingAktionen(spielstand());
    process.env.OLY_MARKETING_AKTIONEN = "alt";
    const mitRueckweg = stempleMarketingAktionen({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(marketingAktionenFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(marketingAktionenFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand: die Regel gilt nicht (Marketing-Aktionen nur im Battle-Modus)", () => {
    const gs = { ...spielstand(), scenarioMeta: { gameMode: "manager" } } as never;
    expect(marketingAktionenFuer(stempleMarketingAktionen(gs), "md-1")).toBe("alt");
  });
});
