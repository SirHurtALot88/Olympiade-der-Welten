import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { verhandlungInteressenFuer, verhandlungInteressenSchalter, stempleVerhandlungInteressen, stempleVerhandlungInteressenNeuesSpiel } from "@/lib/resolve/verhandlung-interessen";

const ENV = ["OLY_VERHANDLUNG_INTERESSEN", "NEXT_PUBLIC_OLY_VERHANDLUNG_INTERESSEN"] as const;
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

describe("verhandlungInteressen: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(verhandlungInteressenSchalter()).toBe("neu");
    process.env.OLY_VERHANDLUNG_INTERESSEN = "alt";
    expect(verhandlungInteressenSchalter()).toBe("alt");
    process.env.OLY_VERHANDLUNG_INTERESSEN = "alt-sofort";
    expect(verhandlungInteressenSchalter()).toBe("alt");
    process.env.OLY_VERHANDLUNG_INTERESSEN = "irgendwas";
    expect(verhandlungInteressenSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleVerhandlungInteressenNeuesSpiel(spielstand());
    expect(gs.seasonState.verhandlungInteressen).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleVerhandlungInteressenNeuesSpiel(gs)).toBe(gs);
    expect(stempleVerhandlungInteressen(gs)).toBe(gs);
    expect(verhandlungInteressenFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_VERHANDLUNG_INTERESSEN = "alt";
    const gs = stempleVerhandlungInteressenNeuesSpiel(spielstand());
    expect(verhandlungInteressenFuer(gs)).toBe("alt");
    delete process.env.OLY_VERHANDLUNG_INTERESSEN;
    const spaeter = stempleVerhandlungInteressen(spielstand([], 2, { verhandlungInteressen: gs.seasonState.verhandlungInteressen }));
    expect(verhandlungInteressenFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.verhandlungInteressen?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(verhandlungInteressenFuer(gs)).toBe("alt");
      const gestempelt = stempleVerhandlungInteressen(gs);
      expect(verhandlungInteressenFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(verhandlungInteressenFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.verhandlungInteressen?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleVerhandlungInteressenNeuesSpiel(spielstand());
    const s2 = stempleVerhandlungInteressen(spielstand([], 2, { verhandlungInteressen: s1.seasonState.verhandlungInteressen }));
    expect(s2.seasonState.verhandlungInteressen).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(verhandlungInteressenFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleVerhandlungInteressenNeuesSpiel(spielstand());
    process.env.OLY_VERHANDLUNG_INTERESSEN = "alt";
    const zurueck = stempleVerhandlungInteressen({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(verhandlungInteressenFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(verhandlungInteressenFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.verhandlungInteressen?.ursprung).toBe("neu");
    delete process.env.OLY_VERHANDLUNG_INTERESSEN;
    const wieder = stempleVerhandlungInteressen({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(verhandlungInteressenFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(verhandlungInteressenFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleVerhandlungInteressen(leer)).toBe(leer);
    expect(stempleVerhandlungInteressenNeuesSpiel(leer)).toBe(leer);
  });
});
