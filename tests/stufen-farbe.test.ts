import { describe, expect, it } from "vitest";

import { sichtbarerWert } from "@/lib/foundation/team-seite-modell";
import { baueStufenSchwellen, ligaPoolsAusSpielern, stufenFarbe, stufenKlasseFuer, stufenSchwellenAusPool } from "@/lib/foundation/stufen-farbe";

const pool = Array.from({ length: 100 }, (_, i) => i); // 0..99 gleichverteilt
const schwellen = baueStufenSchwellen({ ovr: pool });

describe("Stufenfarbe", () => {
  it("Quintile der Liga: 20/40/60/80", () => {
    expect(stufenSchwellenAusPool(pool)).toEqual([20, 40, 60, 80]);
  });

  it("exakter Wert: blau > gruen > gelb > orange > rot", () => {
    const s = schwellen.ovr;
    expect([95, 70, 50, 25, 5].map((w) => stufenFarbe(w, s))).toEqual(["blau", "gruen", "gelb", "orange", "rot"]);
  });

  it("Bereich: massgeblich ist die Untergrenze", () => {
    const s = schwellen.ovr;
    expect(stufenFarbe(sichtbarerWert(95, 0).sortWert, s)).toBe("blau"); // 90-99
    expect(stufenFarbe(sichtbarerWert(75, 0).sortWert, s)).toBe("gruen"); // 70-79
    expect(stufenFarbe(sichtbarerWert(79, 1).sortWert, s)).toBe("gruen"); // 75-79, Untergrenze 75 < 80
    expect(stufenFarbe(sichtbarerWert(25, 0).sortWert, s)).toBe("orange"); // 20-29
    expect(stufenFarbe(sichtbarerWert(5, 0).sortWert, s)).toBe("rot");
  });

  it("Nebel verraet nichts: gleicher sichtbarer Bereich, verschiedener wahrer Wert, gleiche Farbe", () => {
    const s = schwellen.ovr;
    for (const stufe of [0, 1] as const) {
      for (const [a, b] of [[72, 79], [60, 64], [40, 49], [80, 89]] as const) {
        const sa = sichtbarerWert(a, stufe);
        const sb = sichtbarerWert(b, stufe);
        if (sa.text !== sb.text) continue; // nur Paare mit gleichem sichtbaren Bereich
        expect(stufenFarbe(sa.sortWert, s)).toBe(stufenFarbe(sb.sortWert, s));
      }
    }
    // Paar mit gleichem 10er-Bereich, wahrer Wert diesseits und jenseits einer Schwelle (78 vs 71 liegen beide in 70-79)
    expect(sichtbarerWert(71, 0).text).toBe(sichtbarerWert(78, 0).text);
    expect(stufenFarbe(sichtbarerWert(71, 0).sortWert, s)).toBe(stufenFarbe(sichtbarerWert(78, 0).sortWert, s));
    // Eine Schwelle (60) mitten im 5er-Bereich 55-59 / 60-64 trennt sichtbar verschiedene Bereiche, nie denselben
    expect(sichtbarerWert(59, 1).text).not.toBe(sichtbarerWert(60, 1).text);
  });

  it("ohne Wert oder ohne Skala keine Farbe, keine Erfindung", () => {
    expect(stufenFarbe(null, schwellen.ovr)).toBeNull();
    expect(stufenFarbe(50, null)).toBeNull();
    expect(stufenSchwellenAusPool([50, 50, 50, 50, 50, 50])).toBeNull();
    expect(stufenSchwellenAusPool([1, 2])).toBeNull();
    expect(stufenKlasseFuer(50, "gibts-nicht", schwellen)).toBe("");
    expect(stufenKlasseFuer(95, "ovr", schwellen)).toBe("sf-blau");
  });

  it("Pools aus Spielern: je Spalte, gleiche Skala fuer alle", () => {
    const spieler = Array.from({ length: 50 }, (_, i) => ({
      coreStats: { pow: i, spe: 100 - i, men: 50, soc: 50 },
      disciplineRatings: { tdm: i * 2 },
      attributeSheetStats: { power: i },
    }));
    const p = ligaPoolsAusSpielern(spieler as never, ["tdm"], ["power"]);
    expect(p.pow).toHaveLength(50);
    expect(p["d:tdm"]).toHaveLength(50);
    const s = baueStufenSchwellen(p);
    expect(s.men).toBeUndefined(); // keine Spreizung
    expect(stufenFarbe(49, s.pow)).toBe("blau");
    expect(stufenFarbe(49, s["d:tdm"])).toBe("gelb");
  });
});
