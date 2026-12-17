import { describe, expect, it } from "vitest";

import { LIGA_FARB_GRENZEN, sichtbarerWert } from "@/lib/foundation/team-seite-modell";
import { getPoolHeatClass } from "@/lib/foundation/player-league-heat";
import { STUFEN_ANTEILE, STUFEN_QUANTILE, stufeAusAnteil, baueStufenSchwellen, ligaPoolsAusSpielern, stufenFarbe, stufenKlasseFuer, stufenSchwellenAusPool } from "@/lib/foundation/stufen-farbe";

const pool = Array.from({ length: 100 }, (_, i) => i); // 0..99 gleichverteilt
const schwellen = baueStufenSchwellen({ ovr: pool });

describe("Stufenfarbe", () => {
  it("Schwellen 10/30/70/90 % der Liga", () => {
    expect(stufenSchwellenAusPool(pool)).toEqual([10, 30, 70, 90]);
  });

  it("Anteile 10/20/40/20/10 (Chris, 16.12.): auf einem gleichverteilten Pool exakt", () => {
    const s = schwellen.ovr;
    const zaehl: Record<string, number> = {};
    for (const w of pool) {
      const f = stufenFarbe(w, s)!;
      zaehl[f] = (zaehl[f] ?? 0) + 1;
    }
    expect(zaehl).toEqual({ rot: 10, orange: 20, gelb: 40, gruen: 20, blau: 10 });
    expect(STUFEN_ANTEILE).toEqual({ blau: 0.1, gruen: 0.2, gelb: 0.4, orange: 0.2, rot: 0.1 });
  });

  it("blau braucht keine 90: bei niedriger Liga reicht der Rang", () => {
    const niedrig = Array.from({ length: 100 }, (_, i) => Math.round(20 + i * 0.3)); // 20..50
    const s = stufenSchwellenAusPool(niedrig)!;
    expect(stufenFarbe(48, s)).toBe("blau");
    expect(stufenFarbe(21, s)).toBe("rot");
  });

  it("die Team-Seite nutzt dieselben Grenzen (eine Regel)", () => {
    expect(STUFEN_QUANTILE).toEqual([LIGA_FARB_GRENZEN.elite, LIGA_FARB_GRENZEN.gut, LIGA_FARB_GRENZEN.mittel, LIGA_FARB_GRENZEN.schwach]);
  });

  it("exakter Wert: blau > gruen > gelb > orange > rot", () => {
    const s = schwellen.ovr;
    expect([95, 75, 50, 20, 5].map((w) => stufenFarbe(w, s))).toEqual(["blau", "gruen", "gelb", "orange", "rot"]);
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

describe("eine Regel auch für Ränge und Heat-Bänder", () => {
  it("stufeAusAnteil folgt den Grenzen 10/30/70/90 %", () => {
    expect([0, 0.09, 0.1, 0.29, 0.3, 0.69, 0.7, 0.89, 0.9, 0.99].map(stufeAusAnteil)).toEqual(["blau", "blau", "gruen", "gruen", "gelb", "gelb", "orange", "orange", "rot", "rot"]);
  });

  it("getPoolHeatClass nutzt dieselben Anteile (Bänder 8/6/4/3/1)", () => {
    const p = Array.from({ length: 100 }, (_, i) => i + 1);
    const klassen = p.map((w) => getPoolHeatClass(w, p));
    const zaehl = (k: string) => klassen.filter((x) => x === k).length;
    expect([zaehl("heat-band-8"), zaehl("heat-band-6"), zaehl("heat-band-4"), zaehl("heat-band-3"), zaehl("heat-band-1")]).toEqual([10, 20, 40, 20, 10]);
  });
});
