import { describe, expect, it } from "vitest";
import { VERLAUFS_TYPEN } from "@/lib/alter/lebenslauf";
import { mitVolk, volkWerte, VOLK_ALTERUNG_TABELLE } from "@/lib/alter/volk-alterung";
import { altersTrainingFaktor } from "@/lib/verletzung/alters-training-risiko";
import { einsatzRisiko } from "@/lib/verletzung/verletzungs-wurf";

/** Spieler je Volk am Testlauf-Stand (28.12., 2984 Spieler): daran ist die Tabelle ausgeglichen. */
const SPIELER_JE_VOLK: Record<string, number> = {
  Human: 996, Demon: 343, Construct: 334, Elf: 213, Animal: 204, Divine: 162, Alien: 132, Orc: 109, Aqua: 105, Dwarf: 101, Lizard: 94, Dragon: 48,
  Tauren: 47, Plant: 32, Mutant: 23, Voidborn: 19, Goblin: 17, Gnom: 5,
};

describe("Altern nach Volk", () => {
  it("hat fuer alle 18 Voelker Werte", () => {
    expect(Object.keys(VOLK_ALTERUNG_TABELLE).sort()).toEqual(Object.keys(SPIELER_JE_VOLK).sort());
  });

  it("ist ueber die Welt gewichtet ausgeglichen", () => {
    const gesamt = Object.values(SPIELER_JE_VOLK).reduce((a, b) => a + b, 0);
    const mittel = (f: (v: string) => number) => Object.entries(SPIELER_JE_VOLK).reduce((s, [v, n]) => s + f(v) * n, 0) / gesamt;
    expect(Math.abs(mittel((v) => volkWerte(v).start))).toBeLessThan(0.15);
    expect(Math.abs(mittel((v) => volkWerte(v).ende))).toBeLessThan(0.15);
    expect(Math.abs(mittel((v) => volkWerte(v).tempo) - 1)).toBeLessThan(0.05);
  });

  it("bleibt schwaecher als die persoenlichen Verlaufstypen", () => {
    const spanne = Math.max(...VERLAUFS_TYPEN.map((t) => Math.abs(t.abbauVerschiebung)));
    for (const w of Object.values(VOLK_ALTERUNG_TABELLE)) {
      expect(Math.abs(w.start)).toBeLessThanOrEqual(2);
      expect(Math.abs(w.start)).toBeLessThan(spanne);
    }
    // Goettliche halten mindestens so lange wie Elfen (Chris, 20.12.).
    expect(volkWerte("Divine").ende).toBeGreaterThanOrEqual(volkWerte("Elf").ende);
  });

  it("verschiebt Abbau und Ende, laesst Unbekannte in Ruhe", () => {
    const e = { abbauStart: 32, abbauTempo: 0.045, karriereEnde: 36, alterBasis: 25 };
    expect(mitVolk(e, "Elf")).toMatchObject({ abbauStart: 34, karriereEnde: 37 });
    expect(mitVolk(e, "Orc")).toMatchObject({ abbauStart: 30, karriereEnde: 34 });
    expect(mitVolk(e, "Unknown")).toBe(e);
    // Ein frueheres Volks-Ende schickt niemanden sofort hinter sein Karriereende.
    expect(mitVolk({ ...e, alterBasis: 35 }, "Orc").karriereEnde).toBe(36);
  });
});

describe("Hartes Training im Alter", () => {
  it("hebt ab 33 das Risiko um ein Drittel und mehr, mittel kaum, leicht nie", () => {
    expect(altersTrainingFaktor(32, "hart")).toBe(1);
    expect(altersTrainingFaktor(33, "hart")).toBeCloseTo(1.33, 5);
    expect(altersTrainingFaktor(38, "hart")).toBeCloseTo(1.68, 5);
    expect(altersTrainingFaktor(33, "mittel")).toBeCloseTo(1.02, 5);
    expect(altersTrainingFaktor(40, "leicht")).toBe(1);
    expect(altersTrainingFaktor(null, "hart")).toBe(1);
  });

  it("wirkt im Einsatzwurf als Faktor", () => {
    const e = { disziplinId: "tdm", erschoepfung: 50, intensitaet: "normal" as const, rehaMinderungPct: 0 };
    expect(einsatzRisiko({ ...e, trainingsFaktor: 1.5 })).toBeCloseTo(einsatzRisiko(e) * 1.5, 10);
  });
});
