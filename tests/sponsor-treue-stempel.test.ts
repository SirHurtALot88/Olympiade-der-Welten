import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { sponsorTreueFuer, sponsorTreueSchalter, stempleSponsorTreue, stempleSponsorTreueNeuesSpiel } from "@/lib/resolve/sponsor-treue";

const ENV = ["OLY_SPONSOR_TREUE", "NEXT_PUBLIC_OLY_SPONSOR_TREUE"] as const;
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

describe("sponsorTreue: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(sponsorTreueSchalter()).toBe("neu");
    process.env.OLY_SPONSOR_TREUE = "alt";
    expect(sponsorTreueSchalter()).toBe("alt");
    process.env.OLY_SPONSOR_TREUE = "alt-sofort";
    expect(sponsorTreueSchalter()).toBe("alt");
    process.env.OLY_SPONSOR_TREUE = "irgendwas";
    expect(sponsorTreueSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleSponsorTreueNeuesSpiel(spielstand());
    expect(gs.seasonState.sponsorTreue).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleSponsorTreueNeuesSpiel(gs)).toBe(gs);
    expect(stempleSponsorTreue(gs)).toBe(gs);
    expect(sponsorTreueFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_SPONSOR_TREUE = "alt";
    const gs = stempleSponsorTreueNeuesSpiel(spielstand());
    expect(sponsorTreueFuer(gs)).toBe("alt");
    delete process.env.OLY_SPONSOR_TREUE;
    const spaeter = stempleSponsorTreue(spielstand([], 2, { sponsorTreue: gs.seasonState.sponsorTreue }));
    expect(sponsorTreueFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.sponsorTreue?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(sponsorTreueFuer(gs)).toBe("alt");
      const gestempelt = stempleSponsorTreue(gs);
      expect(sponsorTreueFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(sponsorTreueFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.sponsorTreue?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleSponsorTreueNeuesSpiel(spielstand());
    const s2 = stempleSponsorTreue(spielstand([], 2, { sponsorTreue: s1.seasonState.sponsorTreue }));
    expect(s2.seasonState.sponsorTreue).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(sponsorTreueFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleSponsorTreueNeuesSpiel(spielstand());
    process.env.OLY_SPONSOR_TREUE = "alt";
    const zurueck = stempleSponsorTreue({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(sponsorTreueFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(sponsorTreueFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.sponsorTreue?.ursprung).toBe("neu");
    delete process.env.OLY_SPONSOR_TREUE;
    const wieder = stempleSponsorTreue({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(sponsorTreueFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(sponsorTreueFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleSponsorTreue(leer)).toBe(leer);
    expect(stempleSponsorTreueNeuesSpiel(leer)).toBe(leer);
  });
});
