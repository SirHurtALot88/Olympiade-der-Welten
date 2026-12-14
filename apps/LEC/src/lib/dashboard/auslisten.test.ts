import { describe, expect, it } from "vitest";
import { AUSLIST_AUSBLENDEN_TAGE, auslistTageUebrig, auslistText, istAuslistAusgeblendet } from "./auslisten";

const JETZT = new Date("2026-12-14T12:00:00Z").getTime();
const vor = (tage: number) => new Date(JETZT - tage * 86_400_000).toISOString();

describe("Auslisten vorgemerkt: 30 Tage Übersicht", () => {
  it("ohne Vormerkung nie ausgeblendet", () => {
    expect(istAuslistAusgeblendet({ delistMarkedAt: null }, JETZT)).toBe(false);
    expect(auslistText(null, JETZT)).toBeNull();
  });
  it("bleibt bis Tag 29 sichtbar und verschwindet ab Tag 30", () => {
    expect(istAuslistAusgeblendet({ delistMarkedAt: vor(0) }, JETZT)).toBe(false);
    expect(istAuslistAusgeblendet({ delistMarkedAt: vor(AUSLIST_AUSBLENDEN_TAGE - 1) }, JETZT)).toBe(false);
    expect(istAuslistAusgeblendet({ delistMarkedAt: vor(AUSLIST_AUSBLENDEN_TAGE) }, JETZT)).toBe(true);
    expect(istAuslistAusgeblendet({ delistMarkedAt: vor(200) }, JETZT)).toBe(true);
  });
  it("zählt die Resttage", () => {
    expect(auslistTageUebrig(vor(0), JETZT)).toBe(30);
    expect(auslistTageUebrig(vor(29), JETZT)).toBe(1);
    expect(auslistTageUebrig(vor(45), JETZT)).toBe(0);
    expect(auslistText(vor(29), JETZT)).toContain("noch 1 Tag in");
    expect(auslistText(vor(40), JETZT)).toContain("nicht mehr in der Übersicht");
  });
});
