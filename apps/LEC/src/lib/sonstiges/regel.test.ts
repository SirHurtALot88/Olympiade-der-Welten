import { describe, expect, it } from "vitest";
import { schlageVor, untergrenze } from "./regel";

const basis = { preis: 5.99, ek: 1, bestand: 3, tageOhneVerkauf: 120, tageSeitPreisaenderung: null, satz: 9 };

describe("Sonstige Artikel: Vorschlag", () => {
  it("senkt um einen 1-€-Schritt nach langer Flaute", () => {
    const v = schlageVor(basis);
    expect(v.preisAktion).toBe("senken");
    expect(v.neuerPreis).toBe(4.99);
  });
  it("wartet nach einer frischen Preisänderung", () => {
    expect(schlageVor({ ...basis, tageSeitPreisaenderung: 5 }).preisAktion).toBe("warten");
  });
  it("hält vor der Schwelle und ohne Bestand", () => {
    expect(schlageVor({ ...basis, tageOhneVerkauf: 10 }).preisAktion).toBe("halten");
    expect(schlageVor({ ...basis, bestand: 0 }).preisAktion).toBe("halten");
  });
  it("senkt nicht unter die Untergrenze", () => {
    const v = schlageVor({ ...basis, ek: 4.5 });
    expect(v.preisAktion).toBe("untergrenze");
    expect(v.neuerPreis).toBeNull();
  });
  it("hebt den Satz ab 60 Tagen um einen Punkt, höchstens bis 12", () => {
    expect(schlageVor(basis).neuerSatz).toBe(10);
    expect(schlageVor({ ...basis, satz: 12 }).satzAktion).toBe("halten");
    expect(schlageVor({ ...basis, tageOhneVerkauf: 40 }).satzAktion).toBe("halten");
  });
  it("Untergrenze liegt auf x,99", () => {
    expect(untergrenze(1)).toBe(1.99);
    expect(untergrenze(null)).toBeNull();
  });
});
