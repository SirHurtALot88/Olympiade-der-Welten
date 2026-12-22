import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { auslandsGmFuer, auslandsGmSchalter, stempleAuslandsGm, stempleAuslandsGmNeuesSpiel } from "@/lib/resolve/auslands-gm";

const ENV = ["OLY_AUSLAND_GM", "NEXT_PUBLIC_OLY_AUSLAND_GM"] as const;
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

describe("auslandsGm: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(auslandsGmSchalter()).toBe("neu");
    process.env.OLY_AUSLAND_GM = "alt";
    expect(auslandsGmSchalter()).toBe("alt");
    process.env.OLY_AUSLAND_GM = "alt-sofort";
    expect(auslandsGmSchalter()).toBe("alt");
    process.env.OLY_AUSLAND_GM = "irgendwas";
    expect(auslandsGmSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleAuslandsGmNeuesSpiel(spielstand());
    expect(gs.seasonState.auslandsGm).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleAuslandsGmNeuesSpiel(gs)).toBe(gs);
    expect(stempleAuslandsGm(gs)).toBe(gs);
    expect(auslandsGmFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_AUSLAND_GM = "alt";
    const gs = stempleAuslandsGmNeuesSpiel(spielstand());
    expect(auslandsGmFuer(gs)).toBe("alt");
    delete process.env.OLY_AUSLAND_GM;
    const spaeter = stempleAuslandsGm(spielstand([], 2, { auslandsGm: gs.seasonState.auslandsGm }));
    expect(auslandsGmFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.auslandsGm?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(auslandsGmFuer(gs)).toBe("alt");
      const gestempelt = stempleAuslandsGm(gs);
      expect(auslandsGmFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(auslandsGmFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.auslandsGm?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleAuslandsGmNeuesSpiel(spielstand());
    const s2 = stempleAuslandsGm(spielstand([], 2, { auslandsGm: s1.seasonState.auslandsGm }));
    expect(s2.seasonState.auslandsGm).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(auslandsGmFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleAuslandsGmNeuesSpiel(spielstand());
    process.env.OLY_AUSLAND_GM = "alt";
    const zurueck = stempleAuslandsGm({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(auslandsGmFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(auslandsGmFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.auslandsGm?.ursprung).toBe("neu");
    delete process.env.OLY_AUSLAND_GM;
    const wieder = stempleAuslandsGm({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(auslandsGmFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(auslandsGmFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleAuslandsGm(leer)).toBe(leer);
    expect(stempleAuslandsGmNeuesSpiel(leer)).toBe(leer);
  });
});
