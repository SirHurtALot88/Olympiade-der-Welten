import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { lohnKlassenFuer, lohnKlassenSchalter, stempleLohnKlassen, stempleLohnKlassenNeuesSpiel } from "@/lib/resolve/lohn-klassen";

const ENV = ["OLY_LOHN_KLASSEN", "NEXT_PUBLIC_OLY_LOHN_KLASSEN"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(gewertet: string[] = [], saison = 1, rest: Record<string, unknown> = {}) {
  const id = `season-${saison}`;
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id, matchdayIds: [`${id}-md-1`, `${id}-md-2`, `${id}-md-3`] },
    seasonState: {
      seasonId: id,
      matchdayResults: gewertet.map((matchdayId) => ({ seasonId: id, matchdayId })),
      ...rest,
    },
  } as never;
}

describe("lohnKlassen: Stempel, nur neue Spiele, Rueckweg", () => {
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

  it("Schalter: leer = neu, alt/aus/alt-sofort = alt", () => {
    expect(lohnKlassenSchalter()).toBe("neu");
    process.env.OLY_LOHN_KLASSEN = "alt";
    expect(lohnKlassenSchalter()).toBe("alt");
    process.env.OLY_LOHN_KLASSEN = "alt-sofort";
    expect(lohnKlassenSchalter()).toBe("alt");
    process.env.OLY_LOHN_KLASSEN = "irgendwas";
    expect(lohnKlassenSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleLohnKlassenNeuesSpiel(spielstand());
    expect(gs.seasonState.lohnKlassen).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleLohnKlassenNeuesSpiel(gs)).toBe(gs);
    expect(stempleLohnKlassen(gs)).toBe(gs);
    expect(lohnKlassenFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_LOHN_KLASSEN = "alt";
    const gs = stempleLohnKlassenNeuesSpiel(spielstand());
    expect(lohnKlassenFuer(gs)).toBe("alt");
    delete process.env.OLY_LOHN_KLASSEN;
    const spaeter = stempleLohnKlassen(spielstand([], 2, { lohnKlassen: gs.seasonState.lohnKlassen }));
    expect(lohnKlassenFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.lohnKlassen?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(lohnKlassenFuer(gs)).toBe("alt");
      const gestempelt = stempleLohnKlassen(gs);
      expect(lohnKlassenFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(lohnKlassenFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.lohnKlassen?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleLohnKlassenNeuesSpiel(spielstand());
    const s2 = stempleLohnKlassen(spielstand([], 2, { lohnKlassen: s1.seasonState.lohnKlassen }));
    expect(s2.seasonState.lohnKlassen).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(lohnKlassenFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleLohnKlassenNeuesSpiel(spielstand());
    process.env.OLY_LOHN_KLASSEN = "alt";
    const zurueck = stempleLohnKlassen({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(lohnKlassenFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(lohnKlassenFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.lohnKlassen?.ursprung).toBe("neu");
    delete process.env.OLY_LOHN_KLASSEN;
    const wieder = stempleLohnKlassen({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(lohnKlassenFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(lohnKlassenFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleLohnKlassen(leer)).toBe(leer);
    expect(stempleLohnKlassenNeuesSpiel(leer)).toBe(leer);
  });
});
