import { describe, expect, it } from "vitest";
import { berechneGehaltAusKasse, freiAusKasse, gehaltAusKasseErlaubt, nutzungAusKasse } from "@/lib/finance/gehalt-aus-kasse";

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
    const a = berechneGehaltAusKasse({ ...basis, gehaltsSumme: 63, neueGehaelter: 23, transferFrei: 46 });
    expect(a.zuschlag).toBe(23);
    expect(a.genutzt).toBe(23);
    expect(a.gebunden).toBe(23);
    expect(freiAusKasse(a, 63)).toBe(0);
    // Die Kasse traegt nicht beides voll: was fuers Gehalt genutzt wurde, fehlt bei den Abloesen.
    expect(a.abzug).toBe(23);
  });

  it("ein Kauf mit Abloese nach der Nutzung macht den Klub nicht nachtraeglich „ueber Budget“", () => {
    const a = berechneGehaltAusKasse({ ...basis, kasse: 43, gehaltsSumme: 63, abloesenBezahlt: 23 });
    expect(a.zuschlag).toBe(23);
    expect(a.zuschlagBasis).toBe(46);
    expect(freiAusKasse(a, 63)).toBe(0);
  });

  it("nie mehr als die Haelfte, auch wenn die Gehaelter schon weiter drueber liegen; alte Gehaelter senken die Abloese nicht", () => {
    const a = berechneGehaltAusKasse({ ...basis, gehaltsSumme: 75, transferFrei: 30 });
    expect(a.zuschlag).toBe(23);
    // Alte Gehaelter ueber dem Budget nehmen dem Klub kein Abloesegeld: erst neue Vertraege tun das.
    expect(a.gebunden).toBe(0);
    expect(a.abzug).toBe(0);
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

  it("kein Klub verliert freie Abloese, solange niemand den Spielraum nutzt", () => {
    for (const gehaltsSumme of [10, 40, 55, 75, 200]) {
      for (const transferFrei of [0, 5, 31.7, 46, 90]) {
        expect(berechneGehaltAusKasse({ ...basis, gehaltsSumme, transferFrei }).abzug).toBe(0);
      }
    }
  });

  it("Kasse nie doppelt: neues Gehalt plus verbleibende Abloese uebersteigen nie, was vorher da war", () => {
    for (const uebrig of [0, 10, 46, 120]) {
      for (const transferFrei of [0, 8, 31.7, 60, 150]) {
        for (const vorher of [30, 40, 52]) {
          for (const neu of [0, 3, 12, 23, 40]) {
            const zuschlag = uebrig / 2;
            const gehaltsSumme = vorher + neu;
            const n = nutzungAusKasse({ uebrig, regelBudget: 40, zuschlag, gehaltsSumme, neueGehaelter: neu, transferFrei });
            const rest = transferFrei - n.abzug;
            expect(rest).toBeGreaterThanOrEqual(-0.011);
            expect(n.abzug).toBeLessThanOrEqual(n.gebunden + 0.011);
            const altUeber = Math.max(0, vorher - 40);
            expect(n.gebunden + rest).toBeLessThanOrEqual(Math.max(uebrig - altUeber, transferFrei) + 0.011);
          }
        }
      }
    }
  });

  it("reicht die Kasse fuer beides, bleibt die Abloese unberuehrt (wahlweise erst, wenn es derselbe Coin ist)", () => {
    const n = nutzungAusKasse({ uebrig: 100, regelBudget: 40, zuschlag: 50, gehaltsSumme: 60, neueGehaelter: 20, transferFrei: 30 });
    expect(n.genutzt).toBe(20);
    expect(n.abzug).toBe(0);
  });
});
