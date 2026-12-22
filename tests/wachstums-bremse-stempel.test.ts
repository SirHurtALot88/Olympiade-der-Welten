import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { stempleWachstumsBremse, stempleWachstumsBremseNeuesSpiel, wachstumsBremseAktivFuer, wachstumsBremseFuer, wachstumsBremseSchalter, wachstumsBremseStartFuer, wiedergeburtsStartNeuAktivFuer } from "@/lib/resolve/wachstums-bremse";
import { bremseFaktorNeu7, bremseStartNeu7, bremseWeichNeu7, WACHSTUMS_BREMSE, wachstumsBremseStart } from "@/lib/training/entwicklung-alter";

const ENV = ["OLY_WACHSTUMS_BREMSE"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(gewertet: string[] = [], saison = 1, rest: Record<string, unknown> = {}, entwicklung = "neu8") {
  const id = `season-${saison}`;
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id, matchdayIds: [`${id}-md-1`, `${id}-md-2`, `${id}-md-3`] },
    seasonState: {
      seasonId: id,
      matchdayResults: gewertet.map((matchdayId) => ({ seasonId: id, matchdayId })),
      entwicklungsRegel: { seasonId: id, regel: entwicklung },
      ...rest,
    },
  } as never;
}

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

describe("wachstumsBremse: Stempel, nur neue Spiele, Rueckweg", () => {
  it("Schalter: leer = neu, alt/aus/alt-sofort = alt", () => {
    expect(wachstumsBremseSchalter()).toBe("neu");
    for (const w of ["alt", "aus", "alt-sofort"]) {
      process.env.OLY_WACHSTUMS_BREMSE = w;
      expect(wachstumsBremseSchalter()).toBe("alt");
    }
  });

  it("neues Spiel: Stempel neu mit Marke, idempotent; Saisonwechsel fuehrt fort", () => {
    const gs = stempleWachstumsBremseNeuesSpiel(spielstand());
    expect(gs.seasonState.wachstumsBremse).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleWachstumsBremseNeuesSpiel(gs)).toBe(gs);
    expect(stempleWachstumsBremse(gs)).toBe(gs);
    const s2 = stempleWachstumsBremse(spielstand([], 2, { wachstumsBremse: gs.seasonState.wachstumsBremse }));
    expect(wachstumsBremseFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("laufender Spielstand ohne Stempel bleibt alt", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4)]) {
      expect(wachstumsBremseFuer(stempleWachstumsBremse(gs))).toBe("alt");
      expect(wachstumsBremseAktivFuer(gs)).toBe(false);
      expect(wachstumsBremseStartFuer(gs, { playerId: "p", alter: 20, saisonStart: {} })).toBeUndefined();
    }
  });

  it("Notbremse, Rueckweg bei neuem Spiel, nur mit Entwicklung neu8", () => {
    const gs = stempleWachstumsBremseNeuesSpiel(spielstand());
    expect(wachstumsBremseStartFuer(gs, { playerId: "p", alter: 20, saisonStart: {} })).toBe(wachstumsBremseStart(20));
    expect(wachstumsBremseAktivFuer(stempleWachstumsBremseNeuesSpiel(spielstand([], 1, {}, "neu7")))).toBe(false);
    process.env.OLY_WACHSTUMS_BREMSE = "alt-sofort";
    expect(wachstumsBremseAktivFuer(gs)).toBe(false);
    process.env.OLY_WACHSTUMS_BREMSE = "alt";
    expect(wachstumsBremseAktivFuer(stempleWachstumsBremseNeuesSpiel(spielstand()))).toBe(false);
  });
});

describe("wachstumsBremse: Wiedergeburts-Start einzeln umstellbar", () => {
  it("OLY_WIEDERGEBURT_START=alt: Bremse bleibt, Start wieder alt, nie zurueck", () => {
    const neu = stempleWachstumsBremseNeuesSpiel(spielstand());
    expect(wiedergeburtsStartNeuAktivFuer(neu)).toBe(true);
    process.env.OLY_WIEDERGEBURT_START = "alt";
    try {
      const gs = stempleWachstumsBremse(neu);
      expect(gs.seasonState.wachstumsBremse?.wiedergeburt).toBe("alt");
      expect(wachstumsBremseAktivFuer(gs)).toBe(true);
      expect(wiedergeburtsStartNeuAktivFuer(gs)).toBe(false);
      delete process.env.OLY_WIEDERGEBURT_START;
      const s2 = stempleWachstumsBremse(spielstand([], 2, { wachstumsBremse: gs.seasonState.wachstumsBremse }));
      expect(s2.seasonState.wachstumsBremse?.wiedergeburt).toBe("alt");
    } finally {
      delete process.env.OLY_WIEDERGEBURT_START;
    }
  });
});

describe("wachstumsBremse: Kurve", () => {
  it("grosse Luecke zum Potenzial bremst spaeter, nur bei Jungen", () => {
    expect(wachstumsBremseStart(18, 45)).toBeGreaterThan(wachstumsBremseStart(18, 20));
    expect(wachstumsBremseStart(18, 20)).toBeGreaterThan(wachstumsBremseStart(18, WACHSTUMS_BREMSE.frei));
    expect(wachstumsBremseStart(18, 45)).toBeGreaterThan(wachstumsBremseStart(25, 45));
    expect(wachstumsBremseStart(30, 45)).toBe(wachstumsBremseStart(30));
    const gs = stempleWachstumsBremseNeuesSpiel(spielstand()) as unknown as { playerPotential?: unknown };
    gs.playerPotential = [{ playerId: "p", hiddenPotentialScore: 90 }];
    const attribute = Object.fromEntries(["power", "health", "stamina", "intelligence", "awareness", "determination", "speed", "dexterity", "charisma", "will", "spirit", "torment"].map((a) => [a, 45]));
    expect(wachstumsBremseStartFuer(gs as never, { playerId: "p", alter: 19, saisonStart: attribute })).toBeGreaterThan(wachstumsBremseStartFuer(gs as never, { playerId: "ohne", alter: 19, saisonStart: attribute })!);
  });

  it("beginnt frueher als die neu8-Bremse, bremst weich und hat keinen Deckel", () => {
    for (const alter of [18, 22, 26, 30]) {
      const start = wachstumsBremseStart(alter);
      expect(start).toBeLessThan(bremseStartNeu7(alter, "neu8"));
      expect(bremseWeichNeu7(start, alter, "neu8", start)).toBe(start);
      expect(bremseWeichNeu7(60, alter, "neu8", start)).toBeLessThan(bremseWeichNeu7(60, alter, "neu8"));
      // Groesserer Zuwachs bleibt groesser (Unterschiede bleiben erhalten).
      expect(bremseWeichNeu7(80, alter, "neu8", start)).toBeGreaterThan(bremseWeichNeu7(60, alter, "neu8", start));
      expect(bremseFaktorNeu7(1000, alter, "neu8", start)).toBeGreaterThan(0);
    }
    const werte = WACHSTUMS_BREMSE.start.map(([, s]) => s);
    expect([...werte].sort((a, b) => b - a)).toEqual(werte);
  });
});
