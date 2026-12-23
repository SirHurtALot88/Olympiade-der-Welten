import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { auslandBesteFreieFuer, auslandBesteFreieSchalter, stempleAuslandBesteFreie, stempleAuslandBesteFreieNeuesSpiel } from "@/lib/resolve/ausland-beste-freie";

const ENV = ["OLY_AUSLAND_BESTE_FREIE", "NEXT_PUBLIC_OLY_AUSLAND_BESTE_FREIE"] as const;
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

describe("auslandBesteFreie: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(auslandBesteFreieSchalter()).toBe("neu");
    process.env.OLY_AUSLAND_BESTE_FREIE = "alt";
    expect(auslandBesteFreieSchalter()).toBe("alt");
    process.env.OLY_AUSLAND_BESTE_FREIE = "alt-sofort";
    expect(auslandBesteFreieSchalter()).toBe("alt");
    process.env.OLY_AUSLAND_BESTE_FREIE = "irgendwas";
    expect(auslandBesteFreieSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleAuslandBesteFreieNeuesSpiel(spielstand());
    expect(gs.seasonState.auslandBesteFreie).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleAuslandBesteFreieNeuesSpiel(gs)).toBe(gs);
    expect(stempleAuslandBesteFreie(gs)).toBe(gs);
    expect(auslandBesteFreieFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_AUSLAND_BESTE_FREIE = "alt";
    const gs = stempleAuslandBesteFreieNeuesSpiel(spielstand());
    expect(auslandBesteFreieFuer(gs)).toBe("alt");
    delete process.env.OLY_AUSLAND_BESTE_FREIE;
    const spaeter = stempleAuslandBesteFreie(spielstand([], 2, { auslandBesteFreie: gs.seasonState.auslandBesteFreie }));
    expect(auslandBesteFreieFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.auslandBesteFreie?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(auslandBesteFreieFuer(gs)).toBe("alt");
      const gestempelt = stempleAuslandBesteFreie(gs);
      expect(auslandBesteFreieFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(auslandBesteFreieFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.auslandBesteFreie?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleAuslandBesteFreieNeuesSpiel(spielstand());
    const s2 = stempleAuslandBesteFreie(spielstand([], 2, { auslandBesteFreie: s1.seasonState.auslandBesteFreie }));
    expect(s2.seasonState.auslandBesteFreie).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(auslandBesteFreieFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleAuslandBesteFreieNeuesSpiel(spielstand());
    process.env.OLY_AUSLAND_BESTE_FREIE = "alt";
    const zurueck = stempleAuslandBesteFreie({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(auslandBesteFreieFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(auslandBesteFreieFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.auslandBesteFreie?.ursprung).toBe("neu");
    delete process.env.OLY_AUSLAND_BESTE_FREIE;
    const wieder = stempleAuslandBesteFreie({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(auslandBesteFreieFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(auslandBesteFreieFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleAuslandBesteFreie(leer)).toBe(leer);
    expect(stempleAuslandBesteFreieNeuesSpiel(leer)).toBe(leer);
  });
});
