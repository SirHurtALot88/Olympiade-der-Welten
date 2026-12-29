import { describe, expect, it } from "vitest";
import { vertragswert, type VertragswertSpieler } from "@/lib/contracts/vertragswert";

const spieler: VertragswertSpieler = {
  marktwert: 40,
  marktgehalt: 10,
  leistung: 1,
  bedeutung: 1,
  formkarte: 0,
  geduld: 0.9,
  gewichte: { besser: 0.3, gleich: 0.4, schlechter: 0.3 },
  rate: 0.18,
  risikoScheu: 0,
};

describe("Vertragswert am abloesefreien Vertragsende", () => {
  it("rechnet weniger oder gleich viel, nie mehr", () => {
    for (const jahre of [1, 2, 3, 4, 5]) {
      const plan = Array.from({ length: jahre }, () => 10);
      const alt = vertragswert(spieler, plan).wert;
      const neu = vertragswert({ ...spieler, endeOhneGeld: true }, plan).wert;
      expect(neu).toBeLessThanOrEqual(alt + 1e-9);
    }
  });

  it("volle Laufzeit ohne Rest: kein Erloes mehr, nur der Verkauf vor dem letzten Jahr", () => {
    const plan = Array.from({ length: 5 }, () => 10);
    const alt = vertragswert(spieler, plan);
    const neu = vertragswert({ ...spieler, endeOhneGeld: true }, plan);
    expect(neu.fortsetzung).toBeGreaterThan(0);
    expect(neu.fortsetzung).toBeLessThanOrEqual(alt.fortsetzung + 1e-9);
    const einJahr = vertragswert({ ...spieler, bedeutung: 0, endeOhneGeld: true }, [10]);
    expect(einJahr.fortsetzung).toBeGreaterThanOrEqual(0);
  });
});
