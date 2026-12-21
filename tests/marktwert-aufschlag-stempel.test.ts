import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { marktwertAufschlagFuer, marktwertAufschlagSchalter, stempleMarktwertAufschlag, stempleMarktwertAufschlagNeuesSpiel } from "@/lib/resolve/marktwert-aufschlag";

const ENV = ["OLY_MARKTWERT_AUFSCHLAG", "NEXT_PUBLIC_OLY_MARKTWERT_AUFSCHLAG"] as const;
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

describe("marktwertAufschlag: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(marktwertAufschlagSchalter()).toBe("neu");
    process.env.OLY_MARKTWERT_AUFSCHLAG = "alt";
    expect(marktwertAufschlagSchalter()).toBe("alt");
    process.env.OLY_MARKTWERT_AUFSCHLAG = "alt-sofort";
    expect(marktwertAufschlagSchalter()).toBe("alt");
    process.env.OLY_MARKTWERT_AUFSCHLAG = "irgendwas";
    expect(marktwertAufschlagSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleMarktwertAufschlagNeuesSpiel(spielstand());
    expect(gs.seasonState.marktwertAufschlag).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleMarktwertAufschlagNeuesSpiel(gs)).toBe(gs);
    expect(stempleMarktwertAufschlag(gs)).toBe(gs);
    expect(marktwertAufschlagFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_MARKTWERT_AUFSCHLAG = "alt";
    const gs = stempleMarktwertAufschlagNeuesSpiel(spielstand());
    expect(marktwertAufschlagFuer(gs)).toBe("alt");
    delete process.env.OLY_MARKTWERT_AUFSCHLAG;
    const spaeter = stempleMarktwertAufschlag(spielstand([], 2, { marktwertAufschlag: gs.seasonState.marktwertAufschlag }));
    expect(marktwertAufschlagFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.marktwertAufschlag?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(marktwertAufschlagFuer(gs)).toBe("alt");
      const gestempelt = stempleMarktwertAufschlag(gs);
      expect(marktwertAufschlagFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(marktwertAufschlagFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.marktwertAufschlag?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleMarktwertAufschlagNeuesSpiel(spielstand());
    const s2 = stempleMarktwertAufschlag(spielstand([], 2, { marktwertAufschlag: s1.seasonState.marktwertAufschlag }));
    expect(s2.seasonState.marktwertAufschlag).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(marktwertAufschlagFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleMarktwertAufschlagNeuesSpiel(spielstand());
    process.env.OLY_MARKTWERT_AUFSCHLAG = "alt";
    const zurueck = stempleMarktwertAufschlag({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(marktwertAufschlagFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(marktwertAufschlagFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.marktwertAufschlag?.ursprung).toBe("neu");
    delete process.env.OLY_MARKTWERT_AUFSCHLAG;
    const wieder = stempleMarktwertAufschlag({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(marktwertAufschlagFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(marktwertAufschlagFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleMarktwertAufschlag(leer)).toBe(leer);
    expect(stempleMarktwertAufschlagNeuesSpiel(leer)).toBe(leer);
  });
});
