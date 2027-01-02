import { describe, expect, it } from "vitest";
import { anzeigenText } from "./anzeigenMeldung";

const basis = { hoch: 0, runter: 0, von: null, bis: null, impressionen: 100_000, impressionenVorwoche: 100_000 };

describe("Anzeigen-Zeile der täglichen Meldung", () => {
  it("ohne Änderung und ohne auffälligen Traffic keine Zeile", () => {
    expect(anzeigenText(basis)).toBeNull();
    expect(anzeigenText({ ...basis, impressionen: 110_000 })).toBeNull();
  });
  it("Änderungen mit Spanne und Einblendungen", () => {
    expect(anzeigenText({ ...basis, hoch: 12, runter: 5, von: 6, bis: 20, impressionen: 92_000 })).toBe("Anzeigen: 12 hoch, 5 runter (neue Sätze 6 bis 20 %), Einblendungen −8 % zur Vorwoche");
  });
  it("auffälliger Einbruch auch ohne Änderung", () => {
    expect(anzeigenText({ ...basis, impressionen: 70_000 })).toBe("Einblendungen −30 % zur Vorwoche, ich steuere gegen");
  });
});
