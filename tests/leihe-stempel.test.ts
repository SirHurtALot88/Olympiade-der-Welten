import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { leiheFuer, leiheSchalter, stempleLeihe, stempleLeiheNeuesSpiel } from "@/lib/resolve/leihe";

const ENV = ["OLY_LEIHE", "NEXT_PUBLIC_OLY_LEIHE"] as const;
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

describe("leihe: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(leiheSchalter()).toBe("neu");
    process.env.OLY_LEIHE = "alt";
    expect(leiheSchalter()).toBe("alt");
    process.env.OLY_LEIHE = "alt-sofort";
    expect(leiheSchalter()).toBe("alt");
    process.env.OLY_LEIHE = "irgendwas";
    expect(leiheSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleLeiheNeuesSpiel(spielstand());
    expect(gs.seasonState.leihe).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleLeiheNeuesSpiel(gs)).toBe(gs);
    expect(stempleLeihe(gs)).toBe(gs);
    expect(leiheFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_LEIHE = "alt";
    const gs = stempleLeiheNeuesSpiel(spielstand());
    expect(leiheFuer(gs)).toBe("alt");
    delete process.env.OLY_LEIHE;
    const spaeter = stempleLeihe(spielstand([], 2, { leihe: gs.seasonState.leihe }));
    expect(leiheFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.leihe?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(leiheFuer(gs)).toBe("alt");
      const gestempelt = stempleLeihe(gs);
      expect(leiheFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(leiheFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.leihe?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleLeiheNeuesSpiel(spielstand());
    const s2 = stempleLeihe(spielstand([], 2, { leihe: s1.seasonState.leihe }));
    expect(s2.seasonState.leihe).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(leiheFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleLeiheNeuesSpiel(spielstand());
    process.env.OLY_LEIHE = "alt";
    const zurueck = stempleLeihe({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(leiheFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(leiheFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.leihe?.ursprung).toBe("neu");
    delete process.env.OLY_LEIHE;
    const wieder = stempleLeihe({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(leiheFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(leiheFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleLeihe(leer)).toBe(leer);
    expect(stempleLeiheNeuesSpiel(leer)).toBe(leer);
  });
});
