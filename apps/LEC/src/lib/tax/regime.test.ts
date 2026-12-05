import { describe, expect, it } from "vitest";
import { PREISKALKULATION_UST, REGEL_UST, REGELBESTEUERUNG_AB, umsatzsteuerAm, ustAnteil } from "./regime";

describe("umsatzsteuerAm", () => {
  it("31.12.2026 23:30 Berlin ist noch Kleinunternehmer", () => {
    expect(umsatzsteuerAm(new Date("2026-12-31T22:30:00Z"))).toBeNull();
  });
  it("01.01.2027 00:10 Berlin gilt die Regelbesteuerung", () => {
    expect(umsatzsteuerAm(new Date("2026-12-31T23:10:00Z"))).toEqual(REGEL_UST);
  });
  it("heute (05.12.2026) und vor 2027 ist null, spaeter REGEL_UST", () => {
    expect(umsatzsteuerAm(new Date("2026-12-05T12:00:00Z"))).toBeNull();
    expect(umsatzsteuerAm(new Date("2027-07-01T10:00:00Z"))).toEqual(REGEL_UST);
  });
  it("Stichtag und Konstanten", () => {
    expect(REGELBESTEUERUNG_AB).toBe("2027-01-01");
    expect(REGEL_UST).toEqual({ satz: 0.19, ekMitRechnung: 0.5 });
    expect(PREISKALKULATION_UST).toEqual(REGEL_UST);
  });
});

describe("ustAnteil", () => {
  it("ist 19/119", () => {
    expect(ustAnteil(REGEL_UST)).toBeCloseTo(19 / 119, 12);
  });
});
