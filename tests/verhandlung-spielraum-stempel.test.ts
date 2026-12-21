import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { verhandlungSpielraumFuer, verhandlungSpielraumSchalter, stempleVerhandlungSpielraum, stempleVerhandlungSpielraumNeuesSpiel } from "@/lib/resolve/verhandlung-spielraum";

const ENV = ["OLY_VERHANDLUNG_SPIELRAUM", "NEXT_PUBLIC_OLY_VERHANDLUNG_SPIELRAUM"] as const;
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

describe("verhandlungSpielraum: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(verhandlungSpielraumSchalter()).toBe("neu");
    process.env.OLY_VERHANDLUNG_SPIELRAUM = "alt";
    expect(verhandlungSpielraumSchalter()).toBe("alt");
    process.env.OLY_VERHANDLUNG_SPIELRAUM = "alt-sofort";
    expect(verhandlungSpielraumSchalter()).toBe("alt");
    process.env.OLY_VERHANDLUNG_SPIELRAUM = "irgendwas";
    expect(verhandlungSpielraumSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleVerhandlungSpielraumNeuesSpiel(spielstand());
    expect(gs.seasonState.verhandlungSpielraum).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleVerhandlungSpielraumNeuesSpiel(gs)).toBe(gs);
    expect(stempleVerhandlungSpielraum(gs)).toBe(gs);
    expect(verhandlungSpielraumFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_VERHANDLUNG_SPIELRAUM = "alt";
    const gs = stempleVerhandlungSpielraumNeuesSpiel(spielstand());
    expect(verhandlungSpielraumFuer(gs)).toBe("alt");
    delete process.env.OLY_VERHANDLUNG_SPIELRAUM;
    const spaeter = stempleVerhandlungSpielraum(spielstand([], 2, { verhandlungSpielraum: gs.seasonState.verhandlungSpielraum }));
    expect(verhandlungSpielraumFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.verhandlungSpielraum?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(verhandlungSpielraumFuer(gs)).toBe("alt");
      const gestempelt = stempleVerhandlungSpielraum(gs);
      expect(verhandlungSpielraumFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(verhandlungSpielraumFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.verhandlungSpielraum?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleVerhandlungSpielraumNeuesSpiel(spielstand());
    const s2 = stempleVerhandlungSpielraum(spielstand([], 2, { verhandlungSpielraum: s1.seasonState.verhandlungSpielraum }));
    expect(s2.seasonState.verhandlungSpielraum).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(verhandlungSpielraumFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleVerhandlungSpielraumNeuesSpiel(spielstand());
    process.env.OLY_VERHANDLUNG_SPIELRAUM = "alt";
    const zurueck = stempleVerhandlungSpielraum({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(verhandlungSpielraumFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(verhandlungSpielraumFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.verhandlungSpielraum?.ursprung).toBe("neu");
    delete process.env.OLY_VERHANDLUNG_SPIELRAUM;
    const wieder = stempleVerhandlungSpielraum({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(verhandlungSpielraumFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(verhandlungSpielraumFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleVerhandlungSpielraum(leer)).toBe(leer);
    expect(stempleVerhandlungSpielraumNeuesSpiel(leer)).toBe(leer);
  });
});
