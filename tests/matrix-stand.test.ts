import { describe, expect, it } from "vitest";
import { matrixGewicht, matrixZeile } from "@/lib/player-generator/matrix-stand";
import { officialDisciplineWeightOrder, playerGeneratorAttributeKeys } from "@/lib/player-generator/official-discipline-weights";

describe("Matrix-Stand speed-tdm", () => {
  it("tauscht nur Power und Speed zwischen TDM und Gewichtheben", () => {
    expect(matrixGewicht("speed", "tdm", "speed-tdm")).toBe(6);
    expect(matrixGewicht("power", "tdm", "speed-tdm")).toBe(22);
    expect(matrixGewicht("speed", "gewichtheben", "speed-tdm")).toBe(0);
    expect(matrixGewicht("power", "gewichtheben", "speed-tdm")).toBe(34);
    expect(matrixZeile("hockey", "speed-tdm")).toEqual(matrixZeile("hockey", "alt"));
  });

  it("lässt die Spaltensummen über alle 20 Disziplinen gleich", () => {
    for (const attribut of playerGeneratorAttributeKeys) {
      const summe = (stand: "alt" | "speed-tdm") =>
        officialDisciplineWeightOrder.reduce((s, id) => s + (matrixGewicht(attribut, id, stand) ?? 0), 0);
      expect(summe("speed-tdm")).toBe(summe("alt"));
    }
  });
});

describe("Matrix-Stand tdm-power", () => {
  it("gibt TDM mehr Power aus Charisma, Showcase genau umgekehrt", () => {
    expect([matrixGewicht("power", "tdm", "tdm-power"), matrixGewicht("charisma", "tdm", "tdm-power"), matrixGewicht("speed", "tdm", "tdm-power")]).toEqual([25, 7, 6]);
    expect([matrixGewicht("power", "showcase", "tdm-power"), matrixGewicht("charisma", "showcase", "tdm-power")]).toEqual([8, 30]);
    expect(matrixZeile("gewichtheben", "tdm-power")).toEqual(matrixZeile("gewichtheben", "speed-tdm"));
  });

  it("lässt Zeilen bei 100 und alle Spaltensummen gleich", () => {
    for (const id of officialDisciplineWeightOrder) {
      expect(playerGeneratorAttributeKeys.reduce((s, a) => s + matrixGewicht(a, id, "tdm-power"), 0)).toBe(100);
    }
    for (const attribut of playerGeneratorAttributeKeys) {
      const summe = (stand: "alt" | "tdm-power") => officialDisciplineWeightOrder.reduce((s, id) => s + matrixGewicht(attribut, id, stand), 0);
      expect(summe("tdm-power")).toBe(summe("alt"));
    }
  });
});
