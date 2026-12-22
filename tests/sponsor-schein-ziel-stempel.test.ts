import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { sponsorScheinZielFuer, sponsorScheinZielSchalter, stempleSponsorScheinZiel, stempleSponsorScheinZielNeuesSpiel } from "@/lib/resolve/sponsor-schein-ziel";

const ENV = ["OLY_SPONSOR_SCHEIN_ZIEL", "NEXT_PUBLIC_OLY_SPONSOR_SCHEIN_ZIEL"] as const;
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

describe("sponsorScheinZiel: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(sponsorScheinZielSchalter()).toBe("neu");
    process.env.OLY_SPONSOR_SCHEIN_ZIEL = "alt";
    expect(sponsorScheinZielSchalter()).toBe("alt");
    process.env.OLY_SPONSOR_SCHEIN_ZIEL = "alt-sofort";
    expect(sponsorScheinZielSchalter()).toBe("alt");
    process.env.OLY_SPONSOR_SCHEIN_ZIEL = "irgendwas";
    expect(sponsorScheinZielSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleSponsorScheinZielNeuesSpiel(spielstand());
    expect(gs.seasonState.sponsorScheinZiel).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleSponsorScheinZielNeuesSpiel(gs)).toBe(gs);
    expect(stempleSponsorScheinZiel(gs)).toBe(gs);
    expect(sponsorScheinZielFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_SPONSOR_SCHEIN_ZIEL = "alt";
    const gs = stempleSponsorScheinZielNeuesSpiel(spielstand());
    expect(sponsorScheinZielFuer(gs)).toBe("alt");
    delete process.env.OLY_SPONSOR_SCHEIN_ZIEL;
    const spaeter = stempleSponsorScheinZiel(spielstand([], 2, { sponsorScheinZiel: gs.seasonState.sponsorScheinZiel }));
    expect(sponsorScheinZielFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.sponsorScheinZiel?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(sponsorScheinZielFuer(gs)).toBe("alt");
      const gestempelt = stempleSponsorScheinZiel(gs);
      expect(sponsorScheinZielFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(sponsorScheinZielFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.sponsorScheinZiel?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleSponsorScheinZielNeuesSpiel(spielstand());
    const s2 = stempleSponsorScheinZiel(spielstand([], 2, { sponsorScheinZiel: s1.seasonState.sponsorScheinZiel }));
    expect(s2.seasonState.sponsorScheinZiel).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(sponsorScheinZielFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleSponsorScheinZielNeuesSpiel(spielstand());
    process.env.OLY_SPONSOR_SCHEIN_ZIEL = "alt";
    const zurueck = stempleSponsorScheinZiel({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(sponsorScheinZielFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(sponsorScheinZielFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.sponsorScheinZiel?.ursprung).toBe("neu");
    delete process.env.OLY_SPONSOR_SCHEIN_ZIEL;
    const wieder = stempleSponsorScheinZiel({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(sponsorScheinZielFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(sponsorScheinZielFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleSponsorScheinZiel(leer)).toBe(leer);
    expect(stempleSponsorScheinZielNeuesSpiel(leer)).toBe(leer);
  });
});
