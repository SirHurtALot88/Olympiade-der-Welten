import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { lohnUntenFaktor, gehaltskurveFaktorFuer, LOHN_UNTEN } from "@/lib/contracts/gehaltskurve";
import { stempleLohnKlassenNeuesSpiel } from "@/lib/resolve/lohn-klassen";
import { lohnUntenFuer, lohnUntenSchalter, stempleLohnUnten, stempleLohnUntenNeuesSpiel } from "@/lib/resolve/lohn-unten";

const ENV = ["OLY_LOHN_UNTEN", "NEXT_PUBLIC_OLY_LOHN_UNTEN"] as const;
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

describe("lohnUnten: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(lohnUntenSchalter()).toBe("neu");
    process.env.OLY_LOHN_UNTEN = "alt";
    expect(lohnUntenSchalter()).toBe("alt");
    process.env.OLY_LOHN_UNTEN = "alt-sofort";
    expect(lohnUntenSchalter()).toBe("alt");
    process.env.OLY_LOHN_UNTEN = "irgendwas";
    expect(lohnUntenSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleLohnUntenNeuesSpiel(spielstand());
    expect(gs.seasonState.lohnUnten).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleLohnUntenNeuesSpiel(gs)).toBe(gs);
    expect(stempleLohnUnten(gs)).toBe(gs);
    expect(lohnUntenFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_LOHN_UNTEN = "alt";
    const gs = stempleLohnUntenNeuesSpiel(spielstand());
    expect(lohnUntenFuer(gs)).toBe("alt");
    delete process.env.OLY_LOHN_UNTEN;
    const spaeter = stempleLohnUnten(spielstand([], 2, { lohnUnten: gs.seasonState.lohnUnten }));
    expect(lohnUntenFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.lohnUnten?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(lohnUntenFuer(gs)).toBe("alt");
      const gestempelt = stempleLohnUnten(gs);
      expect(lohnUntenFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(lohnUntenFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.lohnUnten?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleLohnUntenNeuesSpiel(spielstand());
    const s2 = stempleLohnUnten(spielstand([], 2, { lohnUnten: s1.seasonState.lohnUnten }));
    expect(s2.seasonState.lohnUnten).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(lohnUntenFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleLohnUntenNeuesSpiel(spielstand());
    process.env.OLY_LOHN_UNTEN = "alt";
    const zurueck = stempleLohnUnten({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(lohnUntenFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(lohnUntenFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.lohnUnten?.ursprung).toBe("neu");
    delete process.env.OLY_LOHN_UNTEN;
    const wieder = stempleLohnUnten({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(lohnUntenFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(lohnUntenFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleLohnUnten(leer)).toBe(leer);
    expect(stempleLohnUntenNeuesSpiel(leer)).toBe(leer);
  });
});

describe("lohnUnten: Faktor nach Marktwert", () => {
  it("Boden unten, 1 ab der Obergrenze, stetig und steigend dazwischen", () => {
    expect(lohnUntenFaktor(0)).toBeCloseTo(LOHN_UNTEN.boden, 6);
    expect(lohnUntenFaktor(LOHN_UNTEN.ab)).toBeCloseTo(LOHN_UNTEN.boden, 6);
    expect(lohnUntenFaktor(LOHN_UNTEN.bis)).toBe(1);
    expect(lohnUntenFaktor(90)).toBe(1);
    expect(lohnUntenFaktor(null)).toBe(1);
    let vorher = 0;
    for (let mw = 5; mw <= 60; mw += 0.5) {
      const f = lohnUntenFaktor(mw);
      expect(f).toBeGreaterThanOrEqual(vorher - 1e-12);
      expect(f).toBeLessThanOrEqual(1);
      vorher = f;
    }
  });

  it("wirkt nur mit Stempel: alt und Notbremse geben den alten Faktor", () => {
    const spieler = (id: string, mw: number) => ({ id, name: id, marketValue: mw, salary: mw * 0.3, expectedSalary: mw * 0.3 }) as never;
    const liste = [5, 10, 15, 20, 30, 40, 60, 80].map((mw) => spieler(`p${mw}`, mw));
    const basis = { ...(spielstand() as object), players: liste, rosters: [], teams: [] } as never;
    const mitAlt = gehaltskurveFaktorFuer(stempleLohnUntenNeuesSpiel(stempleLohnKlassenNeuesSpielStub(basis)), liste[2]);
    const ohne = gehaltskurveFaktorFuer(stempleLohnKlassenNeuesSpielStub(basis), liste[2]);
    expect(mitAlt).toBeCloseTo(ohne * lohnUntenFaktor(15), 6);
    process.env.OLY_LOHN_UNTEN = "alt-sofort";
    try {
      expect(gehaltskurveFaktorFuer(stempleLohnUntenNeuesSpiel(stempleLohnKlassenNeuesSpielStub(basis)), liste[2])).toBeCloseTo(ohne, 6);
    } finally {
      delete process.env.OLY_LOHN_UNTEN;
    }
  });
});
function stempleLohnKlassenNeuesSpielStub<T>(gs: T): T {
  return stempleLohnKlassenNeuesSpiel(gs as never) as never as T;
}
