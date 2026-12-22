import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { kaufBedarfFuer, kaufBedarfSchalter, stempleKaufBedarf, stempleKaufBedarfNeuesSpiel } from "@/lib/resolve/kauf-bedarf";

const ENV = ["OLY_KAUF_BEDARF", "NEXT_PUBLIC_OLY_KAUF_BEDARF"] as const;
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

describe("kaufBedarf: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(kaufBedarfSchalter()).toBe("neu");
    process.env.OLY_KAUF_BEDARF = "alt";
    expect(kaufBedarfSchalter()).toBe("alt");
    process.env.OLY_KAUF_BEDARF = "alt-sofort";
    expect(kaufBedarfSchalter()).toBe("alt");
    process.env.OLY_KAUF_BEDARF = "irgendwas";
    expect(kaufBedarfSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleKaufBedarfNeuesSpiel(spielstand());
    expect(gs.seasonState.kaufBedarf).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleKaufBedarfNeuesSpiel(gs)).toBe(gs);
    expect(stempleKaufBedarf(gs)).toBe(gs);
    expect(kaufBedarfFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_KAUF_BEDARF = "alt";
    const gs = stempleKaufBedarfNeuesSpiel(spielstand());
    expect(kaufBedarfFuer(gs)).toBe("alt");
    delete process.env.OLY_KAUF_BEDARF;
    const spaeter = stempleKaufBedarf(spielstand([], 2, { kaufBedarf: gs.seasonState.kaufBedarf }));
    expect(kaufBedarfFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.kaufBedarf?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(kaufBedarfFuer(gs)).toBe("alt");
      const gestempelt = stempleKaufBedarf(gs);
      expect(kaufBedarfFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(kaufBedarfFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.kaufBedarf?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleKaufBedarfNeuesSpiel(spielstand());
    const s2 = stempleKaufBedarf(spielstand([], 2, { kaufBedarf: s1.seasonState.kaufBedarf }));
    expect(s2.seasonState.kaufBedarf).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(kaufBedarfFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleKaufBedarfNeuesSpiel(spielstand());
    process.env.OLY_KAUF_BEDARF = "alt";
    const zurueck = stempleKaufBedarf({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(kaufBedarfFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(kaufBedarfFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.kaufBedarf?.ursprung).toBe("neu");
    delete process.env.OLY_KAUF_BEDARF;
    const wieder = stempleKaufBedarf({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(kaufBedarfFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(kaufBedarfFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleKaufBedarf(leer)).toBe(leer);
    expect(stempleKaufBedarfNeuesSpiel(leer)).toBe(leer);
  });
});
