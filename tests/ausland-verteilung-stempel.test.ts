import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { auslandVerteilungFuer, auslandVerteilungSchalter, stempleAuslandVerteilung, stempleAuslandVerteilungNeuesSpiel } from "@/lib/resolve/ausland-verteilung";

const ENV = ["OLY_AUSLAND_VERTEILUNG", "NEXT_PUBLIC_OLY_AUSLAND_VERTEILUNG"] as const;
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

describe("auslandVerteilung: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(auslandVerteilungSchalter()).toBe("neu");
    process.env.OLY_AUSLAND_VERTEILUNG = "alt";
    expect(auslandVerteilungSchalter()).toBe("alt");
    process.env.OLY_AUSLAND_VERTEILUNG = "alt-sofort";
    expect(auslandVerteilungSchalter()).toBe("alt");
    process.env.OLY_AUSLAND_VERTEILUNG = "irgendwas";
    expect(auslandVerteilungSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleAuslandVerteilungNeuesSpiel(spielstand());
    expect(gs.seasonState.auslandVerteilung).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleAuslandVerteilungNeuesSpiel(gs)).toBe(gs);
    expect(stempleAuslandVerteilung(gs)).toBe(gs);
    expect(auslandVerteilungFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_AUSLAND_VERTEILUNG = "alt";
    const gs = stempleAuslandVerteilungNeuesSpiel(spielstand());
    expect(auslandVerteilungFuer(gs)).toBe("alt");
    delete process.env.OLY_AUSLAND_VERTEILUNG;
    const spaeter = stempleAuslandVerteilung(spielstand([], 2, { auslandVerteilung: gs.seasonState.auslandVerteilung }));
    expect(auslandVerteilungFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.auslandVerteilung?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(auslandVerteilungFuer(gs)).toBe("alt");
      const gestempelt = stempleAuslandVerteilung(gs);
      expect(auslandVerteilungFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(auslandVerteilungFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.auslandVerteilung?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleAuslandVerteilungNeuesSpiel(spielstand());
    const s2 = stempleAuslandVerteilung(spielstand([], 2, { auslandVerteilung: s1.seasonState.auslandVerteilung }));
    expect(s2.seasonState.auslandVerteilung).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(auslandVerteilungFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleAuslandVerteilungNeuesSpiel(spielstand());
    process.env.OLY_AUSLAND_VERTEILUNG = "alt";
    const zurueck = stempleAuslandVerteilung({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(auslandVerteilungFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(auslandVerteilungFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.auslandVerteilung?.ursprung).toBe("neu");
    delete process.env.OLY_AUSLAND_VERTEILUNG;
    const wieder = stempleAuslandVerteilung({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(auslandVerteilungFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(auslandVerteilungFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleAuslandVerteilung(leer)).toBe(leer);
    expect(stempleAuslandVerteilungNeuesSpiel(leer)).toBe(leer);
  });
});
