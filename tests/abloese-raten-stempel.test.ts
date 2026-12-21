import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { abloeseRatenFuer, abloeseRatenSchalter, stempleAbloeseRaten, stempleAbloeseRatenNeuesSpiel } from "@/lib/resolve/abloese-raten";

const ENV = ["OLY_ABLOESE_RATEN", "NEXT_PUBLIC_OLY_ABLOESE_RATEN"] as const;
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

describe("abloeseRaten: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(abloeseRatenSchalter()).toBe("neu");
    process.env.OLY_ABLOESE_RATEN = "alt";
    expect(abloeseRatenSchalter()).toBe("alt");
    process.env.OLY_ABLOESE_RATEN = "alt-sofort";
    expect(abloeseRatenSchalter()).toBe("alt");
    process.env.OLY_ABLOESE_RATEN = "irgendwas";
    expect(abloeseRatenSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleAbloeseRatenNeuesSpiel(spielstand());
    expect(gs.seasonState.abloeseRaten).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleAbloeseRatenNeuesSpiel(gs)).toBe(gs);
    expect(stempleAbloeseRaten(gs)).toBe(gs);
    expect(abloeseRatenFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_ABLOESE_RATEN = "alt";
    const gs = stempleAbloeseRatenNeuesSpiel(spielstand());
    expect(abloeseRatenFuer(gs)).toBe("alt");
    delete process.env.OLY_ABLOESE_RATEN;
    const spaeter = stempleAbloeseRaten(spielstand([], 2, { abloeseRaten: gs.seasonState.abloeseRaten }));
    expect(abloeseRatenFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.abloeseRaten?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(abloeseRatenFuer(gs)).toBe("alt");
      const gestempelt = stempleAbloeseRaten(gs);
      expect(abloeseRatenFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(abloeseRatenFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.abloeseRaten?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleAbloeseRatenNeuesSpiel(spielstand());
    const s2 = stempleAbloeseRaten(spielstand([], 2, { abloeseRaten: s1.seasonState.abloeseRaten }));
    expect(s2.seasonState.abloeseRaten).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(abloeseRatenFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleAbloeseRatenNeuesSpiel(spielstand());
    process.env.OLY_ABLOESE_RATEN = "alt";
    const zurueck = stempleAbloeseRaten({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(abloeseRatenFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(abloeseRatenFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.abloeseRaten?.ursprung).toBe("neu");
    delete process.env.OLY_ABLOESE_RATEN;
    const wieder = stempleAbloeseRaten({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(abloeseRatenFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(abloeseRatenFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleAbloeseRaten(leer)).toBe(leer);
    expect(stempleAbloeseRatenNeuesSpiel(leer)).toBe(leer);
  });
});
