import { describe, expect, it } from "vitest";

import { buildGeldflussModell, geldflussSchritt } from "@/lib/finance/geldfluss-modell";

const posten = (key: string, amount: number, counted = true) => ({ key, label: key, amount, counted, note: null });
const modell = (guvPosten: ReturnType<typeof posten>[], kasse = 55.3, prognoseEnde = 43.7) =>
  ({ finanzen: { guvPosten } as never, kasse, prognoseEnde, saisonendeGebucht: false }) as Parameters<typeof buildGeldflussModell>[0];

describe("Geldfluss-Modell (nur Anzeige)", () => {
  it("trennt Einnahmen und Ausgaben, sortiert nach Größe und rechnet die Lücke", () => {
    const g = buildGeldflussModell(modell([posten("tickets", 9.6), posten("sponsor", 46.7), posten("gehaelter", -73.7), posten("gebaeude_unterhalt", -0.6)]))!;
    expect(g.einnahmen.map((p) => p.key)).toEqual(["sponsor", "tickets"]);
    expect(g.ausgaben.map((p) => p.key)).toEqual(["gehaelter", "gebaeude_unterhalt"]);
    expect(g.summeEin).toBe(56.3);
    expect(g.summeAus).toBe(74.3);
    expect(g.luecke).toBe(18);
  });

  it("zählt nur gezählte Posten (Abgrenzungen wie Transfers stehen nicht in der Grafik)", () => {
    const g = buildGeldflussModell(modell([posten("sponsor", 10), posten("transfers", -50, false), posten("gehaelter", -4)]))!;
    expect(g.summeAus).toBe(4);
    expect(g.luecke).toBe(-6);
  });

  it("gibt ohne Posten nichts zurück", () => {
    expect(buildGeldflussModell(modell([]))).toBeNull();
    expect(buildGeldflussModell({ finanzen: null, kasse: 1, prognoseEnde: 1, saisonendeGebucht: false })).toBeNull();
  });

  it("legt einen gemeinsamen Maßstab fest, der alle Balken und die Kasse umfasst", () => {
    const g = buildGeldflussModell(modell([posten("sponsor", 46.7), posten("gehaelter", -73.7)], 55.3, 43.7))!;
    expect(g.achseMax).toBeGreaterThanOrEqual(Math.max(g.summeEin, g.summeAus, g.kasseHeute, g.kasseEnde));
    expect(g.achseMax % g.schritt).toBeCloseTo(0, 6);
    expect(geldflussSchritt(80)).toBe(20);
    expect(geldflussSchritt(8)).toBe(2);
  });
});
