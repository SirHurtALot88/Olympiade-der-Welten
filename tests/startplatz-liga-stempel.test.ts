import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { startplatzLigaFuer, startplatzLigaSchalter, stempleStartplatzLiga, stempleStartplatzLigaNeuesSpiel } from "@/lib/resolve/startplatz-liga";

const ENV = ["OLY_STARTPLATZ_LIGA", "NEXT_PUBLIC_OLY_STARTPLATZ_LIGA"] as const;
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

describe("startplatzLiga: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(startplatzLigaSchalter()).toBe("neu");
    process.env.OLY_STARTPLATZ_LIGA = "alt";
    expect(startplatzLigaSchalter()).toBe("alt");
    process.env.OLY_STARTPLATZ_LIGA = "alt-sofort";
    expect(startplatzLigaSchalter()).toBe("alt");
    process.env.OLY_STARTPLATZ_LIGA = "irgendwas";
    expect(startplatzLigaSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleStartplatzLigaNeuesSpiel(spielstand());
    expect(gs.seasonState.startplatzLiga).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleStartplatzLigaNeuesSpiel(gs)).toBe(gs);
    expect(stempleStartplatzLiga(gs)).toBe(gs);
    expect(startplatzLigaFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_STARTPLATZ_LIGA = "alt";
    const gs = stempleStartplatzLigaNeuesSpiel(spielstand());
    expect(startplatzLigaFuer(gs)).toBe("alt");
    delete process.env.OLY_STARTPLATZ_LIGA;
    const spaeter = stempleStartplatzLiga(spielstand([], 2, { startplatzLiga: gs.seasonState.startplatzLiga }));
    expect(startplatzLigaFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.startplatzLiga?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(startplatzLigaFuer(gs)).toBe("alt");
      const gestempelt = stempleStartplatzLiga(gs);
      expect(startplatzLigaFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(startplatzLigaFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.startplatzLiga?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleStartplatzLigaNeuesSpiel(spielstand());
    const s2 = stempleStartplatzLiga(spielstand([], 2, { startplatzLiga: s1.seasonState.startplatzLiga }));
    expect(s2.seasonState.startplatzLiga).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(startplatzLigaFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleStartplatzLigaNeuesSpiel(spielstand());
    process.env.OLY_STARTPLATZ_LIGA = "alt";
    const zurueck = stempleStartplatzLiga({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(startplatzLigaFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(startplatzLigaFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.startplatzLiga?.ursprung).toBe("neu");
    delete process.env.OLY_STARTPLATZ_LIGA;
    const wieder = stempleStartplatzLiga({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(startplatzLigaFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(startplatzLigaFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleStartplatzLiga(leer)).toBe(leer);
    expect(stempleStartplatzLigaNeuesSpiel(leer)).toBe(leer);
  });
});
