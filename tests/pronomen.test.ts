import { describe, expect, it } from "vitest";
import { geschlechtZuPronomenKey, pronomen } from "../lib/text/pronomen";

describe("pronomen", () => {
  it("erkennt Geschlechter wie der Transfermarkt-Filter", () => {
    expect(geschlechtZuPronomenKey("m")).toBe("m");
    expect(geschlechtZuPronomenKey("Female")).toBe("f");
    expect(geschlechtZuPronomenKey("w")).toBe("f");
    expect(geschlechtZuPronomenKey("x")).toBe("n");
    expect(geschlechtZuPronomenKey(undefined)).toBe("n");
  });

  it("männlich: er, ihn, ihm, sein-Reihe", () => {
    const p = pronomen({ gender: "m" });
    expect([p.er, p.Er, p.ihn, p.ihm, p.seiner]).toEqual(["er", "Er", "ihn", "ihm", "seiner"]);
    expect([p.sein(), p.sein("e"), p.sein("en"), p.sein("em"), p.sein("er"), p.sein("es")]).toEqual([
      "sein", "seine", "seinen", "seinem", "seiner", "seines",
    ]);
    expect([p.artikel, p.nomen, p.dieser]).toEqual(["der", "Spieler", "dieser"]);
  });

  it("weiblich: sie, ihr, ihre-Reihe", () => {
    const p = pronomen("f");
    expect([p.er, p.Er, p.ihn, p.Ihn, p.ihm, p.Ihm, p.seiner]).toEqual(["sie", "Sie", "sie", "Sie", "ihr", "Ihr", "ihrer"]);
    expect([p.sein(), p.sein("e"), p.sein("en"), p.sein("em"), p.sein("er"), p.sein("es")]).toEqual([
      "ihr", "ihre", "ihren", "ihrem", "ihrer", "ihres",
    ]);
    expect(p.Sein("e")).toBe("Ihre");
    expect([p.artikel, p.nomen]).toEqual(["die", "Spielerin"]);
  });

  it("neutral: es, ihm, sein", () => {
    const p = pronomen({ gender: "n" });
    expect([p.er, p.ihn, p.ihm, p.sein("en"), p.artikel, p.nomen]).toEqual(["es", "es", "ihm", "seinen", "das", "Wesen"]);
  });

  it("repräsentative Sätze", () => {
    const satz = (g: string, name: string) => {
      const p = pronomen(g);
      return `${name} erfüllt ${p.sein("en")} Vertrag weiter — das kostet ${p.ihn} Moral. ${p.Er} darf erneut fragen.`;
    };
    expect(satz("m", "Thorn")).toBe("Thorn erfüllt seinen Vertrag weiter — das kostet ihn Moral. Er darf erneut fragen.");
    expect(satz("f", "Lyra")).toBe("Lyra erfüllt ihren Vertrag weiter — das kostet sie Moral. Sie darf erneut fragen.");
    expect(satz("n", "Golem")).toBe("Golem erfüllt seinen Vertrag weiter — das kostet es Moral. Es darf erneut fragen.");
  });
});
