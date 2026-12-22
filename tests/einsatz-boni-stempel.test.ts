import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { einsatzBoniFuer, einsatzBoniSchalter, stempleEinsatzBoni, stempleEinsatzBoniNeuesSpiel } from "@/lib/resolve/einsatz-boni";

const ENV = ["OLY_EINSATZ_BONI", "NEXT_PUBLIC_OLY_EINSATZ_BONI"] as const;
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

describe("einsatzBoni: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(einsatzBoniSchalter()).toBe("neu");
    process.env.OLY_EINSATZ_BONI = "alt";
    expect(einsatzBoniSchalter()).toBe("alt");
    process.env.OLY_EINSATZ_BONI = "alt-sofort";
    expect(einsatzBoniSchalter()).toBe("alt");
    process.env.OLY_EINSATZ_BONI = "irgendwas";
    expect(einsatzBoniSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleEinsatzBoniNeuesSpiel(spielstand());
    expect(gs.seasonState.einsatzBoni).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleEinsatzBoniNeuesSpiel(gs)).toBe(gs);
    expect(stempleEinsatzBoni(gs)).toBe(gs);
    expect(einsatzBoniFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_EINSATZ_BONI = "alt";
    const gs = stempleEinsatzBoniNeuesSpiel(spielstand());
    expect(einsatzBoniFuer(gs)).toBe("alt");
    delete process.env.OLY_EINSATZ_BONI;
    const spaeter = stempleEinsatzBoni(spielstand([], 2, { einsatzBoni: gs.seasonState.einsatzBoni }));
    expect(einsatzBoniFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.einsatzBoni?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(einsatzBoniFuer(gs)).toBe("alt");
      const gestempelt = stempleEinsatzBoni(gs);
      expect(einsatzBoniFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(einsatzBoniFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.einsatzBoni?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleEinsatzBoniNeuesSpiel(spielstand());
    const s2 = stempleEinsatzBoni(spielstand([], 2, { einsatzBoni: s1.seasonState.einsatzBoni }));
    expect(s2.seasonState.einsatzBoni).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(einsatzBoniFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleEinsatzBoniNeuesSpiel(spielstand());
    process.env.OLY_EINSATZ_BONI = "alt";
    const zurueck = stempleEinsatzBoni({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(einsatzBoniFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(einsatzBoniFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.einsatzBoni?.ursprung).toBe("neu");
    delete process.env.OLY_EINSATZ_BONI;
    const wieder = stempleEinsatzBoni({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(einsatzBoniFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(einsatzBoniFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleEinsatzBoni(leer)).toBe(leer);
    expect(stempleEinsatzBoniNeuesSpiel(leer)).toBe(leer);
  });
});
