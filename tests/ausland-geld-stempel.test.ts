import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { auslandGeldFuer, auslandGeldSchalter, stempleAuslandGeld, stempleAuslandGeldNeuesSpiel } from "@/lib/resolve/ausland-geld";

const ENV = ["OLY_AUSLAND_GELD", "NEXT_PUBLIC_OLY_AUSLAND_GELD"] as const;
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

describe("auslandGeld: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(auslandGeldSchalter()).toBe("neu");
    process.env.OLY_AUSLAND_GELD = "alt";
    expect(auslandGeldSchalter()).toBe("alt");
    process.env.OLY_AUSLAND_GELD = "alt-sofort";
    expect(auslandGeldSchalter()).toBe("alt");
    process.env.OLY_AUSLAND_GELD = "irgendwas";
    expect(auslandGeldSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleAuslandGeldNeuesSpiel(spielstand());
    expect(gs.seasonState.auslandGeld).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleAuslandGeldNeuesSpiel(gs)).toBe(gs);
    expect(stempleAuslandGeld(gs)).toBe(gs);
    expect(auslandGeldFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_AUSLAND_GELD = "alt";
    const gs = stempleAuslandGeldNeuesSpiel(spielstand());
    expect(auslandGeldFuer(gs)).toBe("alt");
    delete process.env.OLY_AUSLAND_GELD;
    const spaeter = stempleAuslandGeld(spielstand([], 2, { auslandGeld: gs.seasonState.auslandGeld }));
    expect(auslandGeldFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.auslandGeld?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(auslandGeldFuer(gs)).toBe("alt");
      const gestempelt = stempleAuslandGeld(gs);
      expect(auslandGeldFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(auslandGeldFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.auslandGeld?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleAuslandGeldNeuesSpiel(spielstand());
    const s2 = stempleAuslandGeld(spielstand([], 2, { auslandGeld: s1.seasonState.auslandGeld }));
    expect(s2.seasonState.auslandGeld).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(auslandGeldFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleAuslandGeldNeuesSpiel(spielstand());
    process.env.OLY_AUSLAND_GELD = "alt";
    const zurueck = stempleAuslandGeld({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(auslandGeldFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(auslandGeldFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.auslandGeld?.ursprung).toBe("neu");
    delete process.env.OLY_AUSLAND_GELD;
    const wieder = stempleAuslandGeld({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(auslandGeldFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(auslandGeldFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleAuslandGeld(leer)).toBe(leer);
    expect(stempleAuslandGeldNeuesSpiel(leer)).toBe(leer);
  });
});
