import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { auslandMarktFuer, auslandMarktSchalter, stempleAuslandMarkt, stempleAuslandMarktNeuesSpiel } from "@/lib/resolve/ausland-markt";

const ENV = ["OLY_AUSLAND_MARKT", "NEXT_PUBLIC_OLY_AUSLAND_MARKT"] as const;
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

describe("auslandMarkt: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(auslandMarktSchalter()).toBe("neu");
    process.env.OLY_AUSLAND_MARKT = "alt";
    expect(auslandMarktSchalter()).toBe("alt");
    process.env.OLY_AUSLAND_MARKT = "alt-sofort";
    expect(auslandMarktSchalter()).toBe("alt");
    process.env.OLY_AUSLAND_MARKT = "irgendwas";
    expect(auslandMarktSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleAuslandMarktNeuesSpiel(spielstand());
    expect(gs.seasonState.auslandMarkt).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleAuslandMarktNeuesSpiel(gs)).toBe(gs);
    expect(stempleAuslandMarkt(gs)).toBe(gs);
    expect(auslandMarktFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_AUSLAND_MARKT = "alt";
    const gs = stempleAuslandMarktNeuesSpiel(spielstand());
    expect(auslandMarktFuer(gs)).toBe("alt");
    delete process.env.OLY_AUSLAND_MARKT;
    const spaeter = stempleAuslandMarkt(spielstand([], 2, { auslandMarkt: gs.seasonState.auslandMarkt }));
    expect(auslandMarktFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.auslandMarkt?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(auslandMarktFuer(gs)).toBe("alt");
      const gestempelt = stempleAuslandMarkt(gs);
      expect(auslandMarktFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(auslandMarktFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.auslandMarkt?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleAuslandMarktNeuesSpiel(spielstand());
    const s2 = stempleAuslandMarkt(spielstand([], 2, { auslandMarkt: s1.seasonState.auslandMarkt }));
    expect(s2.seasonState.auslandMarkt).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(auslandMarktFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleAuslandMarktNeuesSpiel(spielstand());
    process.env.OLY_AUSLAND_MARKT = "alt";
    const zurueck = stempleAuslandMarkt({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(auslandMarktFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(auslandMarktFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.auslandMarkt?.ursprung).toBe("neu");
    delete process.env.OLY_AUSLAND_MARKT;
    const wieder = stempleAuslandMarkt({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(auslandMarktFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(auslandMarktFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleAuslandMarkt(leer)).toBe(leer);
    expect(stempleAuslandMarktNeuesSpiel(leer)).toBe(leer);
  });
});
