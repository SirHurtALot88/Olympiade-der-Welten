import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  GEBAEUDE_UEBERSCHUSS,
  gebaeudeUeberschussAktivFuer,
  gebaeudeUeberschussBetrag,
  gebaeudeUeberschussFuer,
  gebaeudeUeberschussRest,
  gebaeudeUeberschussSchalter,
  stempleGebaeudeUeberschuss,
  stempleGebaeudeUeberschussNeuesSpiel,
  ueberschussArtenReihenfolge,
} from "@/lib/resolve/gebaeude-ueberschuss";
const ENV = ["OLY_GEBAEUDE_UEBERSCHUSS", "NEXT_PUBLIC_OLY_GEBAEUDE_UEBERSCHUSS"] as const;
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

describe("gebaeudeUeberschuss: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(gebaeudeUeberschussSchalter()).toBe("neu");
    process.env.OLY_GEBAEUDE_UEBERSCHUSS = "alt";
    expect(gebaeudeUeberschussSchalter()).toBe("alt");
    process.env.OLY_GEBAEUDE_UEBERSCHUSS = "alt-sofort";
    expect(gebaeudeUeberschussSchalter()).toBe("alt");
    process.env.OLY_GEBAEUDE_UEBERSCHUSS = "irgendwas";
    expect(gebaeudeUeberschussSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleGebaeudeUeberschussNeuesSpiel(spielstand());
    expect(gs.seasonState.gebaeudeUeberschuss).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleGebaeudeUeberschussNeuesSpiel(gs)).toBe(gs);
    expect(stempleGebaeudeUeberschuss(gs)).toBe(gs);
    expect(gebaeudeUeberschussFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_GEBAEUDE_UEBERSCHUSS = "alt";
    const gs = stempleGebaeudeUeberschussNeuesSpiel(spielstand());
    expect(gebaeudeUeberschussFuer(gs)).toBe("alt");
    delete process.env.OLY_GEBAEUDE_UEBERSCHUSS;
    const spaeter = stempleGebaeudeUeberschuss(spielstand([], 2, { gebaeudeUeberschuss: gs.seasonState.gebaeudeUeberschuss }));
    expect(gebaeudeUeberschussFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.gebaeudeUeberschuss?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(gebaeudeUeberschussFuer(gs)).toBe("alt");
      const gestempelt = stempleGebaeudeUeberschuss(gs);
      expect(gebaeudeUeberschussFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(gebaeudeUeberschussFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.gebaeudeUeberschuss?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleGebaeudeUeberschussNeuesSpiel(spielstand());
    const s2 = stempleGebaeudeUeberschuss(spielstand([], 2, { gebaeudeUeberschuss: s1.seasonState.gebaeudeUeberschuss }));
    expect(s2.seasonState.gebaeudeUeberschuss).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(gebaeudeUeberschussFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleGebaeudeUeberschussNeuesSpiel(spielstand());
    process.env.OLY_GEBAEUDE_UEBERSCHUSS = "alt";
    const zurueck = stempleGebaeudeUeberschuss({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(gebaeudeUeberschussFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(gebaeudeUeberschussFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.gebaeudeUeberschuss?.ursprung).toBe("neu");
    delete process.env.OLY_GEBAEUDE_UEBERSCHUSS;
    const wieder = stempleGebaeudeUeberschuss({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(gebaeudeUeberschussFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(gebaeudeUeberschussFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleGebaeudeUeberschuss(leer)).toBe(leer);
    expect(stempleGebaeudeUeberschussNeuesSpiel(leer)).toBe(leer);
  });
});

describe("gebaeudeUeberschuss: Notbremse", () => {
  it("alt-sofort schaltet jeden Spielstand ab, auch ein neues Spiel", () => {
    const gs = stempleGebaeudeUeberschussNeuesSpiel(spielstand());
    expect(gebaeudeUeberschussAktivFuer(gs)).toBe(true);
    process.env.OLY_GEBAEUDE_UEBERSCHUSS = "alt-sofort";
    try {
      expect(gebaeudeUeberschussAktivFuer(gs)).toBe(false);
    } finally {
      delete process.env.OLY_GEBAEUDE_UEBERSCHUSS;
    }
    expect(gebaeudeUeberschussAktivFuer(null)).toBe(false);
  });
});

describe("gebaeudeUeberschuss: Rechnung des Endmodells", () => {
  it("Ueberschuss = Kasse - 2,5 x Ruecklage - 5 % der Einnahmen, nie unter 0", () => {
    expect(gebaeudeUeberschussBetrag({ kasse: 200, ruecklage: 20, einnahmen: 100 })).toBeCloseTo(200 - 50 - 5, 9);
    expect(gebaeudeUeberschussBetrag({ kasse: 40, ruecklage: 20, einnahmen: 100 })).toBe(0);
  });

  it("Rest des Jahresbudgets: 50 % des Ueberschusses vor den Bauten, abzueglich des Verbauten", () => {
    expect(gebaeudeUeberschussRest(100, 0)).toBeCloseTo(50, 9);
    // 30 verbaut: Ueberschuss vor den Bauten war 130, Budget 65, Rest 35.
    expect(gebaeudeUeberschussRest(100, 30)).toBeCloseTo(35, 9);
    expect(gebaeudeUeberschussRest(0, 50)).toBe(0);
  });

  it("Anteils-Ausgleich: die Art mit dem geringsten Anteil kommt zuerst, Gleichstand in fester Reihenfolge (Bedarf, Marketing, Stadion, Fanshop)", () => {
    expect(ueberschussArtenReihenfolge({})).toEqual(["bedarf", "marketing", "stadion", "fanshop"]);
    expect(ueberschussArtenReihenfolge({ bedarf: 20 })).toEqual(["marketing", "stadion", "fanshop", "bedarf"]);
    expect(ueberschussArtenReihenfolge({ bedarf: 20, marketing: 20 })[0]).toBe("stadion");
    // 20 C Bedarf (Anteil 45 %) sind weniger Anteil als 20 C Fanshop (Anteil 10 %): der Fanshop ist nach 20 C weit vorn "voll", der Bedarf nicht.
    expect(ueberschussArtenReihenfolge({ bedarf: 20, marketing: 20, stadion: 20, fanshop: 20 })[0]).toBe("bedarf");
  });

  it("Zahlen des Endmodells V7 mit Bedarfs-Art (Ertrags-Arten 55 %, Bedarf 45 %)", () => {
    const z = GEBAEUDE_UEBERSCHUSS;
    expect(z.schwelleEinnahmen).toBe(0.05);
    expect(z.jahresAnteil).toBe(0.5);
    expect(Object.values(z.artAnteil).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9);
    expect(z.rendite).toEqual({ fanshop: 0.015, marketing: 0.045, stadion: 0.05, bedarf: 0 });
    expect(z.artAnteil).toEqual({ fanshop: 0.1, marketing: 0.2, stadion: 0.25, bedarf: 0.45 });
  });
});
