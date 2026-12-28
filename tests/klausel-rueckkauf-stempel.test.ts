import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { klauselRueckkaufFuer, klauselRueckkaufSchalter, stempleKlauselRueckkauf, stempleKlauselRueckkaufNeuesSpiel } from "@/lib/resolve/klausel-rueckkauf";

const ENV = ["OLY_KLAUSEL_RUECKKAUF", "NEXT_PUBLIC_OLY_KLAUSEL_RUECKKAUF"] as const;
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

describe("klauselRueckkauf: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(klauselRueckkaufSchalter()).toBe("neu");
    process.env.OLY_KLAUSEL_RUECKKAUF = "alt";
    expect(klauselRueckkaufSchalter()).toBe("alt");
    process.env.OLY_KLAUSEL_RUECKKAUF = "alt-sofort";
    expect(klauselRueckkaufSchalter()).toBe("alt");
    process.env.OLY_KLAUSEL_RUECKKAUF = "irgendwas";
    expect(klauselRueckkaufSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleKlauselRueckkaufNeuesSpiel(spielstand());
    expect(gs.seasonState.klauselRueckkauf).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleKlauselRueckkaufNeuesSpiel(gs)).toBe(gs);
    expect(stempleKlauselRueckkauf(gs)).toBe(gs);
    expect(klauselRueckkaufFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_KLAUSEL_RUECKKAUF = "alt";
    const gs = stempleKlauselRueckkaufNeuesSpiel(spielstand());
    expect(klauselRueckkaufFuer(gs)).toBe("alt");
    delete process.env.OLY_KLAUSEL_RUECKKAUF;
    const spaeter = stempleKlauselRueckkauf(spielstand([], 2, { klauselRueckkauf: gs.seasonState.klauselRueckkauf }));
    expect(klauselRueckkaufFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.klauselRueckkauf?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(klauselRueckkaufFuer(gs)).toBe("alt");
      const gestempelt = stempleKlauselRueckkauf(gs);
      expect(klauselRueckkaufFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(klauselRueckkaufFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.klauselRueckkauf?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleKlauselRueckkaufNeuesSpiel(spielstand());
    const s2 = stempleKlauselRueckkauf(spielstand([], 2, { klauselRueckkauf: s1.seasonState.klauselRueckkauf }));
    expect(s2.seasonState.klauselRueckkauf).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(klauselRueckkaufFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleKlauselRueckkaufNeuesSpiel(spielstand());
    process.env.OLY_KLAUSEL_RUECKKAUF = "alt";
    const zurueck = stempleKlauselRueckkauf({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(klauselRueckkaufFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(klauselRueckkaufFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.klauselRueckkauf?.ursprung).toBe("neu");
    delete process.env.OLY_KLAUSEL_RUECKKAUF;
    const wieder = stempleKlauselRueckkauf({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(klauselRueckkaufFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(klauselRueckkaufFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleKlauselRueckkauf(leer)).toBe(leer);
    expect(stempleKlauselRueckkaufNeuesSpiel(leer)).toBe(leer);
  });
});
