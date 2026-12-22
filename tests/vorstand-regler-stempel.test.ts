import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { vorstandReglerFuer, vorstandReglerSchalter, stempleVorstandRegler, stempleVorstandReglerNeuesSpiel } from "@/lib/resolve/vorstand-regler";

const ENV = ["OLY_VORSTAND_REGLER", "NEXT_PUBLIC_OLY_VORSTAND_REGLER"] as const;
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

describe("vorstandRegler: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(vorstandReglerSchalter()).toBe("neu");
    process.env.OLY_VORSTAND_REGLER = "alt";
    expect(vorstandReglerSchalter()).toBe("alt");
    process.env.OLY_VORSTAND_REGLER = "alt-sofort";
    expect(vorstandReglerSchalter()).toBe("alt");
    process.env.OLY_VORSTAND_REGLER = "irgendwas";
    expect(vorstandReglerSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleVorstandReglerNeuesSpiel(spielstand());
    expect(gs.seasonState.vorstandRegler).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleVorstandReglerNeuesSpiel(gs)).toBe(gs);
    expect(stempleVorstandRegler(gs)).toBe(gs);
    expect(vorstandReglerFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_VORSTAND_REGLER = "alt";
    const gs = stempleVorstandReglerNeuesSpiel(spielstand());
    expect(vorstandReglerFuer(gs)).toBe("alt");
    delete process.env.OLY_VORSTAND_REGLER;
    const spaeter = stempleVorstandRegler(spielstand([], 2, { vorstandRegler: gs.seasonState.vorstandRegler }));
    expect(vorstandReglerFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.vorstandRegler?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(vorstandReglerFuer(gs)).toBe("alt");
      const gestempelt = stempleVorstandRegler(gs);
      expect(vorstandReglerFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(vorstandReglerFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.vorstandRegler?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleVorstandReglerNeuesSpiel(spielstand());
    const s2 = stempleVorstandRegler(spielstand([], 2, { vorstandRegler: s1.seasonState.vorstandRegler }));
    expect(s2.seasonState.vorstandRegler).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(vorstandReglerFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleVorstandReglerNeuesSpiel(spielstand());
    process.env.OLY_VORSTAND_REGLER = "alt";
    const zurueck = stempleVorstandRegler({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(vorstandReglerFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(vorstandReglerFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.vorstandRegler?.ursprung).toBe("neu");
    delete process.env.OLY_VORSTAND_REGLER;
    const wieder = stempleVorstandRegler({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(vorstandReglerFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(vorstandReglerFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleVorstandRegler(leer)).toBe(leer);
    expect(stempleVorstandReglerNeuesSpiel(leer)).toBe(leer);
  });
});
