import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { draftGeldFuer, draftGeldSchalter, stempleDraftGeld, stempleDraftGeldNeuesSpiel } from "@/lib/resolve/draft-geld";

const ENV = ["OLY_DRAFT_GELD", "NEXT_PUBLIC_OLY_DRAFT_GELD"] as const;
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

describe("draftGeld: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(draftGeldSchalter()).toBe("neu");
    process.env.OLY_DRAFT_GELD = "alt";
    expect(draftGeldSchalter()).toBe("alt");
    process.env.OLY_DRAFT_GELD = "alt-sofort";
    expect(draftGeldSchalter()).toBe("alt");
    process.env.OLY_DRAFT_GELD = "irgendwas";
    expect(draftGeldSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleDraftGeldNeuesSpiel(spielstand());
    expect(gs.seasonState.draftGeld).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleDraftGeldNeuesSpiel(gs)).toBe(gs);
    expect(stempleDraftGeld(gs)).toBe(gs);
    expect(draftGeldFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_DRAFT_GELD = "alt";
    const gs = stempleDraftGeldNeuesSpiel(spielstand());
    expect(draftGeldFuer(gs)).toBe("alt");
    delete process.env.OLY_DRAFT_GELD;
    const spaeter = stempleDraftGeld(spielstand([], 2, { draftGeld: gs.seasonState.draftGeld }));
    expect(draftGeldFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.draftGeld?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(draftGeldFuer(gs)).toBe("alt");
      const gestempelt = stempleDraftGeld(gs);
      expect(draftGeldFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(draftGeldFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.draftGeld?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleDraftGeldNeuesSpiel(spielstand());
    const s2 = stempleDraftGeld(spielstand([], 2, { draftGeld: s1.seasonState.draftGeld }));
    expect(s2.seasonState.draftGeld).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(draftGeldFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleDraftGeldNeuesSpiel(spielstand());
    process.env.OLY_DRAFT_GELD = "alt";
    const zurueck = stempleDraftGeld({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(draftGeldFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(draftGeldFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.draftGeld?.ursprung).toBe("neu");
    delete process.env.OLY_DRAFT_GELD;
    const wieder = stempleDraftGeld({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(draftGeldFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(draftGeldFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleDraftGeld(leer)).toBe(leer);
    expect(stempleDraftGeldNeuesSpiel(leer)).toBe(leer);
  });
});
