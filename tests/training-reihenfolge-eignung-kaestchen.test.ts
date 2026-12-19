/**
 * Training (Chris, 19.12.): Disziplinen immer in Standardreihenfolge, Eignung als Farbkästchen, Vorlieben wechseln je Saison.
 */
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { DISZIPLINEN_GEORDNET, achseDerDisziplin } from "@/lib/market/disziplin-reihenfolge";
import { officialDisciplineWeightOrder } from "@/lib/player-generator/official-discipline-weights";
import { bereichVonDisziplin, BEREICHE } from "@/lib/training/training-heatmap";
import { eignungsSchwellenAusPool, eignungsStufe } from "@/lib/training/eignung-kaestchen";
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

describe("Eignungs-Kästchen", () => {
  const pool = Array.from({ length: 100 }, (_, i) => i + 1);
  const s = eignungsSchwellenAusPool(pool)!;

  it("sieben Stufen mit den Anteilen 10/10/10/40/10/10/10", () => {
    const zaehler = new Map<number, number>();
    for (const w of pool) {
      const st = eignungsStufe(w, s)!;
      zaehler.set(st.stufe, (zaehler.get(st.stufe) ?? 0) + 1);
    }
    expect([1, 2, 3, 4, 5, 6, 7].map((k) => zaehler.get(k))).toEqual([10, 10, 10, 40, 10, 10, 10]);
  });

  it("FM-Art: Spitze/Sehr stark/Sehr schwach gefüllt, Stark/Schwächer Rahmen, Mittelfeld nur Zahl; Blau ist das Beste, Rot das Schlechteste", () => {
    expect(eignungsStufe(100, s)).toMatchObject({ stufe: 1, farbe: "blau", art: "voll" });
    expect(eignungsStufe(85, s)).toMatchObject({ stufe: 2, farbe: "gruen", art: "voll" });
    expect(eignungsStufe(75, s)).toMatchObject({ stufe: 3, farbe: "gruen", art: "rahmen" });
    expect(eignungsStufe(50, s)).toMatchObject({ stufe: 4, farbe: "gelb", art: "zahl" });
    expect(eignungsStufe(25, s)).toMatchObject({ stufe: 5, farbe: "orange", art: "rahmen" });
    expect(eignungsStufe(15, s)).toMatchObject({ stufe: 6, farbe: "orange", art: "voll" });
    expect(eignungsStufe(1, s)).toMatchObject({ stufe: 7, farbe: "rot", art: "voll" });
  });

  it("ohne Wert, mit zu kleinem oder flachem Pool: keine Farbe, keine Erfindung", () => {
    expect(eignungsStufe(null, s)).toBeNull();
    expect(eignungsSchwellenAusPool([1, 2, 3])).toBeNull();
    expect(eignungsSchwellenAusPool([5, 5, 5, 5, 5, 5])).toBeNull();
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
