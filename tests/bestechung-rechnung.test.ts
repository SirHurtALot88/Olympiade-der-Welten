import { describe, expect, it } from "vitest";
import { BESTECHUNG, bestechungsPreisCent, rechneBestechung, type BestechungsEingabe, type BestechungsSpieler } from "@/lib/bestechung/bestechung";

const gauner: BestechungsSpieler = { id: "gauner", fairness: 14, ehrgeiz: 70, betruegerisch: true, gehaltC: 2 };
const braver: BestechungsSpieler = { id: "braver", fairness: 74, ehrgeiz: 90, betruegerisch: false, gehaltC: 10 };

function eingabe(i: number, extra: Partial<BestechungsEingabe> = {}, bestechlichkeit = 0.6, disziplinId = "hockey"): BestechungsEingabe {
  return {
    saat: "s", teamId: "t", seasonId: "season-1", matchdayId: `matchday-${i}`, bisherInSaison: 0, zuletztVerloren: false,
    gelegenheiten: [{ disziplinId, schiri: { id: "r", bestechlichkeit }, spieler: [gauner, braver] }],
    ...extra,
  };
}
const faelle = (extra: Partial<BestechungsEingabe> = {}, b?: number, d?: string) =>
  Array.from({ length: 4000 }, (_, i) => rechneBestechung(eingabe(i, extra, b, d))).filter((f) => f !== null);

describe("rechneBestechung", () => {
  it("ist deterministisch, selten und trifft nur Kandidaten", () => {
    // Bestechlichkeit 0,21 = mittleres Schiri-Gewicht: hier gilt die Grundchance.
    const alle = faelle({}, 0.21);
    expect(faelle({}, 0.21)).toEqual(alle);
    expect(alle.length / 4000).toBeGreaterThan(0.05);
    expect(alle.length / 4000).toBeLessThan(0.09);
    expect(new Set(alle.map((f) => f.spielerId))).toEqual(new Set(["gauner"]));
  });

  it("hoert bei der Obergrenze auf und braucht eine Disziplin mit Schiri", () => {
    expect(faelle({ bisherInSaison: BESTECHUNG.maxJeSaison })).toEqual([]);
    expect(faelle({}, 0.6, "spurt")).toEqual([]);
    expect(faelle({ teamGroesse: () => 2 }, 0.6, "climbing")).toEqual([]);
    expect(faelle({ teamGroesse: () => 3 }, 0.6, "climbing").length).toBeGreaterThan(0);
  });

  it("besticht nur in Disziplinen mit Unterbrechung mitten im Spiel", () => {
    expect(faelle({}, 0.6, "time-trial").every((f) => f.zeitpunkt === "vorher")).toBe(true);
    const imSpiel = faelle().filter((f) => f.zeitpunkt === "im-spiel").length / faelle().length;
    expect(imSpiel).toBeGreaterThan(0.65);
    expect(imSpiel).toBeLessThan(0.85);
  });

  it("der unbestechliche Schiri wirkt nie, der kaeufliche meldet nie", () => {
    expect(faelle({}, 0).some((f) => f.ausgang === "wirkt")).toBe(false);
    expect(faelle({}, 0).some((f) => f.ausgang === "auffliegt")).toBe(true);
    expect(faelle({}, 0.85, "time-trial").some((f) => f.ausgang === "auffliegt")).toBe(false);
  });

  it("die Neigung aus frueheren Antworten verschiebt die Haeufigkeit", () => {
    const mit = (neigung: number) => faelle({ gelegenheiten: [{ disziplinId: "hockey", schiri: { id: "r", bestechlichkeit: 0.6 }, spieler: [{ ...gauner, neigung }] }] }).length;
    expect(mit(0.4)).toBeLessThan(mit(1));
    expect(mit(1.5)).toBeGreaterThan(mit(1));
  });

  it("Preis: ein Fuenftel des Gehalts zwischen 0,3 und 3 C", () => {
    expect([bestechungsPreisCent(0.5), bestechungsPreisCent(2), bestechungsPreisCent(40)]).toEqual([30, 40, 300]);
  });
});
