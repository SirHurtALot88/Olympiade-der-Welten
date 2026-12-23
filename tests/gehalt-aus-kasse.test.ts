import { describe, expect, it } from "vitest";
import { berechneGehaltAusKasse, freiAusKasse, gehaltAusKasseErlaubt, nutzungAusKasse } from "@/lib/finance/gehalt-aus-kasse";

// Chris' Beispiel: 66 C Kasse, 20 C Ruecklage, die sicheren Einnahmen decken die Gehaelter.
const basis = { kasse: 66, ruecklage: 20, einnahmen: 40, ausgaben: 0, regelBudget: 40, gehaltsSumme: 40, feste: 40, folgeGebunden: 0, freiOhne: 0 };

describe("Gehalt aus der Kasse", () => {
  it("die Haelfte der Kasse ueber der Ruecklage kommt dazu", () => {
    const a = berechneGehaltAusKasse(basis);
    expect(a.uebrig).toBe(46);
    expect(a.betrag).toBe(23);
    expect(a.frei).toBe(23);
    expect(a.zuschlag).toBe(23);
    expect(a.gebunden).toBe(0);
    expect(freiAusKasse(a, 40)).toBe(23);
  });

  it("auch wenn die Gehaelter schon ueber dem Budget liegen: zusaetzlich frei, Budget deckt den Ueberhang", () => {
    const a = berechneGehaltAusKasse({ ...basis, gehaltsSumme: 75, transferFrei: 30 });
    // Kasse 66 - Ruecklage 20 - 35 ueber den sicheren Einnahmen = 11, die Haelfte davon.
    expect(a.uebrig).toBe(11);
    expect(a.betrag).toBe(5.5);
    expect(a.zuschlag).toBe(40.5);
    expect(freiAusKasse(a, 75)).toBe(5.5);
    // Alte Gehaelter ueber dem Budget nehmen dem Klub kein Abloesegeld: erst neue Vertraege tun das.
    expect(a.gebunden).toBe(0);
    expect(a.abzug).toBe(0);
  });

  it("genutzter Betrag wird nicht noch einmal vergeben und steht nicht mehr fuer Abloesen bereit", () => {
    const a = berechneGehaltAusKasse({ ...basis, gehaltsSumme: 63, neueGehaelter: 23, transferFrei: 46 });
    expect(a.ohneNeue).toBe(40);
    expect(a.zuschlag).toBe(23);
    expect(a.frei).toBe(0);
    expect(a.genutzt).toBe(23);
    expect(a.gebunden).toBe(23);
    expect(freiAusKasse(a, 63)).toBe(0);
    // Die Kasse traegt nicht beides voll: was fuers Gehalt genutzt wurde, fehlt bei den Abloesen.
    expect(a.abzug).toBe(23);
  });

  it("ein Kauf mit Abloese nach der Nutzung macht den Klub nicht nachtraeglich „ueber Budget“", () => {
    const a = berechneGehaltAusKasse({ ...basis, kasse: 43, gehaltsSumme: 63, neueGehaelter: 23, abloesenBezahlt: 23 });
    expect(a.zuschlag).toBe(23);
    expect(a.zuschlagBasis).toBe(46);
    expect(freiAusKasse(a, 63)).toBe(0);
  });

  it("die Ruecklage steht am Saisonende, auch wenn alles genutzt wird (mit Apron-Abgabe)", () => {
    const apron = (g: number) => Math.max(0, g - 50) * 0.8;
    for (const kasse of [25, 40, 66, 120]) {
      for (const einnahmen of [20, 40, 70]) {
        for (const gehaltsSumme of [30, 45, 60, 90]) {
          const a = berechneGehaltAusKasse({ ...basis, kasse, einnahmen, ausgaben: 3, gehaltsSumme, apron });
          if (a.betrag <= 0) continue;
          const summe = gehaltsSumme + a.betrag;
          expect(kasse + einnahmen - summe - apron(summe) - 3).toBeGreaterThanOrEqual(basis.ruecklage - 0.02);
        }
      }
    }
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
    expect(berechneGehaltAusKasse({ ...basis, ausgaben: 50 }).zuschlag).toBe(0);
    expect(berechneGehaltAusKasse({ ...basis, gehaltsSumme: 90 }).zuschlag).toBe(0);
  });

  it("die Abgabe auf das Mehrgehalt kommt aus derselben Haelfte, die auf das heutige Gehalt ist vorher abgezogen", () => {
    const a = berechneGehaltAusKasse({ ...basis, apron: (g) => Math.max(0, g - 10) });
    expect(a.verplant).toBe(30);
    expect(a.uebrig).toBe(16);
    expect(a.betrag).toBeCloseTo(4, 1);
    expect(a.apronTeil).toBeCloseTo(4, 1);
    expect(a.apronAbgabe).toBeCloseTo(34, 1);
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
            const betrag = uebrig / 2;
            const n = nutzungAusKasse({ uebrig, regelBudget: 40, betrag, gehaltsSumme: vorher + neu, neueGehaelter: neu, transferFrei });
            const rest = transferFrei - n.abzug;
            expect(rest).toBeGreaterThanOrEqual(-0.011);
            expect(n.abzug).toBeLessThanOrEqual(n.gebunden + 0.011);
            expect(n.gebunden + rest).toBeLessThanOrEqual(Math.max(uebrig, transferFrei) + 0.011);
          }
        }
      }
    }
  });

  it("reicht die Kasse fuer beides, bleibt die Abloese unberuehrt (wahlweise erst, wenn es derselbe Coin ist)", () => {
    const n = nutzungAusKasse({ uebrig: 100, regelBudget: 40, betrag: 50, gehaltsSumme: 60, neueGehaelter: 20, transferFrei: 30 });
    expect(n.genutzt).toBe(20);
    expect(n.abzug).toBe(0);
  });
});
