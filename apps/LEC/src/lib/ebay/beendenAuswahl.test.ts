import { describe, expect, it } from "vitest";
import { BEENDEN_AUSWAHL_MAX, pruefeBeendenAuswahl } from "./beendenAuswahl";

describe("pruefeBeendenAuswahl", () => {
  it("verlangt Ids und Bestätigung", () => {
    expect(pruefeBeendenAuswahl(null).ok).toBe(false);
    expect(pruefeBeendenAuswahl({ articleIds: [] , bestaetigt: true }).ok).toBe(false);
    expect(pruefeBeendenAuswahl({ articleIds: ["a"] }).ok).toBe(false);
    expect(pruefeBeendenAuswahl({ articleIds: ["a", 3], bestaetigt: true }).ok).toBe(false);
  });
  it("entfernt Duplikate und lässt die Vorschau ohne Bestätigung zu", () => {
    expect(pruefeBeendenAuswahl({ articleIds: ["a", "b", "a"], bestaetigt: true })).toEqual({ ok: true, ids: ["a", "b"], vorschau: false });
    expect(pruefeBeendenAuswahl({ articleIds: ["a"], vorschau: true })).toEqual({ ok: true, ids: ["a"], vorschau: true });
  });
  it("begrenzt auf 40 Ids nach dem Entfernen der Duplikate", () => {
    const viele = Array.from({ length: BEENDEN_AUSWAHL_MAX + 1 }, (_, i) => `id${i}`);
    expect(pruefeBeendenAuswahl({ articleIds: viele, bestaetigt: true }).ok).toBe(false);
    expect(pruefeBeendenAuswahl({ articleIds: [...viele.slice(0, BEENDEN_AUSWAHL_MAX), "id0"], bestaetigt: true }).ok).toBe(true);
  });
});
