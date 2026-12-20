import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { auslandNiveauFuer, auslandNiveauSchalter, stempleAuslandNiveau } from "@/lib/resolve/ausland-niveau";

const ENV = ["OLY_AUSLAND_NIVEAU", "NEXT_PUBLIC_OLY_AUSLAND_NIVEAU"] as const;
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

describe("ausland-niveau: Stempel und Rueckweg", () => {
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
    expect(auslandNiveauSchalter()).toBe("neu");
    process.env.OLY_AUSLAND_NIVEAU = "alt";
    expect(auslandNiveauSchalter()).toBe("alt");
    process.env.OLY_AUSLAND_NIVEAU = "irgendwas";
    expect(auslandNiveauSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleAuslandNiveau(spielstand());
    expect(gs.seasonState.auslandNiveau).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleAuslandNiveau(gs)).toBe(gs);
  });

  it("laufender Spielstand: die Saison rechnet alt zu Ende, neu gilt erst ab dem Saisonwechsel", () => {
    const gs = stempleAuslandNiveau(spielstand(["md-1"]));
    expect(auslandNiveauFuer(gs, "md-1")).toBe("alt");
    expect(auslandNiveauFuer(gs, "md-2")).toBe("alt");
    const naechsteSaison = stempleAuslandNiveau({ ...gs, season: { id: "season-2", matchdayIds: ["md-1"] }, seasonState: { seasonId: "season-2", matchdayResults: [] } } as never);
    expect(auslandNiveauFuer(naechsteSaison, "md-1")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleAuslandNiveau(spielstand());
    process.env.OLY_AUSLAND_NIVEAU = "alt";
    const mitRueckweg = stempleAuslandNiveau({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(auslandNiveauFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(auslandNiveauFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand: Regel gilt dort nie (alt)", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(auslandNiveauFuer(stempleAuslandNiveau(gs), "md-1")).toBe("alt");
  });
});
