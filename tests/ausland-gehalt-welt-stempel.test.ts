import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { auslandGehaltWeltFuer, auslandGehaltWeltSchalter, stempleAuslandGehaltWelt, stempleAuslandGehaltWeltNeuesSpiel } from "@/lib/resolve/ausland-gehalt-welt";

const ENV = ["OLY_AUSLAND_GEHALT_WELT", "NEXT_PUBLIC_OLY_AUSLAND_GEHALT_WELT"] as const;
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

describe("auslandGehaltWelt: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(auslandGehaltWeltSchalter()).toBe("neu");
    process.env.OLY_AUSLAND_GEHALT_WELT = "alt";
    expect(auslandGehaltWeltSchalter()).toBe("alt");
    process.env.OLY_AUSLAND_GEHALT_WELT = "alt-sofort";
    expect(auslandGehaltWeltSchalter()).toBe("alt");
    process.env.OLY_AUSLAND_GEHALT_WELT = "irgendwas";
    expect(auslandGehaltWeltSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleAuslandGehaltWeltNeuesSpiel(spielstand());
    expect(gs.seasonState.auslandGehaltWelt).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleAuslandGehaltWeltNeuesSpiel(gs)).toBe(gs);
    expect(stempleAuslandGehaltWelt(gs)).toBe(gs);
    expect(auslandGehaltWeltFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_AUSLAND_GEHALT_WELT = "alt";
    const gs = stempleAuslandGehaltWeltNeuesSpiel(spielstand());
    expect(auslandGehaltWeltFuer(gs)).toBe("alt");
    delete process.env.OLY_AUSLAND_GEHALT_WELT;
    const spaeter = stempleAuslandGehaltWelt(spielstand([], 2, { auslandGehaltWelt: gs.seasonState.auslandGehaltWelt }));
    expect(auslandGehaltWeltFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.auslandGehaltWelt?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(auslandGehaltWeltFuer(gs)).toBe("alt");
      const gestempelt = stempleAuslandGehaltWelt(gs);
      expect(auslandGehaltWeltFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(auslandGehaltWeltFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.auslandGehaltWelt?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleAuslandGehaltWeltNeuesSpiel(spielstand());
    const s2 = stempleAuslandGehaltWelt(spielstand([], 2, { auslandGehaltWelt: s1.seasonState.auslandGehaltWelt }));
    expect(s2.seasonState.auslandGehaltWelt).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(auslandGehaltWeltFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleAuslandGehaltWeltNeuesSpiel(spielstand());
    process.env.OLY_AUSLAND_GEHALT_WELT = "alt";
    const zurueck = stempleAuslandGehaltWelt({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(auslandGehaltWeltFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(auslandGehaltWeltFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.auslandGehaltWelt?.ursprung).toBe("neu");
    delete process.env.OLY_AUSLAND_GEHALT_WELT;
    const wieder = stempleAuslandGehaltWelt({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(auslandGehaltWeltFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(auslandGehaltWeltFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleAuslandGehaltWelt(leer)).toBe(leer);
    expect(stempleAuslandGehaltWeltNeuesSpiel(leer)).toBe(leer);
  });
});
