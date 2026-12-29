import { describe, expect, it } from "vitest";

import { potenzialTendenzText } from "@/lib/foundation/potenzial-tendenz-text";

describe("potenzialTendenzText", () => {
  it("zeigt vor dem ersten Saisonwechsel nur den Klarheits-Hinweis", () => {
    const t = potenzialTendenzText({ delta: null, grund: null, klarheit: "wundertuete" });
    expect(t.tendenz).toBeNull();
    expect(t.hinweis).toContain("sehr offen");
  });

  it("nennt Richtung, Zahl und Grund", () => {
    const t = potenzialTendenzText({ delta: -11.6, grund: "ueberschaetzt", klarheit: "normal" });
    expect(t.tendenz).toMatchObject({ richtung: "runter", text: "▼ Nach unten (−12)" });
    expect(t.tendenz?.satz).toContain("zu hoch");
    expect(potenzialTendenzText({ delta: 6, grund: "leistung_stark", klarheit: null }).tendenz?.text).toBe("▲ Nach oben (+6)");
    expect(potenzialTendenzText({ delta: 0.3, grund: "kein_klarer_grund", klarheit: null }).tendenz?.richtung).toBe("gleich");
  });

  it("lässt die Zahl bei Fremden weg", () => {
    expect(potenzialTendenzText({ delta: 6, grund: "unterschaetzt", klarheit: "klar", ohneZahl: true }).tendenz?.text).toBe("▲ Nach oben");
  });

  it("Kurzprofil und Verhandlungstisch: jeder Satz nennt das Potenzial", () => {
    expect(potenzialTendenzText({ delta: null, grund: null, klarheit: "normal", mitBezug: true }).hinweis).toBe("Potenzial: noch in beide Richtungen offen.");
    const t = potenzialTendenzText({ delta: -11, grund: "ueberschaetzt", klarheit: "wundertuete", mitBezug: true });
    expect(t.tendenz?.text).toBe("Potenzial: ▼ Nach unten (−11)");
    expect(t.hinweis).toBe("Potenzial: Wundertüte, Ausgang sehr offen.");
  });
});
