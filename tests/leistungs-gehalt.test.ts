import { pronomen } from "@/lib/text/pronomen";
import { describe, expect, it } from "vitest";

import { lageAus, lageSatz, leistungsGehaltFaktorFuer, type LeistungsGehaltBuch } from "@/lib/contracts/leistungs-gehalt";
import { leistungsGehaltAktivFuer, stempleLeistungsGehalt, stempleLeistungsGehaltNeuesSpiel } from "@/lib/resolve/leistungs-gehalt";
import { vertragsCharakterText, vertragsCharakterVon } from "@/lib/persoenlichkeit/vertrags-charakter";

const stand = (extra: Record<string, unknown> = {}) => ({ season: { id: "season-2" }, seasonState: { seasonId: "season-2", ...extra }, rosters: [{ playerId: "a", teamId: "A", contractLength: 3 }] }) as never;
const buch: LeistungsGehaltBuch = { saison: "season-1", ausgleich: 1, je: { a: ["A", 10, 10, 4, 0, 0] } };

describe("Persoenliche Forderung", () => {
  it("zaehlt Leistung, Bedeutung und Alternativen und nennt die Gruende", () => {
    const lage = lageAus(["A", 10, 10, 4, 0, 0], 1, "A", 3);
    expect(lage.faktor).toBeCloseTo(1.24);
    expect(lageSatz(lage, pronomen("m"))).toBe("Er verlangt mehr, weil er besser gespielt hat als erwartet, er hier schwer zu ersetzen ist und mehrere Klubs Interesse haben.");
    expect(lageSatz(lageAus(["A", -5, -5, 0, 0, 0], 1, "A", 1), pronomen("f"))).toBe("Sie verlangt mehr, weil ihr Vertrag ausläuft. Allerdings gibt sie auch nach, weil sie weniger gezeigt hat als erwartet und hier gleichwertiger Ersatz bereitsteht.");
  });

  it("sagt nicht „verlangt mehr“, wenn sich der angezeigte Betrag nicht aendert", () => {
    const klein = lageAus(["A", 2, 0, 0, 0, 0], 0.99, "A", 3);
    expect(klein.faktor).toBeCloseTo(1.01);
    expect(lageSatz(klein, pronomen("m"), 3.0)).toBeNull();
    expect(lageSatz(lageAus(["A", 10, 10, 4, 0, 0], 1, "A", 3), pronomen("m"), 3.0)).toContain("verlangt mehr");
    expect(lageSatz(lageAus(["A", -5, -8, 0, -5, 1], 0.98, "A", 3), pronomen("m"), 3.0)).toBe("Als junges Talent geht er nicht unter den Marktpreis.");
  });

  it("bleibt bei hoechstens 30 % und vergisst Bedeutung und Einsaetze beim Klubwechsel", () => {
    expect(lageAus(["A", 12, 12, 8, 0, 0], 1, "A", 1).faktor).toBeCloseTo(1.3);
    expect(lageAus(["A", 0, 10, 0, -5, 0], 1, "B", 3).faktor).toBe(1);
  });

  it("ein aufstrebendes Talent bekommt nie weniger als den Marktpreis, ein fertiger Ersatzmann schon", () => {
    expect(lageAus(["A", -5, -8, 0, -5, 1], 0.98, "A", 3).faktor).toBe(1);
    expect(lageAus(["A", -5, -8, 0, -5, 0], 1, "A", 3).faktor).toBeCloseTo(0.82);
  });

  it("gilt nur in neu angelegten Spielen", () => {
    const neu = stempleLeistungsGehaltNeuesSpiel(stand({ leistungsGehalt: buch }));
    expect(leistungsGehaltAktivFuer(neu)).toBe(true);
    expect(leistungsGehaltFaktorFuer(neu, "a")).toBeCloseTo(1.24);
    expect(leistungsGehaltFaktorFuer(stempleLeistungsGehalt(stand({ leistungsGehalt: buch })), "a")).toBe(1);
  });
});

describe("Vertrags-Charakter", () => {
  it("gibt dem Profi kein Etikett", () => {
    expect(vertragsCharakterText("profi")).toBeNull();
    expect(vertragsCharakterText("soeldner", true)?.wort).toBe("Söldnerin");
  });

  it("errechnet sich nur aus den vorhandenen Werten", () => {
    expect(["treu", "soeldner", "titeljaeger", "weltenbummler", "profi"]).toContain(vertragsCharakterVon({ traitsPositive: ["Loyal"], traitsNegative: [] } as never));
  });
});

