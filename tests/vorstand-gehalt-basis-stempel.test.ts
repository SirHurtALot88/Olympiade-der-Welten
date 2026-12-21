import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { vorstandGehaltBasisFuer, vorstandGehaltBasisSchalter, stempleVorstandGehaltBasis, stempleVorstandGehaltBasisNeuesSpiel } from "@/lib/resolve/vorstand-gehalt-basis";

const ENV = ["OLY_VORSTAND_GEHALT_BASIS", "NEXT_PUBLIC_OLY_VORSTAND_GEHALT_BASIS"] as const;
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

describe("vorstandGehaltBasis: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(vorstandGehaltBasisSchalter()).toBe("neu");
    process.env.OLY_VORSTAND_GEHALT_BASIS = "alt";
    expect(vorstandGehaltBasisSchalter()).toBe("alt");
    process.env.OLY_VORSTAND_GEHALT_BASIS = "alt-sofort";
    expect(vorstandGehaltBasisSchalter()).toBe("alt");
    process.env.OLY_VORSTAND_GEHALT_BASIS = "irgendwas";
    expect(vorstandGehaltBasisSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleVorstandGehaltBasisNeuesSpiel(spielstand());
    expect(gs.seasonState.vorstandGehaltBasis).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu", quote: "dynamisch" });
    expect(stempleVorstandGehaltBasisNeuesSpiel(gs)).toBe(gs);
    expect(stempleVorstandGehaltBasis(gs)).toBe(gs);
    expect(vorstandGehaltBasisFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_VORSTAND_GEHALT_BASIS = "alt";
    const gs = stempleVorstandGehaltBasisNeuesSpiel(spielstand());
    expect(vorstandGehaltBasisFuer(gs)).toBe("alt");
    delete process.env.OLY_VORSTAND_GEHALT_BASIS;
    const spaeter = stempleVorstandGehaltBasis(spielstand([], 2, { vorstandGehaltBasis: gs.seasonState.vorstandGehaltBasis }));
    expect(vorstandGehaltBasisFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.vorstandGehaltBasis?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(vorstandGehaltBasisFuer(gs)).toBe("alt");
      const gestempelt = stempleVorstandGehaltBasis(gs);
      expect(vorstandGehaltBasisFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(vorstandGehaltBasisFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.vorstandGehaltBasis?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleVorstandGehaltBasisNeuesSpiel(spielstand());
    const s2 = stempleVorstandGehaltBasis(spielstand([], 2, { vorstandGehaltBasis: s1.seasonState.vorstandGehaltBasis }));
    expect(s2.seasonState.vorstandGehaltBasis).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu", quote: "dynamisch" });
    expect(vorstandGehaltBasisFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleVorstandGehaltBasisNeuesSpiel(spielstand());
    process.env.OLY_VORSTAND_GEHALT_BASIS = "alt";
    const zurueck = stempleVorstandGehaltBasis({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(vorstandGehaltBasisFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(vorstandGehaltBasisFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.vorstandGehaltBasis?.ursprung).toBe("neu");
    delete process.env.OLY_VORSTAND_GEHALT_BASIS;
    const wieder = stempleVorstandGehaltBasis({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(vorstandGehaltBasisFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(vorstandGehaltBasisFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleVorstandGehaltBasis(leer)).toBe(leer);
    expect(stempleVorstandGehaltBasisNeuesSpiel(leer)).toBe(leer);
  });
});
