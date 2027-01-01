import { describe, expect, it } from "vitest";

import { ausbauPreis, ausbauVorschau, bauKosten, leiterZeile, maxSchritte, offeneSchritte, plaetzeNachSchritten, unterhaltSaison } from "@/lib/arena/arena-modell";

/** Chris, 01.01.: auch im grossen Massstab (2,5) baut man in 1.000er- bzw. 100er-Schritten, ohne dass sich das Geld je Platz aendert. */
describe("Arena: kleine Ausbau-Schritte im Massstab 2,5", () => {
  const m = 2.5;
  const grund = { steh: 7500, sitz: 2500, loge: 0 };

  it("ein Schritt sind 1.000 Plaetze bzw. 100 Logen", () => {
    expect(plaetzeNachSchritten({ steh: 6600, sitz: 3800, loge: 100 }, { steh: 1, sitz: 1, loge: 1 }, m)).toEqual({ steh: 7600, sitz: 4800, loge: 200 });
  });

  it("5 kleine Schritte kosten und unterhalten so viel wie 2 Grundschritte (je 5.000 Plaetze)", () => {
    expect(ausbauPreis("steh", grund.steh, 5, m)).toBeCloseTo(bauKosten("steh", 0, 2), 5);
    const nachher = plaetzeNachSchritten(grund, { steh: 5 }, m);
    expect(unterhaltSaison(nachher, m)).toBeCloseTo(2 * 0.1, 5);
  });

  it("einzeln gebaut kostet so viel wie auf einmal, auch ueber die Staffelgrenze", () => {
    let plaetze = { ...grund };
    let summe = 0;
    for (let i = 0; i < maxSchritte("sitz", m); i += 1) {
      summe += ausbauPreis("sitz", plaetze.sitz, 1, m);
      plaetze = plaetzeNachSchritten(plaetze, { sitz: 1 }, m);
    }
    expect(plaetze.sitz).toBe(25000);
    expect(offeneSchritte("sitz", plaetze.sitz, m)).toBe(0);
    expect(summe).toBeCloseTo(bauKosten("sitz", 0, 9), 5);
    expect(leiterZeile("sitz", maxSchritte("sitz", m), false, 10, m).bauGesamt).toBeCloseTo(bauKosten("sitz", 0, 9), 5);
  });

  it("bis bezahlt je Schritt bleibt wie beim Grundschritt", () => {
    expect(leiterZeile("steh", 1, false, 10, m).bezahlt!).toBeCloseTo(leiterZeile("steh", 1, false).bezahlt!, 1);
  });

  it("Vorschau: mehr Unterhalt und Kosten nur anteilig", () => {
    const v = ausbauVorschau({ plaetze: grund, schritte: { loge: 1 }, fanbasis: 10000, stimmung: 50, liga1: false, sponsorStufe: 0.5, tabellenAnteil: 0.5, massstab: m });
    expect(v.kosten).toBeCloseTo(0.6, 5);
    expect(v.unterhalt).toBeCloseTo(0.04, 5);
  });
});
