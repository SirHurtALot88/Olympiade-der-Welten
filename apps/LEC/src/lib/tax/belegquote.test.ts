import { describe, expect, it } from "vitest";
import { annahmeHinweis, ersparnisBeiZiel, wareneinkaufBrutto, euroProPunkt, privatLohntBis, quoteRow, quoteTone } from "./belegquote";

describe("Belegquote", () => {
  it("Ampel: 75 % Ziel, unter 50 % rot", () => {
    expect(quoteTone(0.8)).toBe("good");
    expect(quoteTone(0.75)).toBe("good");
    expect(quoteTone(0.6)).toBe("warn");
    expect(quoteTone(0.3)).toBe("crit");
  });
  it("Quote je Monat nur ab 2027 und mit Wareneinkauf", () => {
    // Ab 2027 steht der Wareneinkauf der EÜR netto: 352,10 € netto + 300 € × 19/119 Vorsteuer = 400 € brutto, Quote 75 %
    expect(quoteRow({ month: "2027-01", haendler: 300, wareneinkauf: 400 - (300 * 19) / 119 })).toMatchObject({ quote: 0.75, tone: "good" });
    expect(quoteRow({ month: "2026-12", haendler: 300, wareneinkauf: 400 }).quote).toBeNull();
    expect(quoteRow({ month: "2027-02", haendler: 300, wareneinkauf: null }).quote).toBeNull();
    expect(quoteRow({ month: "2027-02", haendler: 300, wareneinkauf: 0 }).quote).toBeNull();
    expect(quoteRow({ month: "2027-03", haendler: 500, wareneinkauf: 400 }).quote).toBe(1);
  });
  it("Euro je Punkt: Wareneinkauf Vorjahr × 19/119 × 1 %", () => {
    expect(euroProPunkt(11_900)).toBe(19);
    expect(euroProPunkt(-5)).toBe(0);
  });
  it("R7: Wareneinkauf ab 2027 netto in Brutto umgerechnet, davor unverändert", () => {
    expect(wareneinkaufBrutto("2027-03", 1000, 595)).toBeCloseTo(1095, 2);
    expect(wareneinkaufBrutto("2026-11", 1000, 595)).toBe(1000);
  });
  it("Ersparnis bei Ziel 75 %: fehlende Punkte × Euro je Punkt", () => {
    expect(ersparnisBeiZiel(0.5, 11_900)).toEqual({ istProzent: 50, punkte: 25, euro: 475 });
    expect(ersparnisBeiZiel(0.9, 11_900).euro).toBe(0);
  });
  it("Hinweis erst nach drei Monaten und nur bei Abweichung von 50 %", () => {
    const m = (month: string, haendler: number) => quoteRow({ month, haendler, wareneinkauf: 1000 });
    expect(annahmeHinweis([m("2027-01", 800), m("2027-02", 800)])).toBeNull();
    const h = annahmeHinweis([m("2027-01", 800), m("2027-02", 700), m("2027-03", 900)]);
    expect(h?.monate).toBe(3);
    expect(h?.text).toBe("Annahme in der Kalkulation (50 %) auf Ist (71 %, 3 Monate) setzen?");
    expect(annahmeHinweis([m("2027-01", 540), m("2027-02", 540), m("2027-03", 540)])).toBeNull();
  });
});

describe("Faustregel privat lohnt bis", () => {
  it("Händlerpreis ÷ 1,19", () => {
    expect(privatLohntBis(11.9)).toBe(10);
    expect(privatLohntBis(5)).toBe(4.2);
  });
});
