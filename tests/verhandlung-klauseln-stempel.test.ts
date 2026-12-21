import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { verhandlungKlauselnFuer, verhandlungKlauselnSchalter, stempleVerhandlungKlauseln, stempleVerhandlungKlauselnNeuesSpiel } from "@/lib/resolve/verhandlung-klauseln";

const ENV = ["OLY_VERHANDLUNG_KLAUSELN", "NEXT_PUBLIC_OLY_VERHANDLUNG_KLAUSELN"] as const;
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

describe("verhandlungKlauseln: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(verhandlungKlauselnSchalter()).toBe("neu");
    process.env.OLY_VERHANDLUNG_KLAUSELN = "alt";
    expect(verhandlungKlauselnSchalter()).toBe("alt");
    process.env.OLY_VERHANDLUNG_KLAUSELN = "alt-sofort";
    expect(verhandlungKlauselnSchalter()).toBe("alt");
    process.env.OLY_VERHANDLUNG_KLAUSELN = "irgendwas";
    expect(verhandlungKlauselnSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleVerhandlungKlauselnNeuesSpiel(spielstand());
    expect(gs.seasonState.verhandlungKlauseln).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleVerhandlungKlauselnNeuesSpiel(gs)).toBe(gs);
    expect(stempleVerhandlungKlauseln(gs)).toBe(gs);
    expect(verhandlungKlauselnFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_VERHANDLUNG_KLAUSELN = "alt";
    const gs = stempleVerhandlungKlauselnNeuesSpiel(spielstand());
    expect(verhandlungKlauselnFuer(gs)).toBe("alt");
    delete process.env.OLY_VERHANDLUNG_KLAUSELN;
    const spaeter = stempleVerhandlungKlauseln(spielstand([], 2, { verhandlungKlauseln: gs.seasonState.verhandlungKlauseln }));
    expect(verhandlungKlauselnFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.verhandlungKlauseln?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(verhandlungKlauselnFuer(gs)).toBe("alt");
      const gestempelt = stempleVerhandlungKlauseln(gs);
      expect(verhandlungKlauselnFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(verhandlungKlauselnFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.verhandlungKlauseln?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleVerhandlungKlauselnNeuesSpiel(spielstand());
    const s2 = stempleVerhandlungKlauseln(spielstand([], 2, { verhandlungKlauseln: s1.seasonState.verhandlungKlauseln }));
    expect(s2.seasonState.verhandlungKlauseln).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(verhandlungKlauselnFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleVerhandlungKlauselnNeuesSpiel(spielstand());
    process.env.OLY_VERHANDLUNG_KLAUSELN = "alt";
    const zurueck = stempleVerhandlungKlauseln({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(verhandlungKlauselnFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(verhandlungKlauselnFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.verhandlungKlauseln?.ursprung).toBe("neu");
    delete process.env.OLY_VERHANDLUNG_KLAUSELN;
    const wieder = stempleVerhandlungKlauseln({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(verhandlungKlauselnFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(verhandlungKlauselnFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleVerhandlungKlauseln(leer)).toBe(leer);
    expect(stempleVerhandlungKlauselnNeuesSpiel(leer)).toBe(leer);
  });
});
