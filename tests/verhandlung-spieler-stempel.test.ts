import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { verhandlungSpielerFuer, verhandlungSpielerSchalter, stempleVerhandlungSpieler, stempleVerhandlungSpielerNeuesSpiel } from "@/lib/resolve/verhandlung-spieler";

const ENV = ["OLY_VERHANDLUNG_SPIELER", "NEXT_PUBLIC_OLY_VERHANDLUNG_SPIELER"] as const;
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

describe("verhandlungSpieler: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(verhandlungSpielerSchalter()).toBe("neu");
    process.env.OLY_VERHANDLUNG_SPIELER = "alt";
    expect(verhandlungSpielerSchalter()).toBe("alt");
    process.env.OLY_VERHANDLUNG_SPIELER = "alt-sofort";
    expect(verhandlungSpielerSchalter()).toBe("alt");
    process.env.OLY_VERHANDLUNG_SPIELER = "irgendwas";
    expect(verhandlungSpielerSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleVerhandlungSpielerNeuesSpiel(spielstand());
    expect(gs.seasonState.verhandlungSpieler).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleVerhandlungSpielerNeuesSpiel(gs)).toBe(gs);
    expect(stempleVerhandlungSpieler(gs)).toBe(gs);
    expect(verhandlungSpielerFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_VERHANDLUNG_SPIELER = "alt";
    const gs = stempleVerhandlungSpielerNeuesSpiel(spielstand());
    expect(verhandlungSpielerFuer(gs)).toBe("alt");
    delete process.env.OLY_VERHANDLUNG_SPIELER;
    const spaeter = stempleVerhandlungSpieler(spielstand([], 2, { verhandlungSpieler: gs.seasonState.verhandlungSpieler }));
    expect(verhandlungSpielerFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.verhandlungSpieler?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(verhandlungSpielerFuer(gs)).toBe("alt");
      const gestempelt = stempleVerhandlungSpieler(gs);
      expect(verhandlungSpielerFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(verhandlungSpielerFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.verhandlungSpieler?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleVerhandlungSpielerNeuesSpiel(spielstand());
    const s2 = stempleVerhandlungSpieler(spielstand([], 2, { verhandlungSpieler: s1.seasonState.verhandlungSpieler }));
    expect(s2.seasonState.verhandlungSpieler).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(verhandlungSpielerFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleVerhandlungSpielerNeuesSpiel(spielstand());
    process.env.OLY_VERHANDLUNG_SPIELER = "alt";
    const zurueck = stempleVerhandlungSpieler({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(verhandlungSpielerFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(verhandlungSpielerFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.verhandlungSpieler?.ursprung).toBe("neu");
    delete process.env.OLY_VERHANDLUNG_SPIELER;
    const wieder = stempleVerhandlungSpieler({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(verhandlungSpielerFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(verhandlungSpielerFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleVerhandlungSpieler(leer)).toBe(leer);
    expect(stempleVerhandlungSpielerNeuesSpiel(leer)).toBe(leer);
  });
});
