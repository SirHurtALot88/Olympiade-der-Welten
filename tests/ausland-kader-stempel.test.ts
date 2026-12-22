import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { auslandKaderFuer, auslandKaderSchalter, stempleAuslandKader, stempleAuslandKaderNeuesSpiel } from "@/lib/resolve/ausland-kader";

const ENV = ["OLY_AUSLAND_KADER", "NEXT_PUBLIC_OLY_AUSLAND_KADER"] as const;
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

describe("auslandKader: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(auslandKaderSchalter()).toBe("neu");
    process.env.OLY_AUSLAND_KADER = "alt";
    expect(auslandKaderSchalter()).toBe("alt");
    process.env.OLY_AUSLAND_KADER = "alt-sofort";
    expect(auslandKaderSchalter()).toBe("alt");
    process.env.OLY_AUSLAND_KADER = "irgendwas";
    expect(auslandKaderSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleAuslandKaderNeuesSpiel(spielstand());
    expect(gs.seasonState.auslandKader).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleAuslandKaderNeuesSpiel(gs)).toBe(gs);
    expect(stempleAuslandKader(gs)).toBe(gs);
    expect(auslandKaderFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_AUSLAND_KADER = "alt";
    const gs = stempleAuslandKaderNeuesSpiel(spielstand());
    expect(auslandKaderFuer(gs)).toBe("alt");
    delete process.env.OLY_AUSLAND_KADER;
    const spaeter = stempleAuslandKader(spielstand([], 2, { auslandKader: gs.seasonState.auslandKader }));
    expect(auslandKaderFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.auslandKader?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(auslandKaderFuer(gs)).toBe("alt");
      const gestempelt = stempleAuslandKader(gs);
      expect(auslandKaderFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(auslandKaderFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.auslandKader?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleAuslandKaderNeuesSpiel(spielstand());
    const s2 = stempleAuslandKader(spielstand([], 2, { auslandKader: s1.seasonState.auslandKader }));
    expect(s2.seasonState.auslandKader).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(auslandKaderFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleAuslandKaderNeuesSpiel(spielstand());
    process.env.OLY_AUSLAND_KADER = "alt";
    const zurueck = stempleAuslandKader({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(auslandKaderFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(auslandKaderFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.auslandKader?.ursprung).toBe("neu");
    delete process.env.OLY_AUSLAND_KADER;
    const wieder = stempleAuslandKader({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(auslandKaderFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(auslandKaderFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleAuslandKader(leer)).toBe(leer);
    expect(stempleAuslandKaderNeuesSpiel(leer)).toBe(leer);
  });
});
