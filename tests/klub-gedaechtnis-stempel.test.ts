import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { klubGedaechtnisFuer, klubGedaechtnisSchalter, stempleKlubGedaechtnis, stempleKlubGedaechtnisNeuesSpiel } from "@/lib/resolve/klub-gedaechtnis";

const ENV = ["OLY_KLUB_GEDAECHTNIS", "NEXT_PUBLIC_OLY_KLUB_GEDAECHTNIS"] as const;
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

describe("klubGedaechtnis: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(klubGedaechtnisSchalter()).toBe("neu");
    process.env.OLY_KLUB_GEDAECHTNIS = "alt";
    expect(klubGedaechtnisSchalter()).toBe("alt");
    process.env.OLY_KLUB_GEDAECHTNIS = "alt-sofort";
    expect(klubGedaechtnisSchalter()).toBe("alt");
    process.env.OLY_KLUB_GEDAECHTNIS = "irgendwas";
    expect(klubGedaechtnisSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleKlubGedaechtnisNeuesSpiel(spielstand());
    expect(gs.seasonState.klubGedaechtnis).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleKlubGedaechtnisNeuesSpiel(gs)).toBe(gs);
    expect(stempleKlubGedaechtnis(gs)).toBe(gs);
    expect(klubGedaechtnisFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_KLUB_GEDAECHTNIS = "alt";
    const gs = stempleKlubGedaechtnisNeuesSpiel(spielstand());
    expect(klubGedaechtnisFuer(gs)).toBe("alt");
    delete process.env.OLY_KLUB_GEDAECHTNIS;
    const spaeter = stempleKlubGedaechtnis(spielstand([], 2, { klubGedaechtnis: gs.seasonState.klubGedaechtnis }));
    expect(klubGedaechtnisFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.klubGedaechtnis?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(klubGedaechtnisFuer(gs)).toBe("alt");
      const gestempelt = stempleKlubGedaechtnis(gs);
      expect(klubGedaechtnisFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(klubGedaechtnisFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.klubGedaechtnis?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleKlubGedaechtnisNeuesSpiel(spielstand());
    const s2 = stempleKlubGedaechtnis(spielstand([], 2, { klubGedaechtnis: s1.seasonState.klubGedaechtnis }));
    expect(s2.seasonState.klubGedaechtnis).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(klubGedaechtnisFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleKlubGedaechtnisNeuesSpiel(spielstand());
    process.env.OLY_KLUB_GEDAECHTNIS = "alt";
    const zurueck = stempleKlubGedaechtnis({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(klubGedaechtnisFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(klubGedaechtnisFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.klubGedaechtnis?.ursprung).toBe("neu");
    delete process.env.OLY_KLUB_GEDAECHTNIS;
    const wieder = stempleKlubGedaechtnis({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(klubGedaechtnisFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(klubGedaechtnisFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleKlubGedaechtnis(leer)).toBe(leer);
    expect(stempleKlubGedaechtnisNeuesSpiel(leer)).toBe(leer);
  });
});
