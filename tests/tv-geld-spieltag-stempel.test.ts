import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { GameState } from "@/lib/data/olyDataTypes";
import { tvGeldSpieltagFuer, tvGeldSpieltagSchalter, stempleTvGeldSpieltag, stempleTvGeldSpieltagNeuesSpiel } from "@/lib/resolve/tv-geld-spieltag";

const ENV = ["OLY_TV_GELD_SPIELTAG", "NEXT_PUBLIC_OLY_TV_GELD_SPIELTAG"] as const;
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

describe("tvGeldSpieltag: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(tvGeldSpieltagSchalter()).toBe("neu");
    process.env.OLY_TV_GELD_SPIELTAG = "alt";
    expect(tvGeldSpieltagSchalter()).toBe("alt");
    process.env.OLY_TV_GELD_SPIELTAG = "alt-sofort";
    expect(tvGeldSpieltagSchalter()).toBe("alt");
    process.env.OLY_TV_GELD_SPIELTAG = "irgendwas";
    expect(tvGeldSpieltagSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleTvGeldSpieltagNeuesSpiel(spielstand());
    expect(gs.seasonState.tvGeldSpieltag).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleTvGeldSpieltagNeuesSpiel(gs)).toBe(gs);
    expect(stempleTvGeldSpieltag(gs)).toBe(gs);
    expect(tvGeldSpieltagFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_TV_GELD_SPIELTAG = "alt";
    const gs = stempleTvGeldSpieltagNeuesSpiel(spielstand());
    expect(tvGeldSpieltagFuer(gs)).toBe("alt");
    delete process.env.OLY_TV_GELD_SPIELTAG;
    const spaeter = stempleTvGeldSpieltag(spielstand([], 2, { tvGeldSpieltag: gs.seasonState.tvGeldSpieltag }));
    expect(tvGeldSpieltagFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.tvGeldSpieltag?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(tvGeldSpieltagFuer(gs)).toBe("alt");
      const gestempelt = stempleTvGeldSpieltag(gs);
      expect(tvGeldSpieltagFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(tvGeldSpieltagFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.tvGeldSpieltag?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleTvGeldSpieltagNeuesSpiel(spielstand());
    const s2 = stempleTvGeldSpieltag(spielstand([], 2, { tvGeldSpieltag: s1.seasonState.tvGeldSpieltag }));
    expect(s2.seasonState.tvGeldSpieltag).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(tvGeldSpieltagFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleTvGeldSpieltagNeuesSpiel(spielstand());
    process.env.OLY_TV_GELD_SPIELTAG = "alt";
    const zurueck = stempleTvGeldSpieltag({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as unknown as GameState);
    expect(tvGeldSpieltagFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(tvGeldSpieltagFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.tvGeldSpieltag?.ursprung).toBe("neu");
    delete process.env.OLY_TV_GELD_SPIELTAG;
    const wieder = stempleTvGeldSpieltag({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...(zurueck.seasonState.matchdayResults ?? []), { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as unknown as GameState);
    expect(tvGeldSpieltagFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(tvGeldSpieltagFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleTvGeldSpieltag(leer)).toBe(leer);
    expect(stempleTvGeldSpieltagNeuesSpiel(leer)).toBe(leer);
  });
});

