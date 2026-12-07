import { describe, expect, it } from "vitest";

import {
  betragAusMarge,
  differenzAusLage,
  podPaarAbstaende,
  TABELLEN_DIFFERENZ_MAX,
  tabellenDifferenzDuell,
  tabellenDifferenzKnoten,
  tabellenDifferenzPod,
  type TabellenDifferenzKnoten,
} from "@/lib/resolve/tabellen-differenz-skala";
import skala from "@/data/generated/tabellen-differenz-skala.json";

/**
 * Tabellen-Differenz (07.12., Chris: „+56 wie bei M-S kann man ja sonst gar nicht ins verhältnis setzen“).
 * Allgemeine Eigenschaften der Abbildung mit kuenstlichen Knoten, unabhaengig von der Messung; die Beispiele aus dem
 * echten Spieltag stehen unten und lesen die committeten Knoten.
 */
const LAGEN = [0.05, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.75, 0.8, 0.9, 0.95, 0.97, 0.99];
const STETIG: TabellenDifferenzKnoten = {
  knoten: [2, 4, 7, 10, 14, 18, 22, 27, 30, 33, 40, 48, 55, 64],
  lagen: LAGEN,
  quelle: "messung",
};
const GANZZAHLIG: TabellenDifferenzKnoten = {
  // Goal-Line-artig: Margen 1..5
  knoten: [1, 1, 1, 1, 2, 2, 3, 3, 3, 4, 4, 5, 5, 5],
  lagen: LAGEN,
  quelle: "messung",
};

describe("Tabellen-Differenz: Kurve", () => {
  it("Stuetzstellen: Median 1,5, p75 2,5, p90 4, p97 6, p99 8", () => {
    expect(differenzAusLage(0)).toBe(0.5);
    expect(differenzAusLage(0.5)).toBeCloseTo(1.5);
    expect(differenzAusLage(0.75)).toBeCloseTo(2.5);
    expect(differenzAusLage(0.9)).toBeCloseTo(4);
    expect(differenzAusLage(0.97)).toBeCloseTo(6);
    expect(differenzAusLage(0.99)).toBeCloseTo(8);
  });

  it("monoton und gedeckelt bei 10", () => {
    let vorher = -Infinity;
    for (let m = 0.5; m <= 200; m += 0.5) {
      const d = betragAusMarge(m, STETIG);
      expect(d).toBeGreaterThanOrEqual(vorher - 1e-9);
      expect(d).toBeLessThanOrEqual(TABELLEN_DIFFERENZ_MAX);
      vorher = d;
    }
    expect(betragAusMarge(1000, STETIG)).toBe(TABELLEN_DIFFERENZ_MAX);
  });

  it("ueber dem obersten Knoten steigt sie weiter (nicht sofort 10)", () => {
    const p99 = betragAusMarge(64, STETIG);
    const etwasMehr = betragAusMarge(68, STETIG);
    expect(p99).toBeCloseTo(8, 1);
    expect(etwasMehr).toBeGreaterThan(p99);
    expect(etwasMehr).toBeLessThan(TABELLEN_DIFFERENZ_MAX);
  });

  it("ganzzahlige Margen: jede Stufe hoeher als die vorige, die hoechste Stufe ist eine Klatsche", () => {
    const werte = [1, 2, 3, 4, 5].map((m) => betragAusMarge(m, GANZZAHLIG));
    for (let i = 1; i < werte.length; i += 1) expect(werte[i]).toBeGreaterThan(werte[i - 1]!);
    expect(werte[0]).toBeLessThan(1.5);
    expect(werte[4]).toBeGreaterThanOrEqual(4.5);
  });
});

describe("Tabellen-Differenz: Duell", () => {
  const duell = (outcome: "win" | "draw" | "loss", marge: number) =>
    tabellenDifferenzDuell({ disciplineId: "basketball", playerCount: 3, variante: "dreier", outcome, marge });

  it("symmetrisch: der Verlierer bekommt dieselbe Zahl mit Minus", () => {
    for (const m of [1, 7, 22, 56, 120]) expect(duell("loss", m)).toBe(-duell("win", m)!);
  });

  it("Remis ist 0, ein Sieg mindestens 0,1, eine Nachkommastelle", () => {
    expect(duell("draw", 0)).toBe(0);
    expect(duell("win", 0)).toBeGreaterThanOrEqual(0.1);
    for (const m of [3, 17, 56]) {
      const d = duell("win", m)!;
      expect(Math.round(d * 10) / 10).toBe(d);
    }
  });
});

describe("Tabellen-Differenz: Vierergruppe (drei virtuelle Duelle)", () => {
  const pod = (luecken: number[]) =>
    tabellenDifferenzPod({ disciplineId: "mini-dm", playerCount: 4, variante: "serie", luecken });

  it("Paar-Abstaende: alle Paare, Summe der Luecken dazwischen", () => {
    expect(podPaarAbstaende([0, 2, 3, 1])).toEqual([2, 5, 6, 3, 4, 1]);
  });

  it("besserer Platz nie kleiner, Summe je Pod etwa 0", () => {
    const w = pod([0, 2, 5, 1]);
    if (w == null) return; // ohne Pod-Messung bleibt E1 (s. Doku)
    for (let i = 1; i < w.length; i += 1) expect(w[i]).toBeLessThanOrEqual(w[i - 1]!);
    expect(Math.abs(w.reduce((a, b) => a + b, 0))).toBeLessThanOrEqual(0.2);
    expect(w[0]).toBeGreaterThan(0);
    expect(w[3]).toBeLessThan(0);
  });

  it("gleiche Leistung (Luecke 0) gibt gleiche Werte", () => {
    const w = pod([0, 0, 4, 0]);
    if (w == null) return;
    expect(w[0]).toBe(w[1]);
    expect(w[2]).toBe(w[3]);
  });
});

/**
 * DIE BEISPIELE VON CHRIS (Spieltag 1 des Live-Spielstands, Basketball Dreier-Shootout k=3, Football Goal-Line k=4).
 * Sie lesen die committeten Knoten; erst nach der Messung aussagekraeftig.
 */
const gemessen = Object.keys((skala as { disziplinen?: Record<string, unknown> }).disziplinen ?? {}).length > 0;
describe.runIf(gemessen)("Tabellen-Differenz: Chris' Beispiele (gemessene Knoten)", () => {
  const dreier = (m: number) => tabellenDifferenzDuell({ disciplineId: "basketball", playerCount: 3, variante: "dreier", outcome: "win", marge: m })!;
  const goal = (m: number) => tabellenDifferenzDuell({ disciplineId: "football", playerCount: 4, variante: "goalline", outcome: "win", marge: m })!;

  it("die Knoten kommen aus der Messung, nicht aus dem E1-Rueckfall", () => {
    expect(tabellenDifferenzKnoten("basketball", "duell", "dreier", 3)?.quelle).toBe("messung");
    expect(tabellenDifferenzKnoten("football", "duell", "goalline", 4)?.quelle).toBe("messung");
  });

  it("152:96 (+56) ist eine sehr hohe Klatsche: +6 bis +8", () => {
    expect(dreier(56)).toBeGreaterThanOrEqual(6);
    expect(dreier(56)).toBeLessThanOrEqual(8);
  });

  it("125:103 (+22) ist ein relativ eindeutiges Ergebnis: +2,5 bis +3,5", () => {
    expect(dreier(22)).toBeGreaterThanOrEqual(2.5);
    expect(dreier(22)).toBeLessThanOrEqual(3.5);
  });

  it("92:85 (+7) ist knapp: unter +1,5", () => {
    expect(dreier(7)).toBeLessThan(1.5);
  });

  it("Reihenfolge der Dreier-Sieger wie die rohe Differenz", () => {
    const roh = [56, 49, 39, 33, 22, 16, 15, 7];
    const td = roh.map(dreier);
    for (let i = 1; i < td.length; i += 1) expect(td[i]).toBeLessThanOrEqual(td[i - 1]!);
  });

  it("Goal-Line: 4:3 knapp (um +1), 5:1 klar bis deutlich, nie eine Klatsche wie +56 im Dreier", () => {
    expect(goal(1)).toBeLessThanOrEqual(1.5);
    expect(goal(4)).toBeGreaterThan(goal(3));
    expect(goal(4)).toBeGreaterThanOrEqual(2);
    expect(goal(4)).toBeLessThan(dreier(56));
  });
});

describe("ergebnisMitTabellenDifferenz: Rohergebnis in der Einheit des Modus plus Tabellen-Differenz (eine Funktion)", () => {
  it("Fechten Team-Score: 85 : 57 Treffer, daneben die gebuchte Tabellen-Differenz", async () => {
    const { ergebnisMitTabellenDifferenz } = await import("@/lib/foundation/tabellen-differenz-anzeige");
    const e = ergebnisMitTabellenDifferenz({ disciplineId: "fechten", seiten: [85, 57], verhaeltnis: 4.04, wertungsModus: "team" });
    expect(e.roh.nativ).toBe("85 : 57");
    expect(e.roh.diff).toBe("+28");
    expect(e.roh.wertungsModus).toBe("team");
    expect(e.tabellenDifferenz).toBe(4);
    expect(e.text).toBe("+4,0");
    expect(e.titel).toContain("+28");
  });

  it("Fechten Solo: 5 : 0 Duelle, Verlierer mit Minus", async () => {
    const { ergebnisMitTabellenDifferenz } = await import("@/lib/foundation/tabellen-differenz-anzeige");
    const e = ergebnisMitTabellenDifferenz({ disciplineId: "fechten", seiten: [0, 5], verhaeltnis: -6.3, wertungsModus: "solo" });
    expect(e.roh.nativ).toBe("0 : 5");
    expect(e.roh.wertungsModus).toBe("solo");
    expect(e.text).toBe("−6,3");
  });

  it("ohne gebuchten Wert keine erfundene Zahl", async () => {
    const { ergebnisMitTabellenDifferenz } = await import("@/lib/foundation/tabellen-differenz-anzeige");
    const e = ergebnisMitTabellenDifferenz({ disciplineId: "basketball", seiten: [152, 96], verhaeltnis: null });
    expect(e.tabellenDifferenz).toBeNull();
    expect(e.text).toBeNull();
  });
});
