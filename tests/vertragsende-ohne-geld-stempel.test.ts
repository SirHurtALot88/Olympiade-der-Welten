import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { GameState } from "@/lib/data/olyDataTypes";
import { vertragsendeOhneGeldFuer, vertragsendeOhneGeldSchalter, stempleVertragsendeOhneGeld, stempleVertragsendeOhneGeldNeuesSpiel } from "@/lib/resolve/vertragsende-ohne-geld";

const ENV = ["OLY_VERTRAGSENDE_OHNE_GELD", "NEXT_PUBLIC_OLY_VERTRAGSENDE_OHNE_GELD"] as const;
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

describe("vertragsendeOhneGeld: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(vertragsendeOhneGeldSchalter()).toBe("neu");
    process.env.OLY_VERTRAGSENDE_OHNE_GELD = "alt";
    expect(vertragsendeOhneGeldSchalter()).toBe("alt");
    process.env.OLY_VERTRAGSENDE_OHNE_GELD = "alt-sofort";
    expect(vertragsendeOhneGeldSchalter()).toBe("alt");
    process.env.OLY_VERTRAGSENDE_OHNE_GELD = "irgendwas";
    expect(vertragsendeOhneGeldSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleVertragsendeOhneGeldNeuesSpiel(spielstand());
    expect(gs.seasonState.vertragsendeOhneGeld).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleVertragsendeOhneGeldNeuesSpiel(gs)).toBe(gs);
    expect(stempleVertragsendeOhneGeld(gs)).toBe(gs);
    expect(vertragsendeOhneGeldFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_VERTRAGSENDE_OHNE_GELD = "alt";
    const gs = stempleVertragsendeOhneGeldNeuesSpiel(spielstand());
    expect(vertragsendeOhneGeldFuer(gs)).toBe("alt");
    delete process.env.OLY_VERTRAGSENDE_OHNE_GELD;
    const spaeter = stempleVertragsendeOhneGeld(spielstand([], 2, { vertragsendeOhneGeld: gs.seasonState.vertragsendeOhneGeld }));
    expect(vertragsendeOhneGeldFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.vertragsendeOhneGeld?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(vertragsendeOhneGeldFuer(gs)).toBe("alt");
      const gestempelt = stempleVertragsendeOhneGeld(gs);
      expect(vertragsendeOhneGeldFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(vertragsendeOhneGeldFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.vertragsendeOhneGeld?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleVertragsendeOhneGeldNeuesSpiel(spielstand());
    const s2 = stempleVertragsendeOhneGeld(spielstand([], 2, { vertragsendeOhneGeld: s1.seasonState.vertragsendeOhneGeld }));
    expect(s2.seasonState.vertragsendeOhneGeld).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(vertragsendeOhneGeldFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleVertragsendeOhneGeldNeuesSpiel(spielstand());
    process.env.OLY_VERTRAGSENDE_OHNE_GELD = "alt";
    const zurueck = stempleVertragsendeOhneGeld({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as unknown as GameState);
    expect(vertragsendeOhneGeldFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(vertragsendeOhneGeldFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.vertragsendeOhneGeld?.ursprung).toBe("neu");
    delete process.env.OLY_VERTRAGSENDE_OHNE_GELD;
    const wieder = stempleVertragsendeOhneGeld({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...(zurueck.seasonState.matchdayResults ?? []), { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as unknown as GameState);
    expect(vertragsendeOhneGeldFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(vertragsendeOhneGeldFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleVertragsendeOhneGeld(leer)).toBe(leer);
    expect(stempleVertragsendeOhneGeldNeuesSpiel(leer)).toBe(leer);
  });
});

