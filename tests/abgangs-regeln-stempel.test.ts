import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { GameState } from "@/lib/data/olyDataTypes";
import { abgangsRegelnFuer, abgangsRegelnSchalter, stempleAbgangsRegeln, stempleAbgangsRegelnNeuesSpiel } from "@/lib/resolve/abgangs-regeln";

const ENV = ["OLY_ABGANGS_REGELN", "NEXT_PUBLIC_OLY_ABGANGS_REGELN"] as const;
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
  } as unknown as GameState;
}

describe("abgangsRegeln: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(abgangsRegelnSchalter()).toBe("neu");
    process.env.OLY_ABGANGS_REGELN = "alt";
    expect(abgangsRegelnSchalter()).toBe("alt");
    process.env.OLY_ABGANGS_REGELN = "alt-sofort";
    expect(abgangsRegelnSchalter()).toBe("alt");
    process.env.OLY_ABGANGS_REGELN = "irgendwas";
    expect(abgangsRegelnSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleAbgangsRegelnNeuesSpiel(spielstand());
    expect(gs.seasonState.abgangsRegeln).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleAbgangsRegelnNeuesSpiel(gs)).toBe(gs);
    expect(stempleAbgangsRegeln(gs)).toBe(gs);
    expect(abgangsRegelnFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_ABGANGS_REGELN = "alt";
    const gs = stempleAbgangsRegelnNeuesSpiel(spielstand());
    expect(abgangsRegelnFuer(gs)).toBe("alt");
    delete process.env.OLY_ABGANGS_REGELN;
    const spaeter = stempleAbgangsRegeln(spielstand([], 2, { abgangsRegeln: gs.seasonState.abgangsRegeln }));
    expect(abgangsRegelnFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.abgangsRegeln?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(abgangsRegelnFuer(gs)).toBe("alt");
      const gestempelt = stempleAbgangsRegeln(gs);
      expect(abgangsRegelnFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(abgangsRegelnFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.abgangsRegeln?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleAbgangsRegelnNeuesSpiel(spielstand());
    const s2 = stempleAbgangsRegeln(spielstand([], 2, { abgangsRegeln: s1.seasonState.abgangsRegeln }));
    expect(s2.seasonState.abgangsRegeln).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(abgangsRegelnFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleAbgangsRegelnNeuesSpiel(spielstand());
    process.env.OLY_ABGANGS_REGELN = "alt";
    const zurueck = stempleAbgangsRegeln({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as unknown as GameState);
    expect(abgangsRegelnFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(abgangsRegelnFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.abgangsRegeln?.ursprung).toBe("neu");
    delete process.env.OLY_ABGANGS_REGELN;
    const wieder = stempleAbgangsRegeln({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...(zurueck.seasonState.matchdayResults ?? []), { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as unknown as GameState);
    expect(abgangsRegelnFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(abgangsRegelnFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleAbgangsRegeln(leer)).toBe(leer);
    expect(stempleAbgangsRegelnNeuesSpiel(leer)).toBe(leer);
  });
});

