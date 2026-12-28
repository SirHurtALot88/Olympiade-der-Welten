import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { auslandLeiheFuer, auslandLeiheSchalter, stempleAuslandLeihe, stempleAuslandLeiheNeuesSpiel } from "@/lib/resolve/ausland-leihe";

const ENV = ["OLY_AUSLAND_LEIHE", "NEXT_PUBLIC_OLY_AUSLAND_LEIHE"] as const;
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

describe("auslandLeihe: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(auslandLeiheSchalter()).toBe("neu");
    process.env.OLY_AUSLAND_LEIHE = "alt";
    expect(auslandLeiheSchalter()).toBe("alt");
    process.env.OLY_AUSLAND_LEIHE = "alt-sofort";
    expect(auslandLeiheSchalter()).toBe("alt");
    process.env.OLY_AUSLAND_LEIHE = "irgendwas";
    expect(auslandLeiheSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleAuslandLeiheNeuesSpiel(spielstand());
    expect(gs.seasonState.auslandLeihe).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleAuslandLeiheNeuesSpiel(gs)).toBe(gs);
    expect(stempleAuslandLeihe(gs)).toBe(gs);
    expect(auslandLeiheFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_AUSLAND_LEIHE = "alt";
    const gs = stempleAuslandLeiheNeuesSpiel(spielstand());
    expect(auslandLeiheFuer(gs)).toBe("alt");
    delete process.env.OLY_AUSLAND_LEIHE;
    const spaeter = stempleAuslandLeihe(spielstand([], 2, { auslandLeihe: gs.seasonState.auslandLeihe }));
    expect(auslandLeiheFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.auslandLeihe?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(auslandLeiheFuer(gs)).toBe("alt");
      const gestempelt = stempleAuslandLeihe(gs);
      expect(auslandLeiheFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(auslandLeiheFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.auslandLeihe?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleAuslandLeiheNeuesSpiel(spielstand());
    const s2 = stempleAuslandLeihe(spielstand([], 2, { auslandLeihe: s1.seasonState.auslandLeihe }));
    expect(s2.seasonState.auslandLeihe).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(auslandLeiheFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleAuslandLeiheNeuesSpiel(spielstand());
    process.env.OLY_AUSLAND_LEIHE = "alt";
    const zurueck = stempleAuslandLeihe({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(auslandLeiheFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(auslandLeiheFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.auslandLeihe?.ursprung).toBe("neu");
    delete process.env.OLY_AUSLAND_LEIHE;
    const wieder = stempleAuslandLeihe({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(auslandLeiheFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(auslandLeiheFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleAuslandLeihe(leer)).toBe(leer);
    expect(stempleAuslandLeiheNeuesSpiel(leer)).toBe(leer);
  });
});
