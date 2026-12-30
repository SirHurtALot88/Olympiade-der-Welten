import { describe, expect, it } from "vitest";
import { trainingsVerletzungsRisiko, wuerfleTrainingsVerletzung } from "@/lib/verletzung/alters-training-risiko";

describe("Trainingsverletzung im Alter", () => {
  it("nur Hart ab 33, mit dem Alter steigend", () => {
    expect(trainingsVerletzungsRisiko(32, "hart")).toBe(0);
    expect(trainingsVerletzungsRisiko(36, "mittel")).toBe(0);
    expect(trainingsVerletzungsRisiko(33, "hart")).toBeCloseTo(0.012);
    expect(trainingsVerletzungsRisiko(36, "hart")).toBeCloseTo(0.018);
  });

  it("ueberwiegend leicht, nie schwer, gleiche Saat gleiches Ergebnis", () => {
    const faelle = Array.from({ length: 2000 }, (_, i) => wuerfleTrainingsVerletzung(`s:${i}`, 1)!);
    const leicht = faelle.filter((f) => f.schwere === "leicht");
    expect(leicht.length / faelle.length).toBeGreaterThan(0.75);
    expect(faelle.every((f) => f.dauer >= 1 && f.dauer <= 3 && f.diagnose.length > 0)).toBe(true);
    expect(wuerfleTrainingsVerletzung("s:7", 1)).toEqual(faelle[7]);
    expect(wuerfleTrainingsVerletzung("s:7", 0)).toBeNull();
  });
});
