/**
 * Training (Chris, 19.12.): Disziplinen immer in Standardreihenfolge, Eignung als Farbkästchen, Vorlieben wechseln je Saison.
 */
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { DISZIPLINEN_GEORDNET, achseDerDisziplin } from "@/lib/market/disziplin-reihenfolge";
import { officialDisciplineWeightOrder } from "@/lib/player-generator/official-discipline-weights";
import { bereichVonDisziplin, BEREICHE } from "@/lib/training/training-heatmap";
import { leiteTrainingsVorliebenAb } from "@/lib/training/trainings-vorlieben";

describe("Standardreihenfolge der Disziplinen im Training", () => {
  it("DISZIPLINEN_GEORDNET enthält genau die 20 Disziplinen der Gewichtstabelle", () => {
    expect([...DISZIPLINEN_GEORDNET].sort()).toEqual([...officialDisciplineWeightOrder].sort());
  });

  it("die Bereichsbänder der Heatmap (POW, SPE, MEN, SOC) passen zur Achsenordnung", () => {
    expect(BEREICHE.map((b) => b.id)).toEqual(["pow", "spe", "men", "soc"]);
    for (const id of DISZIPLINEN_GEORDNET) expect(bereichVonDisziplin(id)).toBe(achseDerDisziplin(id));
  });

  it("die Trainingsseiten sortieren Disziplinen nicht mehr nach Wert (Quelltext-Wächter)", () => {
    const heat = fs.readFileSync(path.join(process.cwd(), "app/foundation/training-modern/PlanR2.tsx"), "utf8");
    expect(heat).toContain("DISZIPLINEN_GEORDNET.indexOf(x.disziplinId");
    expect(heat).not.toMatch(/Math\.max\(\.\.\.y\.zellen/);
    expect(heat).toContain("training-disz-icon");
    const tafel = fs.readFileSync(path.join(process.cwd(), "app/foundation/training-modern/TrainingModern.tsx"), "utf8");
    expect(tafel).toContain('{ schluessel: "name", richtung: "auf" }');
  });
});

describe("Eignungs-Kästchen im Training (Farbkonzept, 20.12.)", () => {
  it("die Eignung steht im zentralen WertKaestchen (Skala Liga), nicht in einer eigenen Stufenlogik", () => {
    const plan = fs.readFileSync(path.join(process.cwd(), "app/foundation/training-modern/PlanR2.tsx"), "utf8");
    expect(plan).toContain("WertKaestchen");
    expect(plan).toContain("scoutStufenGrenzen");
    expect(plan).not.toMatch(/ek-\$\{|sf-\$\{stufe\.farbe\}/);
    expect(fs.existsSync(path.join(process.cwd(), "lib/training/eignung-kaestchen.ts"))).toBe(false);
  });
});

describe("Trainings-Vorlieben wechseln von Saison zu Saison", () => {
  it("über vier aufeinanderfolgende Saisons ist die Vorliebenmenge eines Spielers nie dauerhaft gleich", () => {
    let alleGleich = 0;
    for (let i = 0; i < 100; i += 1) {
      const p = { id: `vorl-spieler-${i}`, className: "Berserker" };
      const jeSaison = [1, 2, 3, 4].map((n) => JSON.stringify(leiteTrainingsVorliebenAb(p, `season-${n}`)));
      if (new Set(jeSaison).size === 1) alleGleich += 1;
    }
    expect(alleGleich).toBe(0);
  });
});
