import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { fanEinnahmenFaktorFuer } from "@/lib/resolve/einnahmen-fans";
import { stempleGeldRestNeuesSpiel } from "@/lib/resolve/geld-rest";
import { stempleLohnWachstumNeuesSpiel, stempleLohnWachstumSaisonwechsel } from "@/lib/resolve/lohn-wachstum";
import { marketingWachstumFuer, marketingWachstumSchalter, stempleMarketingWachstum } from "@/lib/resolve/marketing-wachstum";

const ENV = ["OLY_MARKETING_WACHSTUM", "NEXT_PUBLIC_OLY_MARKETING_WACHSTUM"] as const;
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

describe("marketing-wachstum: Stempel und Rueckweg", () => {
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
    expect(marketingWachstumSchalter()).toBe("neu");
    process.env.OLY_MARKETING_WACHSTUM = "alt";
    expect(marketingWachstumSchalter()).toBe("alt");
    process.env.OLY_MARKETING_WACHSTUM = "irgendwas";
    expect(marketingWachstumSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleMarketingWachstum(spielstand());
    expect(gs.seasonState.marketingWachstum).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleMarketingWachstum(gs)).toBe(gs);
  });

  it("laufender Spielstand: erst ab dem naechsten Saisonwechsel", () => {
    const gs = stempleMarketingWachstum(spielstand(["md-1"]));
    expect(marketingWachstumFuer(gs, "md-2")).toBe("alt");
    const naechste = stempleMarketingWachstum({ ...gs, season: { id: "season-2", matchdayIds: ["md-1"] }, seasonState: { ...gs.seasonState, seasonId: "season-2" } } as never);
    expect(marketingWachstumFuer(naechste, "md-1")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleMarketingWachstum(spielstand());
    process.env.OLY_MARKETING_WACHSTUM = "alt";
    const mitRueckweg = stempleMarketingWachstum({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(marketingWachstumFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(marketingWachstumFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Faktor: Marketing waechst wie die Loehne, Tickets nicht; Rueckweg nimmt ihn weg", () => {
    const gs = stempleMarketingWachstum(stempleLohnWachstumNeuesSpiel(stempleGeldRestNeuesSpiel(spielstand())));
    const spaeter = stempleMarketingWachstum(
      stempleLohnWachstumSaisonwechsel({ ...gs, season: { id: "season-11", matchdayIds: ["md-1"] }, seasonState: { ...gs.seasonState, seasonId: "season-11", geldRest: { seasonId: "season-11", wechsel: [{ ab: null, format: "neu" }] } } } as never),
    );
    expect(fanEinnahmenFaktorFuer(spaeter, "marketing")).toBeCloseTo(Math.pow(1.015, 10), 3);
    expect(fanEinnahmenFaktorFuer(spaeter, "arena")).toBe(1);
    process.env.OLY_MARKETING_WACHSTUM = "alt-sofort";
    expect(fanEinnahmenFaktorFuer(spaeter, "marketing")).toBe(1);
  });
});
