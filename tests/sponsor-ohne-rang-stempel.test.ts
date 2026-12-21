import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { sponsorOhneRangFuer, sponsorOhneRangSchalter, stempleSponsorOhneRang, stempleSponsorOhneRangNeuesSpiel } from "@/lib/resolve/sponsor-ohne-rang";

const ENV = ["OLY_SPONSOR_OHNE_RANG", "NEXT_PUBLIC_OLY_SPONSOR_OHNE_RANG"] as const;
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

describe("sponsorOhneRang: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(sponsorOhneRangSchalter()).toBe("neu");
    process.env.OLY_SPONSOR_OHNE_RANG = "alt";
    expect(sponsorOhneRangSchalter()).toBe("alt");
    process.env.OLY_SPONSOR_OHNE_RANG = "alt-sofort";
    expect(sponsorOhneRangSchalter()).toBe("alt");
    process.env.OLY_SPONSOR_OHNE_RANG = "irgendwas";
    expect(sponsorOhneRangSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleSponsorOhneRangNeuesSpiel(spielstand());
    expect(gs.seasonState.sponsorOhneRang).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleSponsorOhneRangNeuesSpiel(gs)).toBe(gs);
    expect(stempleSponsorOhneRang(gs)).toBe(gs);
    expect(sponsorOhneRangFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_SPONSOR_OHNE_RANG = "alt";
    const gs = stempleSponsorOhneRangNeuesSpiel(spielstand());
    expect(sponsorOhneRangFuer(gs)).toBe("alt");
    delete process.env.OLY_SPONSOR_OHNE_RANG;
    const spaeter = stempleSponsorOhneRang(spielstand([], 2, { sponsorOhneRang: gs.seasonState.sponsorOhneRang }));
    expect(sponsorOhneRangFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.sponsorOhneRang?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(sponsorOhneRangFuer(gs)).toBe("alt");
      const gestempelt = stempleSponsorOhneRang(gs);
      expect(sponsorOhneRangFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(sponsorOhneRangFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.sponsorOhneRang?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleSponsorOhneRangNeuesSpiel(spielstand());
    const s2 = stempleSponsorOhneRang(spielstand([], 2, { sponsorOhneRang: s1.seasonState.sponsorOhneRang }));
    expect(s2.seasonState.sponsorOhneRang).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(sponsorOhneRangFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleSponsorOhneRangNeuesSpiel(spielstand());
    process.env.OLY_SPONSOR_OHNE_RANG = "alt";
    const zurueck = stempleSponsorOhneRang({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(sponsorOhneRangFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(sponsorOhneRangFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.sponsorOhneRang?.ursprung).toBe("neu");
    delete process.env.OLY_SPONSOR_OHNE_RANG;
    const wieder = stempleSponsorOhneRang({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(sponsorOhneRangFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(sponsorOhneRangFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleSponsorOhneRang(leer)).toBe(leer);
    expect(stempleSponsorOhneRangNeuesSpiel(leer)).toBe(leer);
  });
});
