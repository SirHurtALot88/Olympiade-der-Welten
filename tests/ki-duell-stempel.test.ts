import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { kiDuellFuer, kiDuellSchalter, stempleKiDuell, stempleKiDuellNeuesSpiel } from "@/lib/resolve/ki-duell";

const ENV = ["OLY_KI_DUELL", "NEXT_PUBLIC_OLY_KI_DUELL"] as const;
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

describe("kiDuell: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(kiDuellSchalter()).toBe("neu");
    process.env.OLY_KI_DUELL = "alt";
    expect(kiDuellSchalter()).toBe("alt");
    process.env.OLY_KI_DUELL = "alt-sofort";
    expect(kiDuellSchalter()).toBe("alt");
    process.env.OLY_KI_DUELL = "irgendwas";
    expect(kiDuellSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleKiDuellNeuesSpiel(spielstand());
    expect(gs.seasonState.kiDuell).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleKiDuellNeuesSpiel(gs)).toBe(gs);
    expect(stempleKiDuell(gs)).toBe(gs);
    expect(kiDuellFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_KI_DUELL = "alt";
    const gs = stempleKiDuellNeuesSpiel(spielstand());
    expect(kiDuellFuer(gs)).toBe("alt");
    delete process.env.OLY_KI_DUELL;
    const spaeter = stempleKiDuell(spielstand([], 2, { kiDuell: gs.seasonState.kiDuell }));
    expect(kiDuellFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.kiDuell?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(kiDuellFuer(gs)).toBe("alt");
      const gestempelt = stempleKiDuell(gs);
      expect(kiDuellFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(kiDuellFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.kiDuell?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleKiDuellNeuesSpiel(spielstand());
    const s2 = stempleKiDuell(spielstand([], 2, { kiDuell: s1.seasonState.kiDuell }));
    expect(s2.seasonState.kiDuell).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(kiDuellFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleKiDuellNeuesSpiel(spielstand());
    process.env.OLY_KI_DUELL = "alt";
    const zurueck = stempleKiDuell({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(kiDuellFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(kiDuellFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.kiDuell?.ursprung).toBe("neu");
    delete process.env.OLY_KI_DUELL;
    const wieder = stempleKiDuell({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(kiDuellFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(kiDuellFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleKiDuell(leer)).toBe(leer);
    expect(stempleKiDuellNeuesSpiel(leer)).toBe(leer);
  });
});
