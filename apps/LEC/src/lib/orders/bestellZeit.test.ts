import { describe, expect, it } from "vitest";
import { bestellZeit } from "./persist";

describe("bestellZeit", () => {
  const echt = new Date("2027-01-01T12:08:33Z");
  it("behält die echte Uhrzeit, wenn Billbee nur Mitternacht (Berlin) am selben Tag liefert", () => {
    expect(bestellZeit(echt, new Date("2026-12-31T23:00:00Z")).getTime()).toBe(echt.getTime());
  });
  it("behält sie auch bei UTC-Mitternacht", () => {
    expect(bestellZeit(echt, new Date("2027-01-01T00:00:00Z")).getTime()).toBe(echt.getTime());
  });
  it("nimmt einen anderen Tag an (Tag und Umsatz folgen Billbee)", () => {
    const neu = new Date("2027-01-02T00:00:00Z");
    expect(bestellZeit(echt, neu).getTime()).toBe(neu.getTime());
  });
  it("nimmt eine echte neue Zeit an und eine erste Speicherung", () => {
    const neu = new Date("2027-01-01T12:09:00Z");
    expect(bestellZeit(echt, neu).getTime()).toBe(neu.getTime());
    expect(bestellZeit(null, new Date("2026-12-31T23:00:00Z")).toISOString()).toBe("2026-12-31T23:00:00.000Z");
  });
});
