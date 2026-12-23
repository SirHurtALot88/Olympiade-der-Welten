import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { stempleWachstumsFormel, stempleWachstumsFormelNeuesSpiel, wachstumsFormelFuer } from "@/lib/resolve/wachstums-formel";
import { alterFaktor, gueteFaktor, potenzialFaktor, WACHSTUMS_FORMEL } from "@/lib/training/wachstums-formel";

const ENV = ["OLY_WACHSTUMS_FORMEL", "NEXT_PUBLIC_OLY_WACHSTUMS_FORMEL"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand() {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2", "md-3"] },
    seasonState: { seasonId: "season-1", matchdayResults: [] },
  } as never;
}

describe("Wachstumsformel: nur neue Spiele, mit Rueckweg", () => {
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

  it("laufender Spielstand bleibt alt, neues Spiel ist neu", () => {
    expect(wachstumsFormelFuer(stempleWachstumsFormel(spielstand()), "md-1")).toBe("alt");
    const neu = stempleWachstumsFormelNeuesSpiel(spielstand());
    expect(wachstumsFormelFuer(neu, "md-1")).toBe("neu");
    expect(stempleWachstumsFormel(neu)).toBe(neu);
  });

  it("Rueckweg wirkt ab dem naechsten gewerteten Spieltag", () => {
    const gs = stempleWachstumsFormelNeuesSpiel(spielstand());
    process.env.OLY_WACHSTUMS_FORMEL = "alt";
    const zurueck = stempleWachstumsFormel({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(wachstumsFormelFuer(zurueck, "md-1")).toBe("neu");
    expect(wachstumsFormelFuer(zurueck, "md-2")).toBe("alt");
  });
});

describe("Wachstumsformel: Faktoren", () => {
  it("Alter faellt nach der Jugend; Fruehbluehter starten schneller, Spaetzuender spaeter", () => {
    expect(alterFaktor(18)).toBeGreaterThan(alterFaktor(24));
    expect(alterFaktor(24)).toBeGreaterThan(alterFaktor(30));
    expect(alterFaktor(18, "fruehbluether")).toBeGreaterThan(alterFaktor(18));
    expect(alterFaktor(28, "fruehbluether")).toBeLessThan(alterFaktor(28));
    expect(alterFaktor(18, "spaetzuender")).toBeLessThan(alterFaktor(18));
    expect(alterFaktor(26, "spaetzuender")).toBeGreaterThan(alterFaktor(26));
    expect(alterFaktor(18, "regel", "wunder")).toBeGreaterThan(alterFaktor(18, "regel", "stockend"));
  });

  it("Potenzialbremse: voll mit viel Luft, 0 am Potenzial", () => {
    expect(potenzialFaktor(WACHSTUMS_FORMEL.potenzialSpanne + 5)).toBe(1);
    expect(potenzialFaktor(5)).toBeCloseTo(5 / WACHSTUMS_FORMEL.potenzialSpanne);
    expect(potenzialFaktor(0)).toBe(0);
    expect(potenzialFaktor(-3)).toBe(0);
  });

  it("Guete aus dem Rang in der Klasse: oben mehr, unten weniger, kleine Klasse neutral", () => {
    expect(gueteFaktor(1, 20)).toBeCloseTo(1 + WACHSTUMS_FORMEL.gueteSpanne / 2);
    expect(gueteFaktor(20, 20)).toBeCloseTo(1 - WACHSTUMS_FORMEL.gueteSpanne / 2);
    expect(gueteFaktor(1, WACHSTUMS_FORMEL.gueteMinGruppe - 1)).toBe(1);
    expect(gueteFaktor(null, 40)).toBe(1);
  });
});
