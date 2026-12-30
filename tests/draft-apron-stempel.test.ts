import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { draftApronFuer, draftApronSchalter, stempleDraftApron, stempleDraftApronNeuesSpiel } from "@/lib/resolve/draft-apron";

const ENV = ["OLY_DRAFT_APRON", "NEXT_PUBLIC_OLY_DRAFT_APRON"] as const;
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

describe("draftApron: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(draftApronSchalter()).toBe("neu");
    process.env.OLY_DRAFT_APRON = "alt";
    expect(draftApronSchalter()).toBe("alt");
    process.env.OLY_DRAFT_APRON = "alt-sofort";
    expect(draftApronSchalter()).toBe("alt");
    process.env.OLY_DRAFT_APRON = "irgendwas";
    expect(draftApronSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleDraftApronNeuesSpiel(spielstand());
    expect(gs.seasonState.draftApron).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleDraftApronNeuesSpiel(gs)).toBe(gs);
    expect(stempleDraftApron(gs)).toBe(gs);
    expect(draftApronFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_DRAFT_APRON = "alt";
    const gs = stempleDraftApronNeuesSpiel(spielstand());
    expect(draftApronFuer(gs)).toBe("alt");
    delete process.env.OLY_DRAFT_APRON;
    const spaeter = stempleDraftApron(spielstand([], 2, { draftApron: gs.seasonState.draftApron }));
    expect(draftApronFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.draftApron?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(draftApronFuer(gs)).toBe("alt");
      const gestempelt = stempleDraftApron(gs);
      expect(draftApronFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(draftApronFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.draftApron?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleDraftApronNeuesSpiel(spielstand());
    const s2 = stempleDraftApron(spielstand([], 2, { draftApron: s1.seasonState.draftApron }));
    expect(s2.seasonState.draftApron).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(draftApronFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleDraftApronNeuesSpiel(spielstand());
    process.env.OLY_DRAFT_APRON = "alt";
    const zurueck = stempleDraftApron({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(draftApronFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(draftApronFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.draftApron?.ursprung).toBe("neu");
    delete process.env.OLY_DRAFT_APRON;
    const wieder = stempleDraftApron({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(draftApronFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(draftApronFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleDraftApron(leer)).toBe(leer);
    expect(stempleDraftApronNeuesSpiel(leer)).toBe(leer);
  });
});
