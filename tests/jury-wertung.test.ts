import { describe, expect, it } from "vitest";
import {
  JURY_GROESSE_ALT,
  JURY_GROESSE_NEU,
  JURY_PARAMETER_ALT,
  JURY_PARAMETER_NEU,
  JUROR_NEIGUNGEN,
  juryBesetzung,
  juryBewertung,
  juryNote,
  juryUrteil,
  teamJuryWertung,
} from "@/lib/resolve/jury-wertung";

describe("jury-wertung: Streichwerte", () => {
  it("fuenf Noten: beste und schlechteste fallen weg, die drei mittleren zaehlen", () => {
    const b = juryBewertung([6.5, 9.0, 7.0, 4.0, 7.5]);
    expect(b.gestrichenBeste).toBe(1);
    expect(b.gestrichenSchlechteste).toBe(3);
    expect(b.gewertet).toEqual([0, 2, 4]);
    expect(b.tafel).toEqual(["zaehlt", "gestrichen-beste", "zaehlt", "gestrichen-schlechteste", "zaehlt"]);
    expect(b.summe).toBe(21);
    expect(b.mittel).toBe(7);
  });

  it("ein Ausreisser (gekaufte 10) verschiebt das Ergebnis nicht", () => {
    expect(juryBewertung([5, 5, 5, 5, 10]).mittel).toBe(5);
    expect(juryBewertung([5, 5, 5, 5, 0]).mittel).toBe(5);
  });

  it("Gleichstand: es faellt genau eine beste und genau eine schlechteste weg, nie dieselbe", () => {
    const b = juryBewertung([7, 7, 7, 7, 7]);
    expect(b.gestrichenSchlechteste).toBe(0);
    expect(b.gestrichenBeste).toBe(4);
    expect(b.gewertet).toEqual([1, 2, 3]);
    const c = juryBewertung([9, 6, 9, 6, 8]);
    expect(c.gestrichenSchlechteste).toBe(1);
    expect(c.gestrichenBeste).toBe(2);
    expect(c.gewertet.length).toBe(3);
  });

  it("alte Regel (streichen aus) zaehlt jede Note", () => {
    const b = juryBewertung([6, 8, 7], false);
    expect(b.gestrichenBeste).toBeNull();
    expect(b.gestrichenSchlechteste).toBeNull();
    expect(b.gewertet).toEqual([0, 1, 2]);
    expect(b.mittel).toBe(7);
  });

  it("unter drei Noten wird nie gestrichen, leere Jury ergibt 0", () => {
    expect(juryBewertung([4, 9]).gewertet).toEqual([0, 1]);
    expect(juryBewertung([8]).mittel).toBe(8);
    expect(juryBewertung([]).mittel).toBe(0);
    expect(juryBewertung([]).summe).toBe(0);
  });

  it("Noten werden auf 0 bis 10 und eine Nachkommastelle begrenzt, kaputte Werte zaehlen als 0", () => {
    const b = juryBewertung([12, -3, Number.NaN, 6.26, 6.24], false);
    expect(b.noten).toEqual([10, 0, 0, 6.3, 6.2]);
  });

  it("drei Noten mit Streichen: genau eine Note zaehlt", () => {
    const b = juryBewertung([3, 8, 6]);
    expect(b.gewertet).toEqual([2]);
    expect(b.mittel).toBe(6);
  });
});

describe("jury-wertung: Besetzung und Noten", () => {
  it("gleiche Saat gleiche Jury, andere Saat andere Reihenfolge moeglich", () => {
    expect(juryBesetzung("spiel-1|eiskunstlauf")).toEqual(juryBesetzung("spiel-1|eiskunstlauf"));
    const verschieden = new Set(Array.from({ length: 20 }, (_, i) => juryBesetzung(`spiel-${i}`).map((j) => j.neigung).join(",")));
    expect(verschieden.size).toBeGreaterThan(3);
  });

  it("fuenf Juroren: jede Vorliebe kommt vor, Strenge bleibt klein", () => {
    for (let i = 0; i < 50; i += 1) {
      const jury = juryBesetzung(`s${i}`, JURY_GROESSE_NEU);
      expect(jury).toHaveLength(5);
      expect(new Set(jury.map((j) => j.neigung))).toEqual(new Set(JUROR_NEIGUNGEN));
      expect(jury.map((j) => j.platz)).toEqual([0, 1, 2, 3, 4]);
      for (const j of jury) expect(Math.abs(j.strenge)).toBeLessThanOrEqual(0.4);
    }
  });

  it("alte Jury hat drei Juroren, alle drei Vorlieben", () => {
    const jury = juryBesetzung("s", JURY_GROESSE_ALT);
    expect(jury.map((j) => j.neigung).sort()).toEqual([...JUROR_NEIGUNGEN].sort());
  });

  it("die Vorliebe ist nur eine Tendenz: kleiner Zuschlag, Grundleistung bleibt fuehrend", () => {
    const technikRichter = { platz: 0, neigung: "technik" as const, strenge: 0 };
    const starkInTechnik = juryNote(technikRichter, { leistung: 6, technik: 10 }, "x");
    const schwachInTechnik = juryNote(technikRichter, { leistung: 6, technik: 0 }, "x");
    expect(starkInTechnik).toBeGreaterThan(schwachInTechnik);
    // Spreizung durch die Vorliebe: hoechstens 0,2 x 10 = 2 Punkte, nie mehr als die Grundleistung selbst.
    expect(starkInTechnik - schwachInTechnik).toBeLessThanOrEqual(2.0 + 0.11);
    // Ein gleich gutes Profil aus anderer Richtung ueberholt keine klar bessere Grundleistung.
    const klarBesser = juryNote(technikRichter, { leistung: 8, technik: 0 }, "x");
    expect(klarBesser).toBeGreaterThan(juryNote(technikRichter, { leistung: 5, technik: 10 }, "x"));
  });

  it("jede Note liegt in 0 bis 10 mit einer Nachkommastelle", () => {
    const jury = juryBesetzung("rand");
    for (const leistung of [0, 0.3, 5, 9.8, 10, 15, -2]) {
      for (let i = 0; i < 20; i += 1) {
        for (const j of jury) {
          const n = juryNote(j, { leistung, charme: 10, mut: 0 }, `t${i}`);
          expect(n).toBeGreaterThanOrEqual(0);
          expect(n).toBeLessThanOrEqual(10);
          expect(Math.round(n * 10) / 10).toBe(n);
        }
      }
    }
  });

  it("bessere Leistung bekommt im Mittel die bessere Jurywertung (Rangtreue des Bausteins)", () => {
    let treffer = 0;
    const n = 400;
    for (let i = 0; i < n; i += 1) {
      const jury = juryBesetzung(`rt${i}`);
      const gut = juryUrteil(jury, { leistung: 7.0 }, `g${i}`).mittel;
      const knapp = juryUrteil(jury, { leistung: 6.4 }, `k${i}`).mittel;
      if (gut > knapp) treffer += 1;
    }
    expect(treffer / n).toBeGreaterThan(0.7);
  });

  it("neue Jury streut weniger als die alte (fuenf mit Streichen gegen drei ohne)", () => {
    const abw = (parameter: typeof JURY_PARAMETER_NEU): number => {
      let s = 0;
      const n = 600;
      for (let i = 0; i < n; i += 1) {
        const jury = juryBesetzung(`v${i}`, parameter.groesse);
        const m = juryUrteil(jury, { leistung: 6 }, `a${i}`, parameter).mittel;
        s += (m - 6) ** 2;
      }
      return s / n;
    };
    expect(abw(JURY_PARAMETER_NEU)).toBeLessThan(abw(JURY_PARAMETER_ALT));
  });
});

describe("jury-wertung: Teams mit 2 bis 6 Spielern", () => {
  const jury = juryBesetzung("team-test");
  for (const slots of [2, 3, 4, 5, 6]) {
    it(`${slots} Auftritte je Team: eine Bewertung je Auftritt, Schnitt bleibt vergleichbar`, () => {
      const auftritte = Array.from({ length: slots }, () => ({ leistung: 7 }));
      const e = teamJuryWertung(jury, auftritte, "heim", JURY_PARAMETER_NEU);
      expect(e.auftritte).toHaveLength(slots);
      for (const a of e.auftritte) expect(a.gewertet).toHaveLength(3);
      expect(e.summe).toBeCloseTo(e.auftritte.reduce((s, a) => s + a.mittel, 0), 1);
      expect(e.durchschnitt).toBeGreaterThan(5.5);
      expect(e.durchschnitt).toBeLessThan(8.5);
    });
  }

  it("ohne Auftritt keine Wertung, ohne Absturz", () => {
    const e = teamJuryWertung(jury, [], "leer");
    expect(e).toEqual({ auftritte: [], summe: 0, durchschnitt: 0 });
  });

  it("zwei Auftritte desselben Teams teilen nicht dieselbe Tagesform", () => {
    const e = teamJuryWertung(jury, [{ leistung: 7 }, { leistung: 7 }], "heim");
    expect(e.auftritte[0].noten).not.toEqual(e.auftritte[1].noten);
  });

  it("dieselbe Eingabe ergibt dieselbe Wertung", () => {
    const a = teamJuryWertung(jury, [{ leistung: 6.5, charme: 9 }], "heim");
    const b = teamJuryWertung(jury, [{ leistung: 6.5, charme: 9 }], "heim");
    expect(a).toEqual(b);
  });
});
