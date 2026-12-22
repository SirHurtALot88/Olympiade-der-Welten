import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { auslandDirektkaufFuer, auslandDirektkaufSchalter, stempleAuslandDirektkauf, stempleAuslandDirektkaufNeuesSpiel } from "@/lib/resolve/ausland-direktkauf";

const ENV = ["OLY_AUSLAND_DIREKTKAUF", "NEXT_PUBLIC_OLY_AUSLAND_DIREKTKAUF"] as const;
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

describe("auslandDirektkauf: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(auslandDirektkaufSchalter()).toBe("neu");
    process.env.OLY_AUSLAND_DIREKTKAUF = "alt";
    expect(auslandDirektkaufSchalter()).toBe("alt");
    process.env.OLY_AUSLAND_DIREKTKAUF = "alt-sofort";
    expect(auslandDirektkaufSchalter()).toBe("alt");
    process.env.OLY_AUSLAND_DIREKTKAUF = "irgendwas";
    expect(auslandDirektkaufSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleAuslandDirektkaufNeuesSpiel(spielstand());
    expect(gs.seasonState.auslandDirektkauf).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleAuslandDirektkaufNeuesSpiel(gs)).toBe(gs);
    expect(stempleAuslandDirektkauf(gs)).toBe(gs);
    expect(auslandDirektkaufFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_AUSLAND_DIREKTKAUF = "alt";
    const gs = stempleAuslandDirektkaufNeuesSpiel(spielstand());
    expect(auslandDirektkaufFuer(gs)).toBe("alt");
    delete process.env.OLY_AUSLAND_DIREKTKAUF;
    const spaeter = stempleAuslandDirektkauf(spielstand([], 2, { auslandDirektkauf: gs.seasonState.auslandDirektkauf }));
    expect(auslandDirektkaufFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.auslandDirektkauf?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(auslandDirektkaufFuer(gs)).toBe("alt");
      const gestempelt = stempleAuslandDirektkauf(gs);
      expect(auslandDirektkaufFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(auslandDirektkaufFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.auslandDirektkauf?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleAuslandDirektkaufNeuesSpiel(spielstand());
    const s2 = stempleAuslandDirektkauf(spielstand([], 2, { auslandDirektkauf: s1.seasonState.auslandDirektkauf }));
    expect(s2.seasonState.auslandDirektkauf).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(auslandDirektkaufFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleAuslandDirektkaufNeuesSpiel(spielstand());
    process.env.OLY_AUSLAND_DIREKTKAUF = "alt";
    const zurueck = stempleAuslandDirektkauf({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(auslandDirektkaufFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(auslandDirektkaufFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.auslandDirektkauf?.ursprung).toBe("neu");
    delete process.env.OLY_AUSLAND_DIREKTKAUF;
    const wieder = stempleAuslandDirektkauf({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(auslandDirektkaufFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(auslandDirektkaufFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleAuslandDirektkauf(leer)).toBe(leer);
    expect(stempleAuslandDirektkaufNeuesSpiel(leer)).toBe(leer);
  });
});
