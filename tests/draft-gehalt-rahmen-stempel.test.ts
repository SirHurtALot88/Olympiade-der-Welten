import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { draftGehaltRahmenFuer, draftGehaltRahmenSchalter, stempleDraftGehaltRahmen, stempleDraftGehaltRahmenNeuesSpiel } from "@/lib/resolve/draft-gehalt-rahmen";

const ENV = ["OLY_DRAFT_GEHALT_RAHMEN", "NEXT_PUBLIC_OLY_DRAFT_GEHALT_RAHMEN"] as const;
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

describe("draftGehaltRahmen: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(draftGehaltRahmenSchalter()).toBe("neu");
    process.env.OLY_DRAFT_GEHALT_RAHMEN = "alt";
    expect(draftGehaltRahmenSchalter()).toBe("alt");
    process.env.OLY_DRAFT_GEHALT_RAHMEN = "alt-sofort";
    expect(draftGehaltRahmenSchalter()).toBe("alt");
    process.env.OLY_DRAFT_GEHALT_RAHMEN = "irgendwas";
    expect(draftGehaltRahmenSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleDraftGehaltRahmenNeuesSpiel(spielstand());
    expect(gs.seasonState.draftGehaltRahmen).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleDraftGehaltRahmenNeuesSpiel(gs)).toBe(gs);
    expect(stempleDraftGehaltRahmen(gs)).toBe(gs);
    expect(draftGehaltRahmenFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_DRAFT_GEHALT_RAHMEN = "alt";
    const gs = stempleDraftGehaltRahmenNeuesSpiel(spielstand());
    expect(draftGehaltRahmenFuer(gs)).toBe("alt");
    delete process.env.OLY_DRAFT_GEHALT_RAHMEN;
    const spaeter = stempleDraftGehaltRahmen(spielstand([], 2, { draftGehaltRahmen: gs.seasonState.draftGehaltRahmen }));
    expect(draftGehaltRahmenFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.draftGehaltRahmen?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(draftGehaltRahmenFuer(gs)).toBe("alt");
      const gestempelt = stempleDraftGehaltRahmen(gs);
      expect(draftGehaltRahmenFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(draftGehaltRahmenFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.draftGehaltRahmen?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleDraftGehaltRahmenNeuesSpiel(spielstand());
    const s2 = stempleDraftGehaltRahmen(spielstand([], 2, { draftGehaltRahmen: s1.seasonState.draftGehaltRahmen }));
    expect(s2.seasonState.draftGehaltRahmen).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(draftGehaltRahmenFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleDraftGehaltRahmenNeuesSpiel(spielstand());
    process.env.OLY_DRAFT_GEHALT_RAHMEN = "alt";
    const zurueck = stempleDraftGehaltRahmen({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(draftGehaltRahmenFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(draftGehaltRahmenFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.draftGehaltRahmen?.ursprung).toBe("neu");
    delete process.env.OLY_DRAFT_GEHALT_RAHMEN;
    const wieder = stempleDraftGehaltRahmen({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(draftGehaltRahmenFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(draftGehaltRahmenFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleDraftGehaltRahmen(leer)).toBe(leer);
    expect(stempleDraftGehaltRahmenNeuesSpiel(leer)).toBe(leer);
  });
});
