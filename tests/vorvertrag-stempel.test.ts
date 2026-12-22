import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { GameState } from "@/lib/data/olyDataTypes";
import { vorvertragFuer, vorvertragSchalter, stempleVorvertrag, stempleVorvertragNeuesSpiel } from "@/lib/resolve/vorvertrag";

const ENV = ["OLY_VORVERTRAG", "NEXT_PUBLIC_OLY_VORVERTRAG"] as const;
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

describe("vorvertrag: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(vorvertragSchalter()).toBe("neu");
    process.env.OLY_VORVERTRAG = "alt";
    expect(vorvertragSchalter()).toBe("alt");
    process.env.OLY_VORVERTRAG = "alt-sofort";
    expect(vorvertragSchalter()).toBe("alt");
    process.env.OLY_VORVERTRAG = "irgendwas";
    expect(vorvertragSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleVorvertragNeuesSpiel(spielstand());
    expect(gs.seasonState.vorvertrag).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleVorvertragNeuesSpiel(gs)).toBe(gs);
    expect(stempleVorvertrag(gs)).toBe(gs);
    expect(vorvertragFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_VORVERTRAG = "alt";
    const gs = stempleVorvertragNeuesSpiel(spielstand());
    expect(vorvertragFuer(gs)).toBe("alt");
    delete process.env.OLY_VORVERTRAG;
    const spaeter = stempleVorvertrag(spielstand([], 2, { vorvertrag: gs.seasonState.vorvertrag }));
    expect(vorvertragFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.vorvertrag?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(vorvertragFuer(gs)).toBe("alt");
      const gestempelt = stempleVorvertrag(gs);
      expect(vorvertragFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(vorvertragFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.vorvertrag?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleVorvertragNeuesSpiel(spielstand());
    const s2 = stempleVorvertrag(spielstand([], 2, { vorvertrag: s1.seasonState.vorvertrag }));
    expect(s2.seasonState.vorvertrag).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(vorvertragFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleVorvertragNeuesSpiel(spielstand());
    process.env.OLY_VORVERTRAG = "alt";
    const zurueck = stempleVorvertrag({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as unknown as GameState);
    expect(vorvertragFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(vorvertragFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.vorvertrag?.ursprung).toBe("neu");
    delete process.env.OLY_VORVERTRAG;
    const wieder = stempleVorvertrag({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...(zurueck.seasonState.matchdayResults ?? []), { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as unknown as GameState);
    expect(vorvertragFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(vorvertragFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleVorvertrag(leer)).toBe(leer);
    expect(stempleVorvertragNeuesSpiel(leer)).toBe(leer);
  });
});

