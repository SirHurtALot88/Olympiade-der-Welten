import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { klubGespraechFuer, klubGespraechSchalter, stempleKlubGespraech, stempleKlubGespraechNeuesSpiel } from "@/lib/resolve/klub-gespraech";

const ENV = ["OLY_KLUB_GESPRAECH", "NEXT_PUBLIC_OLY_KLUB_GESPRAECH"] as const;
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

describe("klubGespraech: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(klubGespraechSchalter()).toBe("neu");
    process.env.OLY_KLUB_GESPRAECH = "alt";
    expect(klubGespraechSchalter()).toBe("alt");
    process.env.OLY_KLUB_GESPRAECH = "alt-sofort";
    expect(klubGespraechSchalter()).toBe("alt");
    process.env.OLY_KLUB_GESPRAECH = "irgendwas";
    expect(klubGespraechSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleKlubGespraechNeuesSpiel(spielstand());
    expect(gs.seasonState.klubGespraech).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleKlubGespraechNeuesSpiel(gs)).toBe(gs);
    expect(stempleKlubGespraech(gs)).toBe(gs);
    expect(klubGespraechFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_KLUB_GESPRAECH = "alt";
    const gs = stempleKlubGespraechNeuesSpiel(spielstand());
    expect(klubGespraechFuer(gs)).toBe("alt");
    delete process.env.OLY_KLUB_GESPRAECH;
    const spaeter = stempleKlubGespraech(spielstand([], 2, { klubGespraech: gs.seasonState.klubGespraech }));
    expect(klubGespraechFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.klubGespraech?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(klubGespraechFuer(gs)).toBe("alt");
      const gestempelt = stempleKlubGespraech(gs);
      expect(klubGespraechFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(klubGespraechFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.klubGespraech?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleKlubGespraechNeuesSpiel(spielstand());
    const s2 = stempleKlubGespraech(spielstand([], 2, { klubGespraech: s1.seasonState.klubGespraech }));
    expect(s2.seasonState.klubGespraech).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(klubGespraechFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleKlubGespraechNeuesSpiel(spielstand());
    process.env.OLY_KLUB_GESPRAECH = "alt";
    const zurueck = stempleKlubGespraech({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(klubGespraechFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(klubGespraechFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.klubGespraech?.ursprung).toBe("neu");
    delete process.env.OLY_KLUB_GESPRAECH;
    const wieder = stempleKlubGespraech({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(klubGespraechFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(klubGespraechFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleKlubGespraech(leer)).toBe(leer);
    expect(stempleKlubGespraechNeuesSpiel(leer)).toBe(leer);
  });
});
