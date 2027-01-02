import { describe, expect, it } from "vitest";
import { naechsterSchritt, preisSenkung, startsatzFuerPreis } from "./neueKarten";

describe("Neue Karten: nächster Schritt", () => {
  it("vor 30 Tagen nur beobachten", () => {
    const s = naechsterSchritt({ tage: 10, verkauft: 0, satz: 7, preis: 6.99 });
    expect(s).toMatchObject({ art: "beobachten", faellig: false });
    expect(s.text).toContain("20 Tagen");
  });
  it("verkauft: kein Schritt, egal wie alt", () => {
    expect(naechsterSchritt({ tage: 95, verkauft: 2, satz: 7, preis: 9.99 })).toMatchObject({ art: "verkauft", faellig: false });
  });
  it("30 Tage ohne Verkauf: Satz anheben, bei hohem Satz Preis prüfen", () => {
    expect(naechsterSchritt({ tage: 31, verkauft: 0, satz: 7, preis: 9.99 })).toMatchObject({ art: "satz", checkpoint: 30, faellig: true });
    expect(naechsterSchritt({ tage: 31, verkauft: 0, satz: 10, preis: 9.99 })).toMatchObject({ art: "preis", checkpoint: 30 });
  });
  it("60 Tage: unter 5 € 3er-Pack, sonst Preis senken", () => {
    expect(naechsterSchritt({ tage: 60, verkauft: 0, satz: 9, preis: 4.99, bestand: 3 })).toMatchObject({ art: "pack", checkpoint: 60 });
    expect(naechsterSchritt({ tage: 60, verkauft: 0, satz: 9, preis: 4.99, bestand: 1 })).toMatchObject({ art: "beobachten", checkpoint: 60, faellig: false });
    const s = naechsterSchritt({ tage: 70, verkauft: 0, satz: 9, preis: 9.99 });
    expect(s).toMatchObject({ art: "preis", checkpoint: 60 });
    expect(s.text).toContain("8,99");
  });
  it("unter 5 €: ab 90 Tagen 20 % bei gleichem Preis, ab 180 Tagen 3,99 €, danach auslisten", () => {
    expect(naechsterSchritt({ tage: 91, verkauft: 0, satz: 9, preis: 4.99 })).toMatchObject({ art: "satz", checkpoint: 90, faellig: false });
    expect(naechsterSchritt({ tage: 91, verkauft: 0, satz: 9, preis: 4.99 }).text).toContain("20 %");
    expect(naechsterSchritt({ tage: 181, verkauft: 0, satz: 20, preis: 4.99 })).toMatchObject({ art: "abverkauf", checkpoint: 180 });
    expect(naechsterSchritt({ tage: 181, verkauft: 0, satz: 20, preis: 3.99 })).toMatchObject({ art: "auslisten", checkpoint: 180 });
  });

  it("90 Tage: auslisten vormerken", () => {
    expect(naechsterSchritt({ tage: 91, verkauft: 0, satz: 9, preis: 5.99 })).toMatchObject({ art: "auslisten", checkpoint: 90 });
  });
  it("Preissenkung auf ,99, nie unter 4,99, null ohne Wirkung", () => {
    expect(preisSenkung(9.99)).toBe(8.99);
    expect(preisSenkung(6.99)).toBe(5.99);
    expect(preisSenkung(5.99)).toBe(4.99);
    expect(preisSenkung(4.99)).toBeNull();
    expect(preisSenkung(null)).toBeNull();
  });
});

describe("Startsatz nach Preis", () => {
  it("ab 30 € 5 %, darunter und ohne Preis 7 %", () => {
    expect(startsatzFuerPreis(6.99)).toBe(7);
    expect(startsatzFuerPreis(29.99)).toBe(7);
    expect(startsatzFuerPreis(30)).toBe(5);
    expect(startsatzFuerPreis(79.99)).toBe(5);
    expect(startsatzFuerPreis(null)).toBe(7);
  });
});
