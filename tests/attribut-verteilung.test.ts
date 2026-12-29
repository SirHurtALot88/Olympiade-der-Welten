import { describe, expect, it } from "vitest";

import { verteileWelt } from "@/lib/alter/attribut-verteilung";
import { createFreshSeasonOneGameState } from "@/lib/game-state/singleplayer-state";
import { berechnePersoenlichkeitsWerte, PERSOENLICHKEITS_WERTE, streckePersoenlichkeit } from "@/lib/persoenlichkeit/persoenlichkeit-kern";
import { WERKSTATT_ATTRIBUTE } from "@/lib/werkstatt/typen";

const welt = createFreshSeasonOneGameState("verteilung-test").players;
const id = welt[0]!.id;
const fest = new Map([[id, { attribute: new Set(["power"]), persoenlichkeit: new Set<string>() }]]);
const neu = verteileWelt(welt, fest);
const attr = (p: (typeof welt)[number], k: string) => (p.attributeSheetStats as unknown as Record<string, number>)[k]!;

describe("Attribut-Verteilung neuer Spiele", () => {
  it("legt auf jeden Punkt gleich viele Spieler", () => {
    for (const k of WERKSTATT_ATTRIBUTE) {
      const je = new Array<number>(101).fill(0);
      for (const p of neu) if (p.attributeSheetStats) je[attr(p, k)]! += 1;
      const soll = welt.filter((p) => p.attributeSheetStats).length / 100;
      for (let punkt = 1; punkt <= 100; punkt += 1) expect(Math.abs(je[punkt]! - soll)).toBeLessThanOrEqual(2);
    }
  });

  it("dreht keine Reihenfolge um und lässt Festgehaltenes stehen", () => {
    expect(attr(neu[0]!, "power")).toBe(attr(welt[0]!, "power"));
    const paare = welt.map((p, i) => [attr(p, "speed"), attr(neu[i]!, "speed")] as const).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    for (let i = 1; i < paare.length; i += 1) expect(paare[i]![1]).toBeGreaterThanOrEqual(paare[i - 1]![1]);
  });

  it("streckt die gerechnete Persönlichkeit einmal, nicht zusätzlich über die neuen Attribute", () => {
    for (let i = 0; i < welt.length; i += 97) {
      const alt = welt[i]!;
      if (alt.persoenlichkeit) continue;
      const vorher = berechnePersoenlichkeitsWerte(alt);
      const nachher = berechnePersoenlichkeitsWerte(neu[i]!);
      for (const k of PERSOENLICHKEITS_WERTE) expect(nachher[k]).toBe(streckePersoenlichkeit(k, vorher[k]));
    }
  });
});
