import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ligageldFuer, ligageldSchalter, stempleLigageld, stempleLigageldNeuesSpiel } from "@/lib/resolve/ligageld";

const ENV = ["OLY_LIGAGELD", "NEXT_PUBLIC_OLY_LIGAGELD"] as const;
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

describe("ligageld: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(ligageldSchalter()).toBe("neu");
    process.env.OLY_LIGAGELD = "alt";
    expect(ligageldSchalter()).toBe("alt");
    process.env.OLY_LIGAGELD = "alt-sofort";
    expect(ligageldSchalter()).toBe("alt");
    process.env.OLY_LIGAGELD = "irgendwas";
    expect(ligageldSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleLigageldNeuesSpiel(spielstand());
    expect(gs.seasonState.ligageld).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleLigageldNeuesSpiel(gs)).toBe(gs);
    expect(stempleLigageld(gs)).toBe(gs);
    expect(ligageldFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_LIGAGELD = "alt";
    const gs = stempleLigageldNeuesSpiel(spielstand());
    expect(ligageldFuer(gs)).toBe("alt");
    delete process.env.OLY_LIGAGELD;
    const spaeter = stempleLigageld(spielstand([], 2, { ligageld: gs.seasonState.ligageld }));
    expect(ligageldFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.ligageld?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(ligageldFuer(gs)).toBe("alt");
      const gestempelt = stempleLigageld(gs);
      expect(ligageldFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(ligageldFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.ligageld?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleLigageldNeuesSpiel(spielstand());
    const s2 = stempleLigageld(spielstand([], 2, { ligageld: s1.seasonState.ligageld }));
    expect(s2.seasonState.ligageld).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(ligageldFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleLigageldNeuesSpiel(spielstand());
    process.env.OLY_LIGAGELD = "alt";
    const zurueck = stempleLigageld({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(ligageldFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(ligageldFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.ligageld?.ursprung).toBe("neu");
    delete process.env.OLY_LIGAGELD;
    const wieder = stempleLigageld({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(ligageldFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(ligageldFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleLigageld(leer)).toBe(leer);
    expect(stempleLigageldNeuesSpiel(leer)).toBe(leer);
  });
});
