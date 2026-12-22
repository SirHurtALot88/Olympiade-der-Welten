/** GMs der Auslandsklubs (22.12., `docs/regeln/auslands-gm.md`): Pool, Verteilung, Wirkung auf die Kauf-Regeln, Entlassung. */
import { describe, expect, it } from "vitest";

import {
  AUSLANDS_GM_POOL,
  gmEntlassungsChance,
  gmMut,
  gmReserve,
  gmRollen,
  gmSparBremse,
  ligaAusgeglichen,
  verteileAuslandsGms,
  wechsleAuslandsGms,
} from "@/lib/schatten/auslands-gm";
import { SCHATTEN_STAMM } from "@/lib/schatten/schatten-spielstand";
import gmNamen from "@/data/gm-namen.json";

describe("Auslands-GM-Pool", () => {
  it("hat 300 eigene Namen, 75 je Kontinent, keiner aus unserem Pool", () => {
    expect(AUSLANDS_GM_POOL).toHaveLength(300);
    expect(new Set(AUSLANDS_GM_POOL.map((g) => g.id)).size).toBe(300);
    expect(new Set(AUSLANDS_GM_POOL.map((g) => g.name)).size).toBe(300);
    for (const k of ["AUR", "SOL", "BRU", "VES"]) expect(AUSLANDS_GM_POOL.filter((g) => g.k === k)).toHaveLength(75);
    const unsere = JSON.stringify(gmNamen);
    expect(AUSLANDS_GM_POOL.filter((g) => unsere.includes(`"${g.name}"`))).toEqual([]);
  });

  it("gibt jedem der 160 Klubs genau einen eigenen GM, bei gleicher Saat dieselben", () => {
    const a = verteileAuslandsGms(SCHATTEN_STAMM, "spiel-1");
    expect(a.size).toBe(SCHATTEN_STAMM.length);
    expect(new Set(a.values()).size).toBe(SCHATTEN_STAMM.length);
    expect([...verteileAuslandsGms(SCHATTEN_STAMM, "spiel-1")]).toEqual([...a]);
    expect([...verteileAuslandsGms(SCHATTEN_STAMM, "spiel-2")]).not.toEqual([...a]);
  });

  it("Sparer halten mehr Ruecklage und bieten zaghafter als Stuermer; ohne GM bleibt alles beim Alten", () => {
    const sparer = AUSLANDS_GM_POOL.find((g) => g.archetype === "bargain_hunter")!;
    const stuermer = AUSLANDS_GM_POOL.find((g) => g.archetype === "star_chaser")!;
    expect(gmReserve({ gm: sparer.id })).toBeGreaterThan(gmReserve({ gm: stuermer.id }));
    expect(gmMut({ gm: stuermer.id })).toBeGreaterThan(gmMut({ gm: sparer.id }));
    expect(gmReserve({})).toBe(1);
    expect(gmMut({})).toBe(0);
    expect(gmRollen(null).breiteUnter).toBe(12);
  });

  it("bremst nur das Sparen: Sparer bleiben nahe am Normalmass, Mutige unveraendert", () => {
    expect(gmSparBremse(1.5)).toBeGreaterThan(1);
    expect(gmSparBremse(1.5)).toBeLessThanOrEqual(1.15);
    expect(gmSparBremse(0.55)).toBe(0.55);
  });

  it("verteilt Geld nur um: der Liga-Schnitt der Faktoren bleibt 1", () => {
    const f = ligaAusgeglichen([
      { id: "a", liga: "x", roh: 1.5 },
      { id: "b", liga: "x", roh: 0.55 },
    ]);
    expect((f.get("a")! + f.get("b")!) / 2).toBeCloseTo(1, 10);
  });
});

describe("GM-Wechsel", () => {
  it("entlaesst nur bei Misserfolg gegenueber der Erwartung", () => {
    expect(gmEntlassungsChance({ platz: 5, erwartet: 5, ruf: 90 })).toBe(0);
    expect(gmEntlassungsChance({ platz: 1, erwartet: 10, ruf: 90 })).toBe(0);
    expect(gmEntlassungsChance({ platz: 12, erwartet: 3, ruf: 50 })).toBeGreaterThan(gmEntlassungsChance({ platz: 9, erwartet: 3, ruf: 50 }));
  });

  it("holt einen freien GM desselben Kontinents und merkt sich den Vorgaenger", () => {
    const zuteilung = verteileAuslandsGms(SCHATTEN_STAMM, "spiel-1");
    const teams = SCHATTEN_STAMM.map((s) => ({ id: s.id, k: s.kontinent, gm: zuteilung.get(s.id)! }));
    const tabelle = new Map(teams.map((t) => [t.id, { platz: 20, erwartet: 1, ruf: 90 }] as const));
    const neu = wechsleAuslandsGms(teams, tabelle, 1, "spiel-1");
    const gewechselt = neu.filter((t, i) => t.gm !== teams[i]!.gm);
    expect(gewechselt.length).toBeGreaterThan(teams.length / 2);
    expect(new Set(neu.map((t) => t.gm)).size).toBe(neu.length);
    const alte = new Set(teams.map((t) => t.gm));
    for (const t of gewechselt) {
      expect(alte.has(t.gm)).toBe(false);
      expect(t.gm!.slice(0, 6)).toBe(`ag-${t.k.toLowerCase()}`);
    }
  });
});
