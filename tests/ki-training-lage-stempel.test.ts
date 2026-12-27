import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { kiTrainingLageFuer, kiTrainingLageSchalter, stempleKiTrainingLage, stempleKiTrainingLageNeuesSpiel } from "@/lib/resolve/ki-training-lage";

const ENV = ["OLY_KI_TRAINING_LAGE", "NEXT_PUBLIC_OLY_KI_TRAINING_LAGE"] as const;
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

describe("kiTrainingLage: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(kiTrainingLageSchalter()).toBe("neu");
    process.env.OLY_KI_TRAINING_LAGE = "alt";
    expect(kiTrainingLageSchalter()).toBe("alt");
    process.env.OLY_KI_TRAINING_LAGE = "alt-sofort";
    expect(kiTrainingLageSchalter()).toBe("alt");
    process.env.OLY_KI_TRAINING_LAGE = "irgendwas";
    expect(kiTrainingLageSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleKiTrainingLageNeuesSpiel(spielstand());
    expect(gs.seasonState.kiTrainingLage).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleKiTrainingLageNeuesSpiel(gs)).toBe(gs);
    expect(stempleKiTrainingLage(gs)).toBe(gs);
    expect(kiTrainingLageFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_KI_TRAINING_LAGE = "alt";
    const gs = stempleKiTrainingLageNeuesSpiel(spielstand());
    expect(kiTrainingLageFuer(gs)).toBe("alt");
    delete process.env.OLY_KI_TRAINING_LAGE;
    const spaeter = stempleKiTrainingLage(spielstand([], 2, { kiTrainingLage: gs.seasonState.kiTrainingLage }));
    expect(kiTrainingLageFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.kiTrainingLage?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(kiTrainingLageFuer(gs)).toBe("alt");
      const gestempelt = stempleKiTrainingLage(gs);
      expect(kiTrainingLageFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(kiTrainingLageFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.kiTrainingLage?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleKiTrainingLageNeuesSpiel(spielstand());
    const s2 = stempleKiTrainingLage(spielstand([], 2, { kiTrainingLage: s1.seasonState.kiTrainingLage }));
    expect(s2.seasonState.kiTrainingLage).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(kiTrainingLageFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleKiTrainingLageNeuesSpiel(spielstand());
    process.env.OLY_KI_TRAINING_LAGE = "alt";
    const zurueck = stempleKiTrainingLage({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(kiTrainingLageFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(kiTrainingLageFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.kiTrainingLage?.ursprung).toBe("neu");
    delete process.env.OLY_KI_TRAINING_LAGE;
    const wieder = stempleKiTrainingLage({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(kiTrainingLageFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(kiTrainingLageFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleKiTrainingLage(leer)).toBe(leer);
    expect(stempleKiTrainingLageNeuesSpiel(leer)).toBe(leer);
  });
});
