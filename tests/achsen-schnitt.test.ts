/**
 * POW/SPE/MEN/SOC = Schnitt der drei Attribute der Achse (Chris, 21.12.), und die Arena-Vorstellung darf mit
 * allgemeinen Klassennamen (`.bank img`) keine fremde Seite treffen (Depth Chart zeigte leere Bank-Porträts).
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { achsenWert, achsenWerte } from "@/lib/foundation/achsen-schnitt";

const attribute = { power: 91, health: 84, determination: 81, stamina: 77, speed: 25, dexterity: 41, awareness: 29, intelligence: 33, will: 86, charisma: 59, spirit: 29, torment: 25 };

describe("Achsen-Schnitt", () => {
  it("Power 91, Health 84, Determination 81 ergeben 85 (nicht 68)", () => {
    const w = achsenWerte({ attributeSheetStats: attribute, coreStats: { pow: 68, spe: 43, men: 46, soc: 39 } });
    expect(Math.round(w.pow ?? 0)).toBe(85);
    expect(Math.round(w.spe ?? 0)).toBe(48);
    expect(Math.round(w.men ?? 0)).toBe(49);
    expect(Math.round(w.soc ?? 0)).toBe(38);
  });
  it("ohne Attribute (Nebel, Altstand) gilt coreStats", () => {
    expect(achsenWert({ coreStats: { pow: 68 } }, "pow")).toBe(68);
    expect(achsenWert({ attributeSheetStats: { power: 90 }, coreStats: { pow: 68 } }, "pow")).toBe(68);
    expect(achsenWert(null, "pow")).toBeNull();
  });
});

describe("Arena-Vorstellung: nur eigene Selektoren", () => {
  it("jede Regel beginnt mit .oly-", () => {
    const css = readFileSync("app/foundation/battle-arena/arena-vorstellung.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    const lose: string[] = [];
    for (const m of css.matchAll(/(?:\}\s*|\n)(\.[^{}\n@]+?)\s*\{/g)) {
      for (const teil of m[1]!.split(",")) if (!teil.trim().startsWith(".oly-")) lose.push(teil.trim());
    }
    expect(lose).toEqual([]);
  });
});
