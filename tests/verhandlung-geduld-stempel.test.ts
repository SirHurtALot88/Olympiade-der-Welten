import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { verhandlungGeduldFuer, verhandlungGeduldSchalter, stempleVerhandlungGeduld, stempleVerhandlungGeduldNeuesSpiel } from "@/lib/resolve/verhandlung-geduld";

const ENV = ["OLY_VERHANDLUNG_GEDULD", "NEXT_PUBLIC_OLY_VERHANDLUNG_GEDULD"] as const;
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

describe("verhandlungGeduld: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(verhandlungGeduldSchalter()).toBe("neu");
    process.env.OLY_VERHANDLUNG_GEDULD = "alt";
    expect(verhandlungGeduldSchalter()).toBe("alt");
    process.env.OLY_VERHANDLUNG_GEDULD = "alt-sofort";
    expect(verhandlungGeduldSchalter()).toBe("alt");
    process.env.OLY_VERHANDLUNG_GEDULD = "irgendwas";
    expect(verhandlungGeduldSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleVerhandlungGeduldNeuesSpiel(spielstand());
    expect(gs.seasonState.verhandlungGeduld).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleVerhandlungGeduldNeuesSpiel(gs)).toBe(gs);
    expect(stempleVerhandlungGeduld(gs)).toBe(gs);
    expect(verhandlungGeduldFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_VERHANDLUNG_GEDULD = "alt";
    const gs = stempleVerhandlungGeduldNeuesSpiel(spielstand());
    expect(verhandlungGeduldFuer(gs)).toBe("alt");
    delete process.env.OLY_VERHANDLUNG_GEDULD;
    const spaeter = stempleVerhandlungGeduld(spielstand([], 2, { verhandlungGeduld: gs.seasonState.verhandlungGeduld }));
    expect(verhandlungGeduldFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.verhandlungGeduld?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(verhandlungGeduldFuer(gs)).toBe("alt");
      const gestempelt = stempleVerhandlungGeduld(gs);
      expect(verhandlungGeduldFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(verhandlungGeduldFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.verhandlungGeduld?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleVerhandlungGeduldNeuesSpiel(spielstand());
    const s2 = stempleVerhandlungGeduld(spielstand([], 2, { verhandlungGeduld: s1.seasonState.verhandlungGeduld }));
    expect(s2.seasonState.verhandlungGeduld).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(verhandlungGeduldFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleVerhandlungGeduldNeuesSpiel(spielstand());
    process.env.OLY_VERHANDLUNG_GEDULD = "alt";
    const zurueck = stempleVerhandlungGeduld({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(verhandlungGeduldFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(verhandlungGeduldFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.verhandlungGeduld?.ursprung).toBe("neu");
    delete process.env.OLY_VERHANDLUNG_GEDULD;
    const wieder = stempleVerhandlungGeduld({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(verhandlungGeduldFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(verhandlungGeduldFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleVerhandlungGeduld(leer)).toBe(leer);
    expect(stempleVerhandlungGeduldNeuesSpiel(leer)).toBe(leer);
  });
});
