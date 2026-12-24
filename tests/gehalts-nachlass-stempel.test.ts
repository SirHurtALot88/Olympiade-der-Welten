import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { gehaltsNachlassFuer, gehaltsNachlassSchalter, stempleGehaltsNachlass, stempleGehaltsNachlassNeuesSpiel } from "@/lib/resolve/gehalts-nachlass";

const ENV = ["OLY_GEHALTS_NACHLASS", "NEXT_PUBLIC_OLY_GEHALTS_NACHLASS"] as const;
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

describe("gehaltsNachlass: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(gehaltsNachlassSchalter()).toBe("neu");
    process.env.OLY_GEHALTS_NACHLASS = "alt";
    expect(gehaltsNachlassSchalter()).toBe("alt");
    process.env.OLY_GEHALTS_NACHLASS = "alt-sofort";
    expect(gehaltsNachlassSchalter()).toBe("alt");
    process.env.OLY_GEHALTS_NACHLASS = "irgendwas";
    expect(gehaltsNachlassSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleGehaltsNachlassNeuesSpiel(spielstand());
    expect(gs.seasonState.gehaltsNachlass).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleGehaltsNachlassNeuesSpiel(gs)).toBe(gs);
    expect(stempleGehaltsNachlass(gs)).toBe(gs);
    expect(gehaltsNachlassFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_GEHALTS_NACHLASS = "alt";
    const gs = stempleGehaltsNachlassNeuesSpiel(spielstand());
    expect(gehaltsNachlassFuer(gs)).toBe("alt");
    delete process.env.OLY_GEHALTS_NACHLASS;
    const spaeter = stempleGehaltsNachlass(spielstand([], 2, { gehaltsNachlass: gs.seasonState.gehaltsNachlass }));
    expect(gehaltsNachlassFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.gehaltsNachlass?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(gehaltsNachlassFuer(gs)).toBe("alt");
      const gestempelt = stempleGehaltsNachlass(gs);
      expect(gehaltsNachlassFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(gehaltsNachlassFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.gehaltsNachlass?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleGehaltsNachlassNeuesSpiel(spielstand());
    const s2 = stempleGehaltsNachlass(spielstand([], 2, { gehaltsNachlass: s1.seasonState.gehaltsNachlass }));
    expect(s2.seasonState.gehaltsNachlass).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(gehaltsNachlassFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleGehaltsNachlassNeuesSpiel(spielstand());
    process.env.OLY_GEHALTS_NACHLASS = "alt";
    const zurueck = stempleGehaltsNachlass({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(gehaltsNachlassFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(gehaltsNachlassFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.gehaltsNachlass?.ursprung).toBe("neu");
    delete process.env.OLY_GEHALTS_NACHLASS;
    const wieder = stempleGehaltsNachlass({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(gehaltsNachlassFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(gehaltsNachlassFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleGehaltsNachlass(leer)).toBe(leer);
    expect(stempleGehaltsNachlassNeuesSpiel(leer)).toBe(leer);
  });
});
