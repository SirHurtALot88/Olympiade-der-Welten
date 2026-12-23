import { describe, expect, it } from "vitest";
import { berechneGehaltAusKasse, freiAusKasse, gehaltAusKasseErlaubt } from "@/lib/finance/gehalt-aus-kasse";

// Chris' Beispiel: 66 C Kasse, 20 C Ruecklage, Budget deckt sich mit den festen Einnahmen.
const basis = { kasse: 66, ruecklage: 20, verplant: 0, regelBudget: 40, gehaltsSumme: 40, feste: 40, folgeGebunden: 0, freiOhne: 0 };

describe("Gehalt aus der Kasse", () => {
  it("die Haelfte der Kasse ueber der Ruecklage kommt dazu", () => {
    const a = berechneGehaltAusKasse(basis);
    expect(a.uebrig).toBe(46);
    expect(a.zuschlag).toBe(23);
    expect(a.gebunden).toBe(0);
    expect(freiAusKasse(a, 40)).toBe(23);
  });

  it("genutzter Zuschlag wird nicht noch einmal vergeben und steht nicht mehr fuer Abloesen bereit", () => {
    const a = berechneGehaltAusKasse({ ...basis, gehaltsSumme: 63 });
    expect(a.zuschlag).toBe(23);
    expect(a.genutzt).toBe(23);
    expect(a.gebunden).toBe(23);
    expect(freiAusKasse(a, 63)).toBe(0);
    expect(a.uebrig - a.gebunden).toBe(23);
  });

  it("ein Kauf mit Abloese nach der Nutzung macht den Klub nicht nachtraeglich „ueber Budget“", () => {
    const a = berechneGehaltAusKasse({ ...basis, kasse: 43, gehaltsSumme: 63, abloesenBezahlt: 23 });
    expect(a.zuschlag).toBe(23);
    expect(a.zuschlagBasis).toBe(46);
    expect(freiAusKasse(a, 63)).toBe(0);
  });

  it("nie mehr als die Haelfte, auch wenn die Gehaelter schon weiter drueber liegen; die Kasse zahlt trotzdem alles", () => {
    const a = berechneGehaltAusKasse({ ...basis, gehaltsSumme: 75 });
    expect(a.zuschlag).toBe(23);
    expect(a.gebunden).toBe(35);
    expect(freiAusKasse(a, 75)).toBe(0);
  });

  it("Abloese und Gehalt zaehlen zusammen: dasselbe Geld nur einmal", () => {
    const a = berechneGehaltAusKasse(basis);
    expect(gehaltAusKasseErlaubt(a, { gehalt: 18, abloese: 10, gehaltsSumme: 40 })).toBe("ok");
    expect(gehaltAusKasseErlaubt(a, { gehalt: 19, abloese: 10, gehaltsSumme: 40 })).toBe("kasse");
    expect(freiAusKasse(a, 40, 8, 10)).toBe(10);
  });

  it("mehrjaehrige Vertraege brauchen in den Folgejahren feste Einnahmen", () => {
    const a = berechneGehaltAusKasse({ ...basis, folgeGebunden: 30 });
    expect(gehaltAusKasseErlaubt(a, { gehalt: 10, abloese: 0, laufzeit: 3, gehaltsSumme: 40 })).toBe("ok");
    expect(gehaltAusKasseErlaubt(a, { gehalt: 11, abloese: 0, laufzeit: 3, gehaltsSumme: 40 })).toBe("folgejahre");
    expect(gehaltAusKasseErlaubt(a, { gehalt: 11, abloese: 0, laufzeit: 1, gehaltsSumme: 40 })).toBe("ok");
  });

  it("ohne uebrige Kasse gibt es nichts", () => {
    expect(berechneGehaltAusKasse({ ...basis, kasse: 15 }).zuschlag).toBe(0);
    expect(berechneGehaltAusKasse({ ...basis, kasse: -5 }).zuschlag).toBe(0);
    expect(berechneGehaltAusKasse({ ...basis, verplant: 50 }).zuschlag).toBe(0);
  });

  it("die Abgabe auf das Mehrgehalt kommt aus derselben Haelfte", () => {
    const a = berechneGehaltAusKasse({ ...basis, abgabe: (z) => Math.max(0, z - 10) });
    expect(a.zuschlag).toBeCloseTo(16.5, 1);
    expect(a.apronTeil).toBeCloseTo(6.5, 1);
    expect(a.zuschlag + a.apronTeil).toBeCloseTo(23, 1);
  });
});
