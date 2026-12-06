import { describe, expect, it } from "vitest";
import { balkenHoehe, begrenzeProzent, einheit, heuteMarke, kuerze, masseAusParameter } from "./bild";

describe("Widget-Bild Hilfsfunktionen", () => {
  it("Maße: Standard, Grenzen, Müll", () => {
    expect(masseAusParameter(null, 1080)).toBe(1080);
    expect(masseAusParameter("", 1080)).toBe(1080);
    expect(masseAusParameter("abc", 1700)).toBe(1700);
    expect(masseAusParameter("720", 1080)).toBe(720);
    expect(masseAusParameter("10", 1080)).toBe(300);
    expect(masseAusParameter("99999", 1080)).toBe(2000);
    expect(masseAusParameter("720.6", 1080)).toBe(721);
  });
  it("Einheit richtet sich nach der engeren Seite", () => {
    expect(einheit(1080, 1700)).toBeCloseTo(1700 / 650, 5);
    expect(einheit(1080, 650)).toBeCloseTo(1, 5);
    expect(einheit(1080, 1700, 3)).toBeLessThan(einheit(1080, 1700));
    expect(einheit(720, 1130)).toBeLessThan(einheit(1080, 1700));
  });
  it("Namen kürzen", () => {
    expect(kuerze("Kurz", 10)).toBe("Kurz");
    expect(kuerze("Ein sehr langer Kartenname", 10)).toBe("Ein sehr…");
    expect(kuerze("  Abc  ", 10)).toBe("Abc");
    expect(kuerze("Abcdef", 1)).toBe("Abcdef");
  });
  it("Prozent und Balken", () => {
    expect(begrenzeProzent(150)).toBe(100);
    expect(begrenzeProzent(-5)).toBe(0);
    expect(begrenzeProzent(null)).toBe(0);
    expect(begrenzeProzent(Number.NaN)).toBe(0);
    expect(balkenHoehe(50, 100)).toBe(50);
    expect(balkenHoehe(0, 100)).toBe(4);
    expect(heuteMarke(6, 31)).toBeCloseTo(19.35, 1);
    expect(heuteMarke(6, 0)).toBe(0);
  });
});
