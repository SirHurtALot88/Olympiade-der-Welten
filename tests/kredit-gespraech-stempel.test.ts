import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { kreditGespraechFuer, kreditGespraechSchalter, stempleKreditGespraech, stempleKreditGespraechNeuesSpiel } from "@/lib/resolve/kredit-gespraech";

const ENV = ["OLY_KREDIT_GESPRAECH", "NEXT_PUBLIC_OLY_KREDIT_GESPRAECH"] as const;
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

describe("kreditGespraech: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(kreditGespraechSchalter()).toBe("neu");
    process.env.OLY_KREDIT_GESPRAECH = "alt";
    expect(kreditGespraechSchalter()).toBe("alt");
    process.env.OLY_KREDIT_GESPRAECH = "alt-sofort";
    expect(kreditGespraechSchalter()).toBe("alt");
    process.env.OLY_KREDIT_GESPRAECH = "irgendwas";
    expect(kreditGespraechSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleKreditGespraechNeuesSpiel(spielstand());
    expect(gs.seasonState.kreditGespraech).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleKreditGespraechNeuesSpiel(gs)).toBe(gs);
    expect(stempleKreditGespraech(gs)).toBe(gs);
    expect(kreditGespraechFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_KREDIT_GESPRAECH = "alt";
    const gs = stempleKreditGespraechNeuesSpiel(spielstand());
    expect(kreditGespraechFuer(gs)).toBe("alt");
    delete process.env.OLY_KREDIT_GESPRAECH;
    const spaeter = stempleKreditGespraech(spielstand([], 2, { kreditGespraech: gs.seasonState.kreditGespraech }));
    expect(kreditGespraechFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.kreditGespraech?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(kreditGespraechFuer(gs)).toBe("alt");
      const gestempelt = stempleKreditGespraech(gs);
      expect(kreditGespraechFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(kreditGespraechFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.kreditGespraech?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleKreditGespraechNeuesSpiel(spielstand());
    const s2 = stempleKreditGespraech(spielstand([], 2, { kreditGespraech: s1.seasonState.kreditGespraech }));
    expect(s2.seasonState.kreditGespraech).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(kreditGespraechFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleKreditGespraechNeuesSpiel(spielstand());
    process.env.OLY_KREDIT_GESPRAECH = "alt";
    const zurueck = stempleKreditGespraech({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(kreditGespraechFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(kreditGespraechFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.kreditGespraech?.ursprung).toBe("neu");
    delete process.env.OLY_KREDIT_GESPRAECH;
    const wieder = stempleKreditGespraech({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(kreditGespraechFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(kreditGespraechFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleKreditGespraech(leer)).toBe(leer);
    expect(stempleKreditGespraechNeuesSpiel(leer)).toBe(leer);
  });
});
