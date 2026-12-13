import { describe, expect, it } from "vitest";

import { dauerAnkerVariante, dauerWertFaktor, dauerWertFaktorFuer, tdmAnkerRespawn, tdmSerieFuer } from "@/lib/resolve/dauer-nach-kadergroesse";
import { berechneDuellErgebnisE1, ergebnisSkalaAnker } from "@/lib/resolve/ergebnis-skala";

/**
 * TDM-FORMAT RESPAWN (P7, 13.12.): PP-Quantil-Abbildung (`faktoren["tdm-respawn"]`) und E1-Anker (`duellRespawn`) haengen am Stempel `tdmFormat`,
 * nicht an der Dauer-Regel (die Serie gibt es im Respawn-Format nicht). Gemessen mit scripts/werte-tdm-respawn-anker.ts.
 */
function save(format: "alt" | "neu", dauer: "alt" | "neu" | "neu2" = "neu2", kampf: "alt" | "neu" = "neu") {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1" },
    seasonState: {
      seasonId: "season-1",
      matchdayResults: [],
      dauerRegel: { seasonId: "season-1", regel: dauer },
      kampfRegel: { seasonId: "season-1", regel: kampf },
      tdmFormat: { seasonId: "season-1", wechsel: [{ ab: null, format }] },
    },
  } as never;
}

describe("TDM Respawn: Anker folgen dem Format-Stempel", () => {
  it("Respawn: eigener Faktor je k (Marge 1), nie die Serie-Anker; Serie und Einzelgefecht unveraendert", () => {
    for (const dauer of ["alt", "neu", "neu2"] as const) {
      const gs = save("neu", dauer);
      expect(tdmAnkerRespawn(gs, "tdm", "matchday-1")).toBe("respawn");
      expect(tdmSerieFuer(gs, "tdm", "matchday-1")).toBe("respawn");
      expect(dauerAnkerVariante(gs, "tdm", "matchday-1")).toBeUndefined();
      for (const k of [2, 3, 4, 5, 6]) {
        const f = dauerWertFaktorFuer(gs, "tdm", k, "matchday-1");
        expect(f).not.toBeNull();
        expect(f!.marge).toBe(1);
        expect(f!.qAlt).toEqual(dauerWertFaktor("tdm-respawn", k)!.qAlt);
        expect(f!.qNeu).toEqual(dauerWertFaktor("tdm-respawn", k)!.qNeu);
      }
    }
    const serie = save("alt", "neu2");
    expect(tdmAnkerRespawn(serie, "tdm", "matchday-1")).toBeUndefined();
    expect(dauerAnkerVariante(serie, "tdm", "matchday-1")).toBe("serie");
    expect(tdmSerieFuer(serie, "tdm", "matchday-1")).toBe(true);
    // alte Kampf-Regel: das Respawn-Gefecht braucht Orte, der Motor rechnet "serie"
    expect(tdmAnkerRespawn(save("neu", "neu2", "alt"), "tdm", "matchday-1")).toBeUndefined();
    // andere Disziplinen unberuehrt
    expect(tdmAnkerRespawn(save("neu"), "hockey", "matchday-1")).toBeUndefined();
  });

  it("die Quantil-Abbildung ist je k vorhanden und monoton (qAlt und qNeu steigen)", () => {
    for (const k of [2, 3, 4, 5, 6]) {
      const f = dauerWertFaktor("tdm-respawn", k)!;
      expect(f.qAlt).toHaveLength(10);
      expect(f.qNeu).toHaveLength(10);
      for (let i = 1; i < 10; i += 1) {
        expect(f.qAlt![i]!).toBeGreaterThanOrEqual(f.qAlt![i - 1]!);
        expect(f.qNeu![i]!).toBeGreaterThanOrEqual(f.qNeu![i - 1]!);
      }
    }
  });

  it("E1-Anker duellRespawn: Margen in Ausschaltungen, waechst mit k, eigener Satz neben Serie und Einzelgefecht", () => {
    const r = ergebnisSkalaAnker("tdm", "duell", 6, "respawn");
    const serie = ergebnisSkalaAnker("tdm", "duell", 6, "serie");
    const einzel = ergebnisSkalaAnker("tdm", "duell", 6, "standard");
    expect(r).not.toBeNull();
    expect(r!.margeQuelle).toBe("marge");
    expect(r!.knoten).not.toEqual(serie!.knoten);
    expect(r!.knoten).not.toEqual(einzel!.knoten);
    const median = (k: number) => ergebnisSkalaAnker("tdm", "duell", k, "respawn")!.knoten[6]!;
    for (const k of [3, 4, 5, 6]) expect(median(k)).toBeGreaterThan(median(k - 1));
  });

  it("E1 des Respawn-Spiels: groessere Marge gibt nie ein kleineres Ergebnis, ein Ausschaltungs-Abstand von 1 ist knapp", () => {
    const e1 = (marge: number) =>
      berechneDuellErgebnisE1({ disciplineId: "tdm", playerCount: 6, outcome: "win", marge, seiten: [marge + 20, 20], leistungEigen: 1.5, leistungGegner: 1.5, variante: "respawn" });
    let vor = -1;
    for (const m of [1, 3, 7, 13, 22, 35, 58, 90]) {
      const d = e1(m).verhaeltnis;
      expect(d).toBeGreaterThanOrEqual(vor);
      vor = d;
    }
    expect(e1(1).verhaeltnis).toBeLessThanOrEqual(1);
    expect(e1(90).verhaeltnis).toBeGreaterThanOrEqual(8);
  });
});
