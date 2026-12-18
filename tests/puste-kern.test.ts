import { describe, expect, it } from "vitest";
import {
  PUSTE_PARAMETER_STANDARD,
  ausdauerAusWerten,
  darfAktion,
  erholeSchritt,
  erzeugePuste,
  kosteAktion,
  pusteAnteil,
  pusteAnzeige,
  pusteErholungJeSek,
  pusteMaxVon,
} from "@/lib/resolve/puste-kern";

describe("puste-kern: Vorrat und Erholung aus den Spielerwerten", () => {
  it("Vorrat auf der Hockey-Skala: AUSDAUER 21 gibt 50, AUSDAUER 75 gibt 127", () => {
    expect(pusteMaxVon(21)).toBe(50);
    expect(pusteMaxVon(75)).toBe(127);
  });

  it("fehlende oder kaputte Werte zaehlen als 50, Werte werden auf 0 bis 100 begrenzt", () => {
    expect(pusteMaxVon(null)).toBe(pusteMaxVon(50));
    expect(pusteMaxVon(Number.NaN)).toBe(pusteMaxVon(50));
    expect(pusteMaxVon(-20)).toBe(pusteMaxVon(0));
    expect(pusteMaxVon(250)).toBe(pusteMaxVon(100));
    expect(ausdauerAusWerten({ stamina: 64 })).toBe(64);
    expect(ausdauerAusWerten({})).toBe(50);
    expect(ausdauerAusWerten(null)).toBe(50);
  });

  it("Erholung: 0,34 je Sekunde bei AUSDAUER 50, mehr bei hoher, weniger bei niedriger", () => {
    expect(pusteErholungJeSek(50)).toBeCloseTo(0.34, 10);
    expect(pusteErholungJeSek(100)).toBeGreaterThan(pusteErholungJeSek(50));
    expect(pusteErholungJeSek(0)).toBeLessThan(pusteErholungJeSek(50));
  });

  it("neuer Spieler ist voll und nicht in der Pause", () => {
    const z = erzeugePuste(60);
    expect(z).toEqual({ vorrat: pusteMaxVon(60), max: pusteMaxVon(60), pause: false });
    expect(darfAktion(z)).toBe(true);
  });
});

describe("puste-kern: Aktionen und Pause", () => {
  it("eine Aktion kostet Puste und aendert den Eingang nicht", () => {
    const z = erzeugePuste(50);
    const n = kosteAktion(z, 10);
    expect(n.vorrat).toBe(z.max - 10);
    expect(z.vorrat).toBe(z.max);
    expect(n.pause).toBe(false);
  });

  it("leer heisst Pause: Vorrat 0, keine weitere Aktion", () => {
    const z = erzeugePuste(21);
    const n = kosteAktion(z, z.max + 5);
    expect(n.vorrat).toBe(0);
    expect(n.pause).toBe(true);
    expect(darfAktion(n)).toBe(false);
    expect(kosteAktion(n, 3)).toBe(n);
  });

  it("ungueltige Kosten kosten nichts", () => {
    const z = erzeugePuste(50);
    expect(kosteAktion(z, 0)).toBe(z);
    expect(kosteAktion(z, -4)).toBe(z);
    expect(kosteAktion(z, Number.NaN)).toBe(z);
  });

  it("Pause endet erst bei der Mindesterholung, dann geht es wieder", () => {
    const p = PUSTE_PARAMETER_STANDARD;
    let z = kosteAktion(erzeugePuste(50), 1e9);
    expect(z.pause).toBe(true);
    let sek = 0;
    while (z.pause && sek < 600) {
      z = erholeSchritt(z, 1, 50);
      sek += 1;
      if (z.pause) expect(z.vorrat).toBeLessThan(z.max * p.pauseEndeAnteil);
    }
    expect(z.pause).toBe(false);
    expect(z.vorrat).toBeGreaterThanOrEqual(z.max * p.pauseEndeAnteil);
    expect(darfAktion(z)).toBe(true);
    expect(sek).toBeGreaterThan(1);
  });

  it("in der Pause erholt sich die Figur schneller als beim Weiterspielen", () => {
    const leer = kosteAktion(erzeugePuste(50), 1e9);
    const halb = { vorrat: 0, max: leer.max, pause: false };
    expect(erholeSchritt(leer, 1, 50).vorrat).toBeGreaterThan(erholeSchritt(halb, 1, 50).vorrat);
  });

  it("Erholung ueberschreitet das Maximum nie und aendert nichts bei vollem Atem", () => {
    const z = erzeugePuste(50);
    expect(erholeSchritt(z, 10, 50)).toBe(z);
    const fast = { ...z, vorrat: z.max - 0.1 };
    expect(erholeSchritt(fast, 100, 50).vorrat).toBe(z.max);
  });

  it("Zeitschritt 0, negativ oder NaN aendert nichts", () => {
    const z = kosteAktion(erzeugePuste(50), 20);
    expect(erholeSchritt(z, 0, 50)).toBe(z);
    expect(erholeSchritt(z, -1, 50)).toBe(z);
    expect(erholeSchritt(z, Number.NaN, 50)).toBe(z);
  });

  it("hohe AUSDAUER haelt laenger durch und erholt sich schneller", () => {
    const lauf = (ausdauer: number) => {
      let z = erzeugePuste(ausdauer);
      let aktionen = 0;
      for (let s = 0; s < 120; s++) {
        if (darfAktion(z)) {
          z = kosteAktion(z, 4);
          aktionen += 1;
        }
        z = erholeSchritt(z, 1, ausdauer);
      }
      return aktionen;
    };
    expect(lauf(80)).toBeGreaterThan(lauf(30));
  });

  it("deterministisch: gleiche Eingabe, gleiches Ergebnis", () => {
    const ablauf = () => {
      let z = erzeugePuste(47);
      const spur: number[] = [];
      for (let s = 0; s < 50; s++) {
        z = erholeSchritt(kosteAktion(z, 3.5), 0.5, 47);
        spur.push(z.vorrat);
      }
      return spur;
    };
    expect(ablauf()).toEqual(ablauf());
  });
});

describe("puste-kern: Anzeige", () => {
  const max = 100;
  const mit = (vorrat: number, pause = false) => ({ vorrat, max, pause });

  it("voll, mittel, knapp, leer und Pause haben Stufe, Farbe und Text", () => {
    expect(pusteAnzeige(mit(100))).toMatchObject({ anteil: 1, prozent: 100, stufe: "voll", farbe: "gruen", text: "Puste 100 %" });
    expect(pusteAnzeige(mit(50))).toMatchObject({ prozent: 50, stufe: "mittel", farbe: "gelb", text: "Puste 50 %" });
    expect(pusteAnzeige(mit(20))).toMatchObject({ prozent: 20, stufe: "knapp", farbe: "rot" });
    expect(pusteAnzeige(mit(0))).toMatchObject({ prozent: 0, stufe: "leer", farbe: "rot", text: "Puste leer" });
    expect(pusteAnzeige(mit(10, true))).toMatchObject({ stufe: "pause", farbe: "grau" });
    expect(pusteAnzeige(mit(10, true)).text).toContain("Pause");
  });

  it("Grenzen: 75 % ist voll, 30 % ist noch mittel", () => {
    expect(pusteAnzeige(mit(75)).stufe).toBe("voll");
    expect(pusteAnzeige(mit(74)).stufe).toBe("mittel");
    expect(pusteAnzeige(mit(30)).stufe).toBe("mittel");
    expect(pusteAnzeige(mit(29)).stufe).toBe("knapp");
  });

  it("Anteil bleibt zwischen 0 und 1, auch bei kaputtem Zustand", () => {
    expect(pusteAnteil(mit(250))).toBe(1);
    expect(pusteAnteil(mit(-5))).toBe(0);
    expect(pusteAnteil({ vorrat: 3, max: 0, pause: false })).toBe(1);
  });
});
