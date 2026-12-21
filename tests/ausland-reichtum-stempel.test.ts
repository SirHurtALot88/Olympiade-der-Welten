import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { auslandReichtumFuer, auslandReichtumSchalter, stempleAuslandReichtum, stempleAuslandReichtumNeuesSpiel } from "@/lib/resolve/ausland-reichtum";

const ENV = ["OLY_AUSLAND_REICHTUM", "NEXT_PUBLIC_OLY_AUSLAND_REICHTUM"] as const;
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

describe("auslandReichtum: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(auslandReichtumSchalter()).toBe("neu");
    process.env.OLY_AUSLAND_REICHTUM = "alt";
    expect(auslandReichtumSchalter()).toBe("alt");
    process.env.OLY_AUSLAND_REICHTUM = "alt-sofort";
    expect(auslandReichtumSchalter()).toBe("alt");
    process.env.OLY_AUSLAND_REICHTUM = "irgendwas";
    expect(auslandReichtumSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleAuslandReichtumNeuesSpiel(spielstand());
    expect(gs.seasonState.auslandReichtum).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleAuslandReichtumNeuesSpiel(gs)).toBe(gs);
    expect(stempleAuslandReichtum(gs)).toBe(gs);
    expect(auslandReichtumFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_AUSLAND_REICHTUM = "alt";
    const gs = stempleAuslandReichtumNeuesSpiel(spielstand());
    expect(auslandReichtumFuer(gs)).toBe("alt");
    delete process.env.OLY_AUSLAND_REICHTUM;
    const spaeter = stempleAuslandReichtum(spielstand([], 2, { auslandReichtum: gs.seasonState.auslandReichtum }));
    expect(auslandReichtumFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.auslandReichtum?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(auslandReichtumFuer(gs)).toBe("alt");
      const gestempelt = stempleAuslandReichtum(gs);
      expect(auslandReichtumFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(auslandReichtumFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.auslandReichtum?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleAuslandReichtumNeuesSpiel(spielstand());
    const s2 = stempleAuslandReichtum(spielstand([], 2, { auslandReichtum: s1.seasonState.auslandReichtum }));
    expect(s2.seasonState.auslandReichtum).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(auslandReichtumFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleAuslandReichtumNeuesSpiel(spielstand());
    process.env.OLY_AUSLAND_REICHTUM = "alt";
    const zurueck = stempleAuslandReichtum({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(auslandReichtumFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(auslandReichtumFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.auslandReichtum?.ursprung).toBe("neu");
    delete process.env.OLY_AUSLAND_REICHTUM;
    const wieder = stempleAuslandReichtum({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(auslandReichtumFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(auslandReichtumFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleAuslandReichtum(leer)).toBe(leer);
    expect(stempleAuslandReichtumNeuesSpiel(leer)).toBe(leer);
  });
});
