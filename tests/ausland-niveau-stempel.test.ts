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

  it("Schalter: leer = alt (Zielband entfernt), neu/an = Rueckweg, alles andere alt", () => {
    expect(auslandNiveauSchalter()).toBe("alt");
    process.env.OLY_AUSLAND_NIVEAU = "neu";
    expect(auslandNiveauSchalter()).toBe("neu");
    process.env.OLY_AUSLAND_NIVEAU = "irgendwas";
    expect(auslandNiveauSchalter()).toBe("alt");
  });

  it("neues Spiel: Stempel alt ab Saisonbeginn, idempotent", () => {
    const gs = stempleAuslandNiveau(spielstand());
    expect(gs.seasonState.auslandNiveau).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "alt" }] });
    expect(stempleAuslandNiveau(gs)).toBe(gs);
  });

  it("Rueckweg: Schalter neu gibt einem neuen Spiel das Zielband ab dem Saisonbeginn", () => {
    process.env.OLY_AUSLAND_NIVEAU = "neu";
    const gs = stempleAuslandNiveau(spielstand());
    expect(auslandNiveauFuer(gs, "md-1")).toBe("neu");
  });

  it("nur neue Spiele: ein altes neu-Spiel behaelt neu, auch ueber den Saisonwechsel, solange kein Wort gesetzt ist", () => {
    const alt = { ...(spielstand() as object) } as never as { seasonState: Record<string, unknown> };
    alt.seasonState = { ...alt.seasonState, auslandNiveau: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] } };
    const gs = stempleAuslandNiveau(alt as never) as never as { seasonState: { auslandNiveau: unknown } };
    expect(auslandNiveauFuer(gs as never, "md-1")).toBe("neu");
    const naechsteSaison = stempleAuslandNiveau({ ...(gs as object), season: { id: "season-2", matchdayIds: ["md-1"] }, seasonState: { seasonId: "season-2", matchdayResults: [], auslandNiveau: gs.seasonState.auslandNiveau } } as never);
    expect(auslandNiveauFuer(naechsteSaison, "md-1")).toBe("neu");
  });

  it("Notbremse: ausdrueckliches alt schaltet ein altes neu-Spiel ab dem naechsten gewerteten Spieltag ab, Gebuchtes bleibt", () => {
    process.env.OLY_AUSLAND_NIVEAU = "neu";
    const gs = stempleAuslandNiveau(spielstand());
    process.env.OLY_AUSLAND_NIVEAU = "alt";
    const mitRueckweg = stempleAuslandNiveau({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(auslandNiveauFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(auslandNiveauFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Spielstand ohne Stempel (alt geladen): rechnet alt, nie der nackte Schalter-Standard neu", () => {
    expect(auslandNiveauFuer(spielstand(["md-1"]), "md-2")).toBe("alt");
  });

  it("Manager-Spielstand: Regel gilt dort nie (alt)", () => {
    process.env.OLY_AUSLAND_NIVEAU = "neu";
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(auslandNiveauFuer(stempleAuslandNiveau(gs), "md-1")).toBe("alt");
  });
});
