import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { angebotsTischFuer, angebotsTischSchalter, stempleAngebotsTisch, stempleAngebotsTischNeuesSpiel } from "@/lib/resolve/angebots-tisch";

const ENV = ["OLY_ANGEBOTS_TISCH", "NEXT_PUBLIC_OLY_ANGEBOTS_TISCH"] as const;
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

describe("angebotsTisch: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(angebotsTischSchalter()).toBe("neu");
    process.env.OLY_ANGEBOTS_TISCH = "alt";
    expect(angebotsTischSchalter()).toBe("alt");
    process.env.OLY_ANGEBOTS_TISCH = "alt-sofort";
    expect(angebotsTischSchalter()).toBe("alt");
    process.env.OLY_ANGEBOTS_TISCH = "irgendwas";
    expect(angebotsTischSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleAngebotsTischNeuesSpiel(spielstand());
    expect(gs.seasonState.angebotsTisch).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleAngebotsTischNeuesSpiel(gs)).toBe(gs);
    expect(stempleAngebotsTisch(gs)).toBe(gs);
    expect(angebotsTischFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_ANGEBOTS_TISCH = "alt";
    const gs = stempleAngebotsTischNeuesSpiel(spielstand());
    expect(angebotsTischFuer(gs)).toBe("alt");
    delete process.env.OLY_ANGEBOTS_TISCH;
    const spaeter = stempleAngebotsTisch(spielstand([], 2, { angebotsTisch: gs.seasonState.angebotsTisch }));
    expect(angebotsTischFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.angebotsTisch?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(angebotsTischFuer(gs)).toBe("alt");
      const gestempelt = stempleAngebotsTisch(gs);
      expect(angebotsTischFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(angebotsTischFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.angebotsTisch?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleAngebotsTischNeuesSpiel(spielstand());
    const s2 = stempleAngebotsTisch(spielstand([], 2, { angebotsTisch: s1.seasonState.angebotsTisch }));
    expect(s2.seasonState.angebotsTisch).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(angebotsTischFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleAngebotsTischNeuesSpiel(spielstand());
    process.env.OLY_ANGEBOTS_TISCH = "alt";
    const zurueck = stempleAngebotsTisch({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(angebotsTischFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(angebotsTischFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.angebotsTisch?.ursprung).toBe("neu");
    delete process.env.OLY_ANGEBOTS_TISCH;
    const wieder = stempleAngebotsTisch({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(angebotsTischFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(angebotsTischFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleAngebotsTisch(leer)).toBe(leer);
    expect(stempleAngebotsTischNeuesSpiel(leer)).toBe(leer);
  });
});
