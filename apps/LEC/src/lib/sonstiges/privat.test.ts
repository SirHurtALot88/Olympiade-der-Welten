import { describe, expect, it } from "vitest";
import { istPrivateBestellung, istPrivatePosition } from "./privat";

describe("Privatverkauf erkennen", () => {
  it("Thomas Sabo ist privat, Yu-Gi-Oh nicht", () => {
    expect(istPrivatePosition({ title: "Thomas Sabo Charm Oktopus grün Zirkonia Perle 925 Silber", articleIsCard: false })).toBe(true);
    expect(istPrivatePosition({ title: "Thomas Sabo Charm", articleIsCard: null })).toBe(true);
    expect(istPrivatePosition({ title: "Yu-Gi-Oh! RA03-DE056 Einer für Einen", articleIsCard: true })).toBe(false);
    expect(istPrivatePosition({ title: "Pokémon Glurak", articleIsCard: null })).toBe(false);
  });
  it("gemischte Bestellung zählt normal, leere nie privat", () => {
    expect(istPrivateBestellung([{ title: "Galaxy Watch6" }, { title: "Yu-Gi-Oh! RA03-DE056 Karte" }])).toBe(false);
    expect(istPrivateBestellung([{ title: "Galaxy Watch6" }, { title: "Soundcore Space One" }])).toBe(true);
    expect(istPrivateBestellung([])).toBe(false);
  });
});
