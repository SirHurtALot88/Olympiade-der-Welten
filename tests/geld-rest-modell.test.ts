import { describe, expect, it } from "vitest";
import { berechneGeldRest, GELD_REST, kostenMitFehlendenPlaetzen, lohnWachstumEinnahmenFaktor, lohnWachstumFaktor, type GeldRestEingabe } from "@/lib/sponsors/geld-rest-modell";

/** Die Zahlen aus der zweiten Meinung (Spielstand Oly 0.5 S-C nach dem Draft). */
const eingabe = (faktor: number, extra: Partial<GeldRestEingabe> = {}): GeldRestEingabe => ({
  faktor,
  liga: {
    1: { klubs: 20, kosten: 1552, kassen: 757, planEigen: 648, tvAlt: 832, festAlt: 268 },
    2: { klubs: 20, kosten: 852, kassen: 831, planEigen: 486, tvAlt: 624, festAlt: 184 },
  },
  ...extra,
});

describe("Geldregel: Einnahmen beider Ligen = Kosten + (Faktor - 1) x Kassen", () => {
  for (const f of [0.7, 0.77, 1.0, 1.01, 1.24, 1.3]) {
    it(`Faktor ${f}: die Kassensumme bewegt sich um (Faktor - 1)`, () => {
      const r = berechneGeldRest(eingabe(f));
      const einnahmen = r.restJeLiga[1] + r.restJeLiga[2] + r.planEigen[1] + r.planEigen[2];
      expect(einnahmen - r.kosten).toBeCloseTo((f - 1) * r.kassen, 0);
    });
  }

  it("Schere: Liga 1 bekommt je Klub das 1,75-Fache der Liga 2, auf alle Einnahmen", () => {
    const r = berechneGeldRest(eingabe(1.01));
    expect((r.sollJeLiga[1] / 20) / (r.sollJeLiga[2] / 20)).toBeCloseTo(GELD_REST.schere, 3);
    expect((r.restJeLiga[1] + r.planEigen[1]) / (r.restJeLiga[2] + r.planEigen[2])).toBeCloseTo(1.75, 1);
  });

  it("ungleiche Klubzahl: die Schere gilt je Klub", () => {
    const e = eingabe(1);
    e.liga[2].klubs = 16;
    const r = berechneGeldRest(e);
    expect((r.sollJeLiga[1] / 20) / (r.sollJeLiga[2] / 16)).toBeCloseTo(1.75, 3);
  });

  it("TV-Geld und fester Sponsor werden im selben Verhaeltnis gekuerzt", () => {
    const r = berechneGeldRest(eingabe(1.01));
    expect(r.tvJeLiga[1] + r.festJeLiga[1]).toBeCloseTo(r.restJeLiga[1], 1);
    expect(r.tvJeLiga[1] / r.festJeLiga[1]).toBeCloseTo(832 / 268, 1);
  });

  it("der Rest wird nie negativ", () => {
    const e = eingabe(0.7);
    e.liga[1].planEigen = 99999;
    expect(berechneGeldRest(e).restJeLiga[1]).toBe(0);
  });

  it("Gehaltsbremse (aus zum Start) zaehlt von einer Erhoehung nur den Rest", () => {
    expect(berechneGeldRest(eingabe(1, { kostenVorher: 2000 })).kostenAnerkannt).toBe(2404);
    expect(berechneGeldRest(eingabe(1, { kostenVorher: 2000, bremse: 0.5 })).kostenAnerkannt).toBe(2202);
  });

  it("halb leerer Kader: jeder fehlende Platz bis 12 zaehlt mit dem Schnittgehalt der Liga (Fehler 21.12.)", () => {
    expect(kostenMitFehlendenPlaetzen({ gehalt: 36, unterhalt: 1, kader: 6, schnittGehaltLiga: 6 })).toBe(73);
    expect(kostenMitFehlendenPlaetzen({ gehalt: 70, unterhalt: 1, kader: 13, schnittGehaltLiga: 6 })).toBe(71);
  });
});

describe("Leichtes Wachstum (Scheibe 1c)", () => {
  it("anerkannte Kosten: drei Viertel echt, ein Viertel Grundlinie", () => {
    const ohne = berechneGeldRest(eingabe(1));
    expect(berechneGeldRest(eingabe(1, { grundlinie: ohne.kosten })).kostenAnerkannt).toBeCloseTo(ohne.kosten, 0);
    const r = berechneGeldRest(eingabe(1, { grundlinie: ohne.kosten * 1.2 }));
    expect(r.kostenAnerkannt).toBeCloseTo(ohne.kosten * 1.05, 0);
    expect(r.restJeLiga[1] + r.restJeLiga[2] + r.planEigen[1] + r.planEigen[2]).toBeCloseTo(r.kostenAnerkannt, 0);
  });

  it("Lohnhoehe +1,5 % je Saison; die Auslands-Einnahmen laufen den Gehaeltern nach, nie voraus", () => {
    expect(lohnWachstumFaktor(0)).toBe(1);
    expect(lohnWachstumFaktor(4)).toBeCloseTo(1.015 ** 4, 10);
    expect(lohnWachstumEinnahmenFaktor(0)).toBe(1);
    for (const n of [1, 4, 11]) {
      expect(lohnWachstumEinnahmenFaktor(n)).toBeGreaterThan(lohnWachstumEinnahmenFaktor(n - 1));
      expect(lohnWachstumEinnahmenFaktor(n)).toBeLessThan(lohnWachstumFaktor(n));
    }
    expect(lohnWachstumEinnahmenFaktor(11)).toBeCloseTo(1.155, 2);
  });
});
