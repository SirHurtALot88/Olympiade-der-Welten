import { describe, expect, it } from "vitest";
import { reorderVerdict, type VerdictInput } from "./reorderVerdict";

const base: VerdictInput = { active: true, ekMissing: false, stock: 1, units90: 9, units365: 30, coverMonths: 0.3, profitPerUnit: 3.5, marginPct: 0.5, reorderDue: true, reorderedAt: null, reorderedQty: null };

describe("reorderVerdict", () => {
  it("ja bei gutem Tempo, knappem Bestand und Gewinn, mit Zahlen im Grund", () => {
    const v = reorderVerdict(base);
    expect(v.answer).toBe("ja");
    expect(v.reason).toContain("9 Stück in 90 Tagen");
    expect(v.reason).toContain("Marge 50 %");
  });
  it("nein ohne Verkauf, ausgelaufen oder ohne Gewinn", () => {
    expect(reorderVerdict({ ...base, units365: 0, units90: 0 }).answer).toBe("nein");
    expect(reorderVerdict({ ...base, active: false }).answer).toBe("nein");
    expect(reorderVerdict({ ...base, profitPerUnit: -0.2, marginPct: -0.05 }).answer).toBe("nein");
  });
  it("nein bei einem Verkauf im Jahr mit kleinem Gewinn, ja bei grossem Gewinn", () => {
    expect(reorderVerdict({ ...base, units365: 1, units90: 0, profitPerUnit: 1.2 }).answer).toBe("nein");
    expect(reorderVerdict({ ...base, units365: 1, units90: 0, profitPerUnit: 12 }).answer).toBe("ja");
  });
  it("unklar ohne EK, abwarten wenn schon nachbestellt oder der Bestand reicht", () => {
    expect(reorderVerdict({ ...base, ekMissing: true }).answer).toBe("unklar");
    const v = reorderVerdict({ ...base, reorderedAt: "2026-11-28T10:00:00Z", reorderedQty: 3 });
    expect(v.answer).toBe("abwarten");
    expect(v.reason).toContain("28.11.");
    expect(v.reason).toContain("3 Stück");
    expect(reorderVerdict({ ...base, stock: 12, coverMonths: 8, reorderDue: false }).answer).toBe("abwarten");
  });
  it("Ladenhueter, der jetzt weg ist: nein mit Hinweis, auch ohne EK", () => {
    const v = reorderVerdict({ ...base, listedDays: 1100, units365: 1, units90: 1, ekMissing: true });
    expect(v.answer).toBe("nein");
    expect(v.reason).toContain("Ladenhüter");
    expect(v.reason).toContain("Gut, dass er weg ist");
  });
});
