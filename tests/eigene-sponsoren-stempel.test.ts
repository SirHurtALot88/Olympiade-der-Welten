import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { eigeneSponsorenFuer, eigeneSponsorenSchalter, stempleEigeneSponsoren, stempleEigeneSponsorenNeuesSpiel } from "@/lib/resolve/eigene-sponsoren";

const ENV = ["OLY_EIGENE_SPONSOREN", "NEXT_PUBLIC_OLY_EIGENE_SPONSOREN"] as const;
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

describe("eigeneSponsoren: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(eigeneSponsorenSchalter()).toBe("neu");
    process.env.OLY_EIGENE_SPONSOREN = "alt";
    expect(eigeneSponsorenSchalter()).toBe("alt");
    process.env.OLY_EIGENE_SPONSOREN = "alt-sofort";
    expect(eigeneSponsorenSchalter()).toBe("alt");
    process.env.OLY_EIGENE_SPONSOREN = "irgendwas";
    expect(eigeneSponsorenSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleEigeneSponsorenNeuesSpiel(spielstand());
    expect(gs.seasonState.eigeneSponsoren).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleEigeneSponsorenNeuesSpiel(gs)).toBe(gs);
    expect(stempleEigeneSponsoren(gs)).toBe(gs);
    expect(eigeneSponsorenFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_EIGENE_SPONSOREN = "alt";
    const gs = stempleEigeneSponsorenNeuesSpiel(spielstand());
    expect(eigeneSponsorenFuer(gs)).toBe("alt");
    delete process.env.OLY_EIGENE_SPONSOREN;
    const spaeter = stempleEigeneSponsoren(spielstand([], 2, { eigeneSponsoren: gs.seasonState.eigeneSponsoren }));
    expect(eigeneSponsorenFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.eigeneSponsoren?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(eigeneSponsorenFuer(gs)).toBe("alt");
      const gestempelt = stempleEigeneSponsoren(gs);
      expect(eigeneSponsorenFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(eigeneSponsorenFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.eigeneSponsoren?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleEigeneSponsorenNeuesSpiel(spielstand());
    const s2 = stempleEigeneSponsoren(spielstand([], 2, { eigeneSponsoren: s1.seasonState.eigeneSponsoren }));
    expect(s2.seasonState.eigeneSponsoren).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(eigeneSponsorenFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleEigeneSponsorenNeuesSpiel(spielstand());
    process.env.OLY_EIGENE_SPONSOREN = "alt";
    const zurueck = stempleEigeneSponsoren({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(eigeneSponsorenFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(eigeneSponsorenFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.eigeneSponsoren?.ursprung).toBe("neu");
    delete process.env.OLY_EIGENE_SPONSOREN;
    const wieder = stempleEigeneSponsoren({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(eigeneSponsorenFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(eigeneSponsorenFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleEigeneSponsoren(leer)).toBe(leer);
    expect(stempleEigeneSponsorenNeuesSpiel(leer)).toBe(leer);
  });
});
