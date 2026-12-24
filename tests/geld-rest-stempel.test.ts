import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { geldRestFuer, geldRestSchalter, stempleGeldRest, stempleGeldRestNeuesSpiel, stempleGeldRestSaisonwechsel } from "@/lib/resolve/geld-rest";

const ENV = ["OLY_GELD_REST", "NEXT_PUBLIC_OLY_GELD_REST"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(gewertet: string[] = [], saison = 1) {
  const id = `season-${saison}`;
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id, matchdayIds: ["md-1", "md-2", "md-3"] },
    seasonState: { seasonId: id, matchdayResults: gewertet.map((matchdayId) => ({ seasonId: id, matchdayId })) },
  } as never;
}
type Stand = ReturnType<typeof spielstand>;
const mitSpieltag = (gs: Stand, ids: string[]) =>
  ({ ...(gs as object), seasonState: { ...(gs as any).seasonState, matchdayResults: ids.map((matchdayId) => ({ seasonId: (gs as any).seasonState.seasonId, matchdayId })) } }) as never as Stand;

describe("geld-rest: Stempel und Rueckweg (Chris 24.12.: neue Spiele ab Saison 1, laufende ab dem naechsten Saisonwechsel)", () => {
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
    expect(geldRestSchalter()).toBe("neu");
    process.env.OLY_GELD_REST = "alt";
    expect(geldRestSchalter()).toBe("alt");
  });

  it("neues Spiel: die Regel gilt ab Saison 1", () => {
    const gs = stempleGeldRestNeuesSpiel(spielstand());
    expect(geldRestFuer(gs, "md-1")).toBe("neu");
    expect(stempleGeldRest(gs)).toBe(gs);
  });

  it("laufender Spielstand ohne Stempel: die ganze Saison bleibt alt, auch ohne gewerteten Spieltag (Chris' Saison 1)", () => {
    const gs = stempleGeldRest(spielstand());
    expect(geldRestFuer(gs, "md-1")).toBe("alt");
    const spaeter = stempleGeldRest(mitSpieltag(gs, ["md-1", "md-2"]));
    expect(geldRestFuer(spaeter, "md-3")).toBe("alt");
    expect(geldRestFuer(spielstand(), "md-1")).toBe("alt");
  });

  it("der Saisonwechsel stellt um", () => {
    const alt = stempleGeldRest(spielstand([], 1));
    const naechste = { ...(spielstand([], 2) as object), seasonState: { ...(spielstand([], 2) as any).seasonState, geldRest: (alt as any).seasonState.geldRest } } as never as Stand;
    expect(geldRestFuer(naechste)).toBe("alt"); // Stempel der Vorsaison zaehlt nicht
    expect(geldRestFuer(stempleGeldRestSaisonwechsel(naechste))).toBe("neu");
    expect(geldRestFuer(stempleGeldRest(naechste))).toBe("neu"); // auch beim Laden
  });

  it("Rueckweg: alt wirkt ab dem naechsten gewerteten Spieltag, zurueck auf neu erst im naechsten Saisonwechsel", () => {
    const gs = stempleGeldRestNeuesSpiel(spielstand());
    process.env.OLY_GELD_REST = "alt";
    const zurueck = stempleGeldRest(mitSpieltag(gs, ["md-1"]));
    expect(geldRestFuer(zurueck, "md-1")).toBe("neu");
    expect(geldRestFuer(zurueck, "md-2")).toBe("alt");
    delete process.env.OLY_GELD_REST;
    expect(geldRestFuer(stempleGeldRest(zurueck), "md-2")).toBe("alt");
  });

  it("Notbremse alt-sofort wirkt auf jeden Stand", () => {
    const gs = stempleGeldRestNeuesSpiel(spielstand());
    process.env.OLY_GELD_REST = "alt-sofort";
    expect(geldRestFuer(gs, "md-1")).toBe("alt");
  });
});
