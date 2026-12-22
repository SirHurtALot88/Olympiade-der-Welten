import { describe, expect, it } from "vitest";

import { SPONSOR_OHNE_RANG, SPONSOR_STERNE, STERNE_LISTE, artenFuer, sterneProfil, zielMaxFuer } from "@/lib/sponsors/sponsor-sterne-modell";
import { SPONSOR_MARKEN_STERNE } from "@/lib/sponsors/sponsor-marken-sterne";
import { sponsorOhneRangGilt } from "@/lib/sponsors/sponsor-ohne-rang";

describe("Sponsor ohne Rang-Praemien: Modell", () => {
  it("jede Marke bietet nur den Sockel-Vertrag (fest), egal wie viele Sterne und welcher Blick", () => {
    for (const st of STERNE_LISTE) {
      for (const blick of ["erfolg", "werbewert", "entwicklung", "soliditaet", "treue"] as const) {
        expect(artenFuer(st, blick, true)).toEqual(["fest"]);
      }
    }
    // alte Regel unveraendert
    expect(artenFuer(2, "treue")).toEqual(["fest", "leistung"]);
    expect(artenFuer(5, "erfolg")).toEqual(["leistung", "praemie"]);
  });

  it("Sonderziel-Hoechstbetrag wird hoeher (Haelfte des Rang-Geldes), 1 Stern bleibt ohne Ziel", () => {
    expect(zielMaxFuer(1, true)).toBe(0);
    for (const st of STERNE_LISTE.filter((x) => x > 1)) {
      expect(zielMaxFuer(st, true)).toBeGreaterThan(zielMaxFuer(st, false));
      expect(zielMaxFuer(st, true)).toBe(SPONSOR_OHNE_RANG.zielMax[st]);
      expect(zielMaxFuer(st, false)).toBe(SPONSOR_STERNE.stufen[st].zielMax);
    }
    // je mehr Sterne, desto mehr Ziel
    const reihe = STERNE_LISTE.map((st) => zielMaxFuer(st, true));
    expect([...reihe].sort((a, b) => a - b)).toEqual(reihe);
  });

  it("Erwartungswert bleibt gleich: Ziel-Zuschlag x Plan 50 % = Haelfte des Rang-Geldes (je Stern 6 / 9 / 12 / 14 % von G bei G um 44 C), Toleranz 25 %", () => {
    const g = 44;
    const anteilAnG: Record<number, number> = { 2: 0.06, 3: 0.09, 4: 0.12, 5: 0.14 };
    for (const st of STERNE_LISTE.filter((x) => x > 1)) {
      const rangGeld = anteilAnG[st]! * g;
      const zuschlag = SPONSOR_OHNE_RANG.zielMax[st] - SPONSOR_STERNE.stufen[st].zielMax;
      const inZiele = SPONSOR_STERNE.zielPlan * zuschlag;
      expect(inZiele / (rangGeld / 2)).toBeGreaterThan(0.75);
      expect(inZiele / (rangGeld / 2)).toBeLessThan(1.25);
    }
  });

  it("das Profil eines Angebots traegt Art und Ziel-Hoechstbetrag der Regel", () => {
    const id = Object.keys(SPONSOR_MARKEN_STERNE)[0]!;
    const alt = sterneProfil(id, "eigen", "");
    const neu = sterneProfil(id, "eigen", "", true);
    expect(neu.arten).toEqual(["fest"]);
    expect(neu.zielMax).toBe(zielMaxFuer(neu.sterne, true));
    expect(alt.zielMax).toBe(zielMaxFuer(alt.sterne, false));
    expect(neu.sterne).toBe(alt.sterne);
    expect(neu.termine).toBe(alt.termine);
  });

  it("ohne Spielstand oder ohne Stempel gilt die Regel nicht", () => {
    expect(sponsorOhneRangGilt(null)).toBe(false);
    expect(sponsorOhneRangGilt({ seasonState: {}, season: { id: "season-1" } } as never)).toBe(false);
  });
});
