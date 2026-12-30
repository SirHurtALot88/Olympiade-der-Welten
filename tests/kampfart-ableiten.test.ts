import { describe, expect, it } from "vitest";
import kampfrollen from "@/data/generated/kampfrollen.json";
import stats from "@/data/generated/oly-player-stats.json";
import { leiteKampfartAb } from "@/lib/kampf/kampfart-ableiten";

const daten = kampfrollen as unknown as { figuren: Record<string, unknown>; nachtrag: Record<string, { rolle: string }> };
const HEIL = new Set(["Cleric", "Healer", "Shaman", "Druid"]);

describe("Kampfart: Nachtrag und Ableitung", () => {
  it("jede Figur der Spielerliste hat eine Kampfart", () => {
    const ohne = (stats as Array<{ name: string }>).filter((p) => !daten.figuren[p.name] && !daten.nachtrag[p.name]).map((p) => p.name);
    expect(ohne).toEqual([]);
  });

  it("Heiler nur mit Heil-Unterklasse, Fernwaffe macht Fernkampf", () => {
    expect(leiteKampfartAb(["Mage"], { waffen: [{ art: "Stab", reichweite: "magie" }] }).rolle).toBe("magie");
    expect(leiteKampfartAb(["Hunter"], { waffen: [{ art: "Jagdbogen", reichweite: "fern" }] })).toMatchObject({ rolle: "fernkampf", waffe: "bogen" });
    expect(leiteKampfartAb(["Healer"], { waffen: [] }).rolle).toBe("heiler");
    for (const p of stats as Array<{ name: string; subclasses: string[] }>) {
      if (daten.nachtrag[p.name]?.rolle === "heiler") expect(p.subclasses.some((s) => HEIL.has(s)), p.name).toBe(true);
    }
  });

  it("Kampfart und Waffe widersprechen sich nicht: Fernkampf nur mit Fernwaffe, Nahkampf, Assassine und Heiler ohne", () => {
    const fern = new Set(["armbrust", "bogen", "kanone", "schusswaffe"]);
    const alle = { ...daten.figuren, ...daten.nachtrag } as Record<string, { rolle: string; waffe: string }>;
    const widerspruch = Object.entries(alle).filter(([, e]) => (e.rolle === "fernkampf" ? !fern.has(e.waffe) : e.rolle !== "magie" && fern.has(e.waffe)));
    expect(widerspruch.map(([n]) => n)).toEqual([]);
  });
});
