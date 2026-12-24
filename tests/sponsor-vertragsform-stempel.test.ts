import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { sponsorVertragsformFuer, sponsorVertragsformSchalter, stempleSponsorVertragsform, stempleSponsorVertragsformNeuesSpiel } from "@/lib/resolve/sponsor-vertragsform";

const ENV = ["OLY_SPONSOR_VERTRAGSFORM", "NEXT_PUBLIC_OLY_SPONSOR_VERTRAGSFORM"] as const;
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

describe("sponsorVertragsform: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(sponsorVertragsformSchalter()).toBe("neu");
    process.env.OLY_SPONSOR_VERTRAGSFORM = "alt";
    expect(sponsorVertragsformSchalter()).toBe("alt");
    process.env.OLY_SPONSOR_VERTRAGSFORM = "alt-sofort";
    expect(sponsorVertragsformSchalter()).toBe("alt");
    process.env.OLY_SPONSOR_VERTRAGSFORM = "irgendwas";
    expect(sponsorVertragsformSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleSponsorVertragsformNeuesSpiel(spielstand());
    expect(gs.seasonState.sponsorVertragsform).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleSponsorVertragsformNeuesSpiel(gs)).toBe(gs);
    expect(stempleSponsorVertragsform(gs)).toBe(gs);
    expect(sponsorVertragsformFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_SPONSOR_VERTRAGSFORM = "alt";
    const gs = stempleSponsorVertragsformNeuesSpiel(spielstand());
    expect(sponsorVertragsformFuer(gs)).toBe("alt");
    delete process.env.OLY_SPONSOR_VERTRAGSFORM;
    const spaeter = stempleSponsorVertragsform(spielstand([], 2, { sponsorVertragsform: gs.seasonState.sponsorVertragsform }));
    expect(sponsorVertragsformFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.sponsorVertragsform?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(sponsorVertragsformFuer(gs)).toBe("alt");
      const gestempelt = stempleSponsorVertragsform(gs);
      expect(sponsorVertragsformFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(sponsorVertragsformFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.sponsorVertragsform?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleSponsorVertragsformNeuesSpiel(spielstand());
    const s2 = stempleSponsorVertragsform(spielstand([], 2, { sponsorVertragsform: s1.seasonState.sponsorVertragsform }));
    expect(s2.seasonState.sponsorVertragsform).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(sponsorVertragsformFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleSponsorVertragsformNeuesSpiel(spielstand());
    process.env.OLY_SPONSOR_VERTRAGSFORM = "alt";
    const zurueck = stempleSponsorVertragsform({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(sponsorVertragsformFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(sponsorVertragsformFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.sponsorVertragsform?.ursprung).toBe("neu");
    delete process.env.OLY_SPONSOR_VERTRAGSFORM;
    const wieder = stempleSponsorVertragsform({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(sponsorVertragsformFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(sponsorVertragsformFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleSponsorVertragsform(leer)).toBe(leer);
    expect(stempleSponsorVertragsformNeuesSpiel(leer)).toBe(leer);
  });
});
