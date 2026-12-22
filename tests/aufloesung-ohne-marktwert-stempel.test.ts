import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { GameState } from "@/lib/data/olyDataTypes";
import { aufloesungOhneMarktwertFuer, aufloesungOhneMarktwertSchalter, stempleAufloesungOhneMarktwert, stempleAufloesungOhneMarktwertNeuesSpiel } from "@/lib/resolve/aufloesung-ohne-marktwert";

const ENV = ["OLY_AUFLOESUNG_OHNE_MARKTWERT", "NEXT_PUBLIC_OLY_AUFLOESUNG_OHNE_MARKTWERT"] as const;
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
  } as unknown as GameState;
}

describe("aufloesungOhneMarktwert: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(aufloesungOhneMarktwertSchalter()).toBe("neu");
    process.env.OLY_AUFLOESUNG_OHNE_MARKTWERT = "alt";
    expect(aufloesungOhneMarktwertSchalter()).toBe("alt");
    process.env.OLY_AUFLOESUNG_OHNE_MARKTWERT = "alt-sofort";
    expect(aufloesungOhneMarktwertSchalter()).toBe("alt");
    process.env.OLY_AUFLOESUNG_OHNE_MARKTWERT = "irgendwas";
    expect(aufloesungOhneMarktwertSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleAufloesungOhneMarktwertNeuesSpiel(spielstand());
    expect(gs.seasonState.aufloesungOhneMarktwert).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleAufloesungOhneMarktwertNeuesSpiel(gs)).toBe(gs);
    expect(stempleAufloesungOhneMarktwert(gs)).toBe(gs);
    expect(aufloesungOhneMarktwertFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_AUFLOESUNG_OHNE_MARKTWERT = "alt";
    const gs = stempleAufloesungOhneMarktwertNeuesSpiel(spielstand());
    expect(aufloesungOhneMarktwertFuer(gs)).toBe("alt");
    delete process.env.OLY_AUFLOESUNG_OHNE_MARKTWERT;
    const spaeter = stempleAufloesungOhneMarktwert(spielstand([], 2, { aufloesungOhneMarktwert: gs.seasonState.aufloesungOhneMarktwert }));
    expect(aufloesungOhneMarktwertFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.aufloesungOhneMarktwert?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(aufloesungOhneMarktwertFuer(gs)).toBe("alt");
      const gestempelt = stempleAufloesungOhneMarktwert(gs);
      expect(aufloesungOhneMarktwertFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(aufloesungOhneMarktwertFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.aufloesungOhneMarktwert?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleAufloesungOhneMarktwertNeuesSpiel(spielstand());
    const s2 = stempleAufloesungOhneMarktwert(spielstand([], 2, { aufloesungOhneMarktwert: s1.seasonState.aufloesungOhneMarktwert }));
    expect(s2.seasonState.aufloesungOhneMarktwert).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(aufloesungOhneMarktwertFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleAufloesungOhneMarktwertNeuesSpiel(spielstand());
    process.env.OLY_AUFLOESUNG_OHNE_MARKTWERT = "alt";
    const zurueck = stempleAufloesungOhneMarktwert({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as unknown as GameState);
    expect(aufloesungOhneMarktwertFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(aufloesungOhneMarktwertFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.aufloesungOhneMarktwert?.ursprung).toBe("neu");
    delete process.env.OLY_AUFLOESUNG_OHNE_MARKTWERT;
    const wieder = stempleAufloesungOhneMarktwert({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...(zurueck.seasonState.matchdayResults ?? []), { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as unknown as GameState);
    expect(aufloesungOhneMarktwertFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(aufloesungOhneMarktwertFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleAufloesungOhneMarktwert(leer)).toBe(leer);
    expect(stempleAufloesungOhneMarktwertNeuesSpiel(leer)).toBe(leer);
  });
});

