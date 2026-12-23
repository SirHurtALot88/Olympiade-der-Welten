import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { startZieleFuer, startZieleSchalter, stempleStartZiele, stempleStartZieleNeuesSpiel } from "@/lib/resolve/start-ziele";

const ENV = ["OLY_START_ZIELE", "NEXT_PUBLIC_OLY_START_ZIELE"] as const;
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

describe("startZiele: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(startZieleSchalter()).toBe("neu");
    process.env.OLY_START_ZIELE = "alt";
    expect(startZieleSchalter()).toBe("alt");
    process.env.OLY_START_ZIELE = "alt-sofort";
    expect(startZieleSchalter()).toBe("alt");
    process.env.OLY_START_ZIELE = "irgendwas";
    expect(startZieleSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleStartZieleNeuesSpiel(spielstand());
    expect(gs.seasonState.startZiele).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleStartZieleNeuesSpiel(gs)).toBe(gs);
    expect(stempleStartZiele(gs)).toBe(gs);
    expect(startZieleFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_START_ZIELE = "alt";
    const gs = stempleStartZieleNeuesSpiel(spielstand());
    expect(startZieleFuer(gs)).toBe("alt");
    delete process.env.OLY_START_ZIELE;
    const spaeter = stempleStartZiele(spielstand([], 2, { startZiele: gs.seasonState.startZiele }));
    expect(startZieleFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.startZiele?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(startZieleFuer(gs)).toBe("alt");
      const gestempelt = stempleStartZiele(gs);
      expect(startZieleFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(startZieleFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.startZiele?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleStartZieleNeuesSpiel(spielstand());
    const s2 = stempleStartZiele(spielstand([], 2, { startZiele: s1.seasonState.startZiele }));
    expect(s2.seasonState.startZiele).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(startZieleFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleStartZieleNeuesSpiel(spielstand());
    process.env.OLY_START_ZIELE = "alt";
    const zurueck = stempleStartZiele({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(startZieleFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(startZieleFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.startZiele?.ursprung).toBe("neu");
    delete process.env.OLY_START_ZIELE;
    const wieder = stempleStartZiele({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(startZieleFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(startZieleFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleStartZiele(leer)).toBe(leer);
    expect(stempleStartZieleNeuesSpiel(leer)).toBe(leer);
  });
});
