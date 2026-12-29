import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { kiKlubPflegeFuer, kiKlubPflegeSchalter, stempleKiKlubPflege, stempleKiKlubPflegeNeuesSpiel } from "@/lib/resolve/ki-klub-pflege";

const ENV = ["OLY_KI_KLUB_PFLEGE", "NEXT_PUBLIC_OLY_KI_KLUB_PFLEGE"] as const;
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

describe("kiKlubPflege: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(kiKlubPflegeSchalter()).toBe("neu");
    process.env.OLY_KI_KLUB_PFLEGE = "alt";
    expect(kiKlubPflegeSchalter()).toBe("alt");
    process.env.OLY_KI_KLUB_PFLEGE = "alt-sofort";
    expect(kiKlubPflegeSchalter()).toBe("alt");
    process.env.OLY_KI_KLUB_PFLEGE = "irgendwas";
    expect(kiKlubPflegeSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleKiKlubPflegeNeuesSpiel(spielstand());
    expect(gs.seasonState.kiKlubPflege).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleKiKlubPflegeNeuesSpiel(gs)).toBe(gs);
    expect(stempleKiKlubPflege(gs)).toBe(gs);
    expect(kiKlubPflegeFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_KI_KLUB_PFLEGE = "alt";
    const gs = stempleKiKlubPflegeNeuesSpiel(spielstand());
    expect(kiKlubPflegeFuer(gs)).toBe("alt");
    delete process.env.OLY_KI_KLUB_PFLEGE;
    const spaeter = stempleKiKlubPflege(spielstand([], 2, { kiKlubPflege: gs.seasonState.kiKlubPflege }));
    expect(kiKlubPflegeFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.kiKlubPflege?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(kiKlubPflegeFuer(gs)).toBe("alt");
      const gestempelt = stempleKiKlubPflege(gs);
      expect(kiKlubPflegeFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(kiKlubPflegeFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.kiKlubPflege?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleKiKlubPflegeNeuesSpiel(spielstand());
    const s2 = stempleKiKlubPflege(spielstand([], 2, { kiKlubPflege: s1.seasonState.kiKlubPflege }));
    expect(s2.seasonState.kiKlubPflege).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(kiKlubPflegeFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleKiKlubPflegeNeuesSpiel(spielstand());
    process.env.OLY_KI_KLUB_PFLEGE = "alt";
    const zurueck = stempleKiKlubPflege({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(kiKlubPflegeFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(kiKlubPflegeFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.kiKlubPflege?.ursprung).toBe("neu");
    delete process.env.OLY_KI_KLUB_PFLEGE;
    const wieder = stempleKiKlubPflege({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(kiKlubPflegeFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(kiKlubPflegeFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleKiKlubPflege(leer)).toBe(leer);
    expect(stempleKiKlubPflegeNeuesSpiel(leer)).toBe(leer);
  });
});
