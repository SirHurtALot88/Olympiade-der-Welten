import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { draftRestgeldFuer, draftRestgeldSchalter, stempleDraftRestgeld, stempleDraftRestgeldNeuesSpiel } from "@/lib/resolve/draft-restgeld";

const ENV = ["OLY_DRAFT_RESTGELD", "NEXT_PUBLIC_OLY_DRAFT_RESTGELD"] as const;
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

describe("draftRestgeld: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(draftRestgeldSchalter()).toBe("neu");
    process.env.OLY_DRAFT_RESTGELD = "alt";
    expect(draftRestgeldSchalter()).toBe("alt");
    process.env.OLY_DRAFT_RESTGELD = "alt-sofort";
    expect(draftRestgeldSchalter()).toBe("alt");
    process.env.OLY_DRAFT_RESTGELD = "irgendwas";
    expect(draftRestgeldSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleDraftRestgeldNeuesSpiel(spielstand());
    expect(gs.seasonState.draftRestgeld).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleDraftRestgeldNeuesSpiel(gs)).toBe(gs);
    expect(stempleDraftRestgeld(gs)).toBe(gs);
    expect(draftRestgeldFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_DRAFT_RESTGELD = "alt";
    const gs = stempleDraftRestgeldNeuesSpiel(spielstand());
    expect(draftRestgeldFuer(gs)).toBe("alt");
    delete process.env.OLY_DRAFT_RESTGELD;
    const spaeter = stempleDraftRestgeld(spielstand([], 2, { draftRestgeld: gs.seasonState.draftRestgeld }));
    expect(draftRestgeldFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.draftRestgeld?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(draftRestgeldFuer(gs)).toBe("alt");
      const gestempelt = stempleDraftRestgeld(gs);
      expect(draftRestgeldFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(draftRestgeldFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.draftRestgeld?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleDraftRestgeldNeuesSpiel(spielstand());
    const s2 = stempleDraftRestgeld(spielstand([], 2, { draftRestgeld: s1.seasonState.draftRestgeld }));
    expect(s2.seasonState.draftRestgeld).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(draftRestgeldFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleDraftRestgeldNeuesSpiel(spielstand());
    process.env.OLY_DRAFT_RESTGELD = "alt";
    const zurueck = stempleDraftRestgeld({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(draftRestgeldFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(draftRestgeldFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.draftRestgeld?.ursprung).toBe("neu");
    delete process.env.OLY_DRAFT_RESTGELD;
    const wieder = stempleDraftRestgeld({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(draftRestgeldFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(draftRestgeldFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleDraftRestgeld(leer)).toBe(leer);
    expect(stempleDraftRestgeldNeuesSpiel(leer)).toBe(leer);
  });
});
