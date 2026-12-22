import { afterEach, describe, expect, it, vi } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { ppTagesverteilungFuer, verteilePpNachTagesanker } from "@/lib/resolve/pp-tagesanker";
import { stempleWertungsSkalenBeimAnlegen, wertungsSkalenFuerSpielmodus } from "@/lib/resolve/wertungs-skalen";

const battle = (seasonId: string, stempel?: unknown) =>
  ({
    scenarioMeta: { gameMode: "battle" },
    season: { id: seasonId, matchdayIds: ["md-1"] },
    seasonState: { seasonId, ...(stempel ? { wertungsSkalen: stempel } : {}) },
  }) as unknown as GameState;

/** Ein Feld mit 100 Werten `form(i/100)`. */
const feld = (form: (t: number) => number) => new Map(Array.from({ length: 100 }, (_, i) => [`p${i}`, form((i + 1) / 100)] as const));
const sortiert = (m: ReadonlyMap<string, number>) => [...m.values()].sort((a, b) => a - b);

describe("PP nach Platz im Feld", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("gleicher Platz im Feld bringt gleich viele PP, egal wie die Rohwerte verteilt sind", () => {
    const flach = sortiert(verteilePpNachTagesanker(feld((t) => 100 + 20 * t), { verteilung: true }));
    const steil = sortiert(verteilePpNachTagesanker(feld((t) => 8 * t ** 4), { verteilung: true }));
    for (const i of [9, 25, 50, 75, 89]) expect(Math.abs(flach[i]! - steil[i]!)).toBeLessThan(0.1);
    expect(flach[50]!).toBeCloseTo(1.2, 1);
    expect(flach[89]!).toBeCloseTo(4, 1);
  });

  it("haelt die Reihenfolge, die Spitze um 5 und Null bleibt Null", () => {
    const roh = feld((t) => t * t * 30);
    roh.set("p0", 0);
    const pp = verteilePpNachTagesanker(roh, { verteilung: true });
    expect(pp.get("p0")).toBe(0);
    for (let i = 1; i < 100; i += 1) expect(pp.get(`p${i}`)!).toBeGreaterThanOrEqual(pp.get(`p${i - 1}`)!);
    expect(pp.get("p99")!).toBeGreaterThan(4.6);
    expect(pp.get("p99")!).toBeLessThan(5);
  });

  it("viele Gleichstaende an der Spitze und ein duennes Feld brechen nichts", () => {
    const gleich = verteilePpNachTagesanker(feld((t) => (t > 0.7 ? 8 : Math.ceil(t * 10))), { verteilung: true });
    expect(sortiert(gleich).every((x) => Number.isFinite(x) && x >= 0 && x < 5)).toBe(true);
    const duenn = new Map([["a", 3], ["b", 1]]);
    expect(verteilePpNachTagesanker(duenn, { verteilung: true })).toEqual(verteilePpNachTagesanker(duenn));
  });

  it("wer sich den Hoechstwert teilt, bekommt den gemittelten Platz, nicht alle Platz 1", () => {
    // 100 Spieler, Stufen 1 bis 10 wie in Climbing: je zehn teilen sich einen Wert.
    const pp = sortiert(verteilePpNachTagesanker(feld((t) => Math.ceil(t * 10 - 1e-9)), { verteilung: true }));
    // Die zehn Ersten belegen die Plaetze 91 bis 100 (Mitte 95,5 %): 4,75 vor der Kappe, 4,53 danach.
    expect(pp[99]!).toBeCloseTo(4.53, 1);
    expect(pp[90]!).toBe(pp[99]!);
    expect(pp[89]!).toBeLessThan(pp[90]!);
    // Ein geteilter Platz in der Mitte liegt auf seinem gemittelten Platz (Stufe 6 = Plaetze 51 bis 60).
    expect(pp[55]!).toBeCloseTo(1.2 + ((55 / 99 - 0.5) / 0.25) * 1.3, 1);
  });

  it("wer das Feld weit abhaengt, bekommt mehr als ein knapper Erster", () => {
    const knapp = feld((t) => 10 * t);
    const weit = feld((t) => 10 * t).set("p99", 16);
    const a = verteilePpNachTagesanker(knapp, { verteilung: true });
    const b = verteilePpNachTagesanker(weit, { verteilung: true });
    expect(b.get("p99")!).toBeGreaterThan(a.get("p99")! + 0.1);
    expect(b.get("p99")! - b.get("p98")!).toBeGreaterThan(a.get("p99")! - a.get("p98")! + 0.3);
    expect(b.get("p99")!).toBeLessThan(5);
  });

  it("nur neue Spiele tragen den Stempel, der Saisonwechsel behaelt ihn und fuehrt ihn nie neu ein", () => {
    const neu = stempleWertungsSkalenBeimAnlegen(battle("season-1"));
    expect(ppTagesverteilungFuer(neu, "md-1")).toBe(true);
    expect(wertungsSkalenFuerSpielmodus(neu, "season-2")?.ppTagesverteilung).toBe(true);
    const alt = battle("season-1", { seasonId: "season-1", pp: "c2", ergebnis: "e1", ppTagesanker: true });
    expect(ppTagesverteilungFuer(alt, "md-1")).toBe(false);
    expect(wertungsSkalenFuerSpielmodus(alt, "season-2")?.ppTagesverteilung).toBeUndefined();
  });

  it("Rueckweg und Notbremse", () => {
    const neu = stempleWertungsSkalenBeimAnlegen(battle("season-1"));
    vi.stubEnv("OLY_PP_VERTEILUNG", "aus");
    expect(ppTagesverteilungFuer(neu, "md-1")).toBe(true);
    expect(ppTagesverteilungFuer(stempleWertungsSkalenBeimAnlegen(battle("season-1")), "md-1")).toBe(false);
    vi.stubEnv("OLY_PP_VERTEILUNG", "aus-sofort");
    expect(ppTagesverteilungFuer(neu, "md-1")).toBe(false);
  });
});
