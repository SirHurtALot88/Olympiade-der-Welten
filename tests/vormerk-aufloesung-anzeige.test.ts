import { describe, expect, it } from "vitest";

import { kaderWarnung, vormerkSatz } from "@/lib/market/vormerk-regel";

describe("Vormerken außerhalb des Fensters: gezeigt ist gebucht", () => {
  it("verspricht bei einer Abgabe ohne Käufer keinen Verkaufswert", () => {
    const satz = vormerkSatz({ vorgemerkt: true, fenster: "zur Saisonmitte", aufloesung: true });
    expect(satz).toContain("aufgelöst");
    expect(satz).toContain("Kein Erlös");
    expect(satz).not.toContain("gültigen Wert");
  });

  it("bleibt beim Verkauf mit Käufer wie bisher", () => {
    expect(vormerkSatz({ vorgemerkt: false, fenster: "zum Saisonwechsel", aufloesung: false })).toBe("Kein Fenster offen: Verkauf zum Saisonwechsel zum dann gültigen Wert.");
  });
});

describe("Warnung, wenn ein Abgang den Kader unter das Minimum drückt", () => {
  it("warnt ab einem Spieler unter dem Minimum und schweigt darüber", () => {
    expect(kaderWarnung(11, 11)).toContain("nur noch 10 Spieler");
    expect(kaderWarnung(12, 11)).toBeNull();
  });
});
