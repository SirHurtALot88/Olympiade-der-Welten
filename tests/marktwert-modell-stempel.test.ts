import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { marktwertModellFuer, marktwertModellSchalter, stempleMarktwertModell, stempleMarktwertModellNeuesSpiel } from "@/lib/resolve/marktwert-modell";

const ENV = ["OLY_MARKTWERT", "NEXT_PUBLIC_OLY_MARKTWERT"] as const;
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

describe("marktwertModell: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(marktwertModellSchalter()).toBe("neu");
    process.env.OLY_MARKTWERT = "alt";
    expect(marktwertModellSchalter()).toBe("alt");
    process.env.OLY_MARKTWERT = "alt-sofort";
    expect(marktwertModellSchalter()).toBe("alt");
    process.env.OLY_MARKTWERT = "irgendwas";
    expect(marktwertModellSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleMarktwertModellNeuesSpiel(spielstand());
    expect(gs.seasonState.marktwertModell).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleMarktwertModellNeuesSpiel(gs)).toBe(gs);
    expect(stempleMarktwertModell(gs)).toBe(gs);
    expect(marktwertModellFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_MARKTWERT = "alt";
    const gs = stempleMarktwertModellNeuesSpiel(spielstand());
    expect(marktwertModellFuer(gs)).toBe("alt");
    delete process.env.OLY_MARKTWERT;
    const spaeter = stempleMarktwertModell(spielstand([], 2, { marktwertModell: gs.seasonState.marktwertModell }));
    expect(marktwertModellFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.marktwertModell?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(marktwertModellFuer(gs)).toBe("alt");
      const gestempelt = stempleMarktwertModell(gs);
      expect(marktwertModellFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(marktwertModellFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.marktwertModell?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleMarktwertModellNeuesSpiel(spielstand());
    const s2 = stempleMarktwertModell(spielstand([], 2, { marktwertModell: s1.seasonState.marktwertModell }));
    expect(s2.seasonState.marktwertModell).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(marktwertModellFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleMarktwertModellNeuesSpiel(spielstand());
    process.env.OLY_MARKTWERT = "alt";
    const zurueck = stempleMarktwertModell({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(marktwertModellFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(marktwertModellFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.marktwertModell?.ursprung).toBe("neu");
    delete process.env.OLY_MARKTWERT;
    const wieder = stempleMarktwertModell({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(marktwertModellFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(marktwertModellFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleMarktwertModell(leer)).toBe(leer);
    expect(stempleMarktwertModellNeuesSpiel(leer)).toBe(leer);
  });
});
