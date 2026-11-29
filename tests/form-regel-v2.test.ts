/**
 * FORM-REGEL v2 (28.11., lib/resolve/form-regel.ts, docs/design/form-last-kadergroesse-28-11.md Teil A).
 *
 *   1. Stempel: neue Saison v2, Rueckweg v1, Lade-Migration v1, Notbremse.
 *   2. Regression zur Mitte: bei Leistung, die der Eignung nur teilweise folgt, liegt das v1-Residuum der Starken im Mittel unter 0,
 *      das v2-Residuum nicht.
 *   3. Verletzung: v1 zieht an jedem nicht gesunden Spieltag 10 ab (auch "recovering"), v2 nur am ersten gesperrten.
 *   4. Ohne Stempel rechnet die Fortschreibung Zeichen fuer Zeichen wie vorher (v1).
 */
import { afterEach, describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import {
  FORM_RESIDUUM_SAETTIGUNG,
  FORM_VERLETZUNG_ABZUG,
  advancePlayerFormState,
  buildMatchdayLeistungDetails,
  korrigierteAbstaende,
} from "@/lib/morale/form-moral-modifikator";
import { formBegruendung } from "@/lib/lineups/form-moral-anzeige";
import { zerlegeFormAenderung } from "@/lib/lineups/nach-dem-spieltag";
import { formRegelFuer, formRegelFuerNeueSaison, stempleFormRegelBeimAnlegen, stempleFormRegelNachLaden } from "@/lib/resolve/form-regel";

const ALT = process.env.OLY_FORM_REGEL;
afterEach(() => {
  if (ALT === undefined) delete process.env.OLY_FORM_REGEL;
  else process.env.OLY_FORM_REGEL = ALT;
});

/** Reproduzierbares Rauschen (LCG, obere Bits). */
function rauschen(saat: number) {
  let z = saat >>> 0;
  return () => {
    z = (Math.imul(z, 1664525) + 1013904223) >>> 0;
    return (z >>> 8) / 16777216 - 0.5;
  };
}

/** 60 Teilnehmer einer Disziplin: Leistung = Eignung + kraeftiges Rauschen (Rangtreue deutlich unter 1). */
function disziplinTag(saat: number) {
  const r = rauschen(saat);
  return Array.from({ length: 60 }, (_, i) => {
    const eignung = 30 + i;
    return { playerId: `p${i}`, disciplineId: "tennis", baseValue: eignung, finalPlayerScore: eignung + 70 * r() };
  });
}

describe("Form-Regel: Stempel", () => {
  it("neue Saison bekommt v2, Rueckweg v1, Notbremse schaltet gestempelte v2 ab", () => {
    delete process.env.OLY_FORM_REGEL;
    expect(formRegelFuerNeueSaison("s2")).toEqual({ seasonId: "s2", regel: "v2" });
    process.env.OLY_FORM_REGEL = "aus";
    expect(formRegelFuerNeueSaison("s2").regel).toBe("v1");
    const gs = { season: { id: "s2" }, seasonState: { seasonId: "s2", formRegel: { seasonId: "s2", regel: "v2" as const } } };
    expect(formRegelFuer(gs)).toBe("v2");
    process.env.OLY_FORM_REGEL = "aus-sofort";
    expect(formRegelFuer(gs)).toBe("v1");
  });

  it("Lade-Migration: laufende Saison ohne Stempel rechnet v1 zu Ende; fremder Stempel zaehlt nicht", () => {
    delete process.env.OLY_FORM_REGEL;
    const ohne = { season: { id: "s1" }, seasonState: { seasonId: "s1" } } as unknown as GameState;
    const geladen = stempleFormRegelNachLaden(ohne);
    expect(geladen.seasonState.formRegel).toEqual({ seasonId: "s1", regel: "v1" });
    expect(stempleFormRegelNachLaden(geladen)).toBe(geladen);
    expect(formRegelFuer({ season: { id: "s2" }, seasonState: { seasonId: "s2", formRegel: { seasonId: "s1", regel: "v2" } } })).toBe("v1");
    const neu = stempleFormRegelBeimAnlegen(ohne);
    expect(neu.seasonState.formRegel).toEqual({ seasonId: "s1", regel: "v2" });
  });
});

describe("Form-Regel v2: keine Regression zur Mitte", () => {
  it("Starke liegen unter v1 systematisch unter ihrer Erwartung, unter v2 nicht", () => {
    const mittel = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
    const oben: { v1: number[]; v2: number[] } = { v1: [], v2: [] };
    const unten: { v1: number[]; v2: number[] } = { v1: [], v2: [] };
    for (let saat = 1; saat <= 40; saat++) {
      const zeilen = disziplinTag(saat);
      const v1 = buildMatchdayLeistungDetails(zeilen);
      const v2 = buildMatchdayLeistungDetails(zeilen, { regressionsKorrektur: true });
      for (let i = 0; i < 60; i++) {
        const ziel = i >= 48 ? oben : i < 12 ? unten : null;
        if (!ziel) continue;
        ziel.v1.push(v1.get(`p${i}`)!.residuum);
        ziel.v2.push(v2.get(`p${i}`)!.residuum);
      }
    }
    expect(mittel(oben.v1)).toBeLessThan(-0.05);
    expect(mittel(unten.v1)).toBeGreaterThan(0.05);
    expect(Math.abs(mittel(oben.v2))).toBeLessThan(0.02);
    expect(Math.abs(mittel(unten.v2))).toBeLessThan(0.02);
  });

  it("Abstaende bleiben in den Grenzen der Saettigung; Anzeige = Leistung minus Abstand", () => {
    const zeilen = disziplinTag(7);
    const abst = korrigierteAbstaende(
      zeilen.map((_, i) => i / 59),
      zeilen.map((_, i) => ((i * 37) % 60) / 59),
    );
    for (const a of abst) expect(Math.abs(a)).toBeLessThanOrEqual(FORM_RESIDUUM_SAETTIGUNG + 1e-9);
    const d = buildMatchdayLeistungDetails(zeilen, { regressionsKorrektur: true }).get("p30")!;
    expect(Math.abs(d.leistungPerz - d.erwartungPerz - Math.round(d.residuum * 100))).toBeLessThanOrEqual(1);
  });
});

function verletzungsStand(regel: "v1" | "v2" | null, status: "injured" | "recovering"): GameState {
  return {
    season: { id: "s1" },
    players: [{ id: "a", name: "A", fatigue: 0 }],
    rosters: [{ id: "r-a", playerId: "a", teamId: "t1" }],
    seasonState: {
      seasonId: "s1",
      ...(regel ? { formRegel: { seasonId: "s1", regel } } : {}),
      matchdayResults: [],
      playerDisciplinePerformances: [],
      playerAvailabilityState: [{ playerId: "a", teamId: "t1", fatigue: 0, injuryStatus: status }],
    },
  } as unknown as GameState;
}

describe("Form-Regel v2: Verletzung kostet einmal", () => {
  it("v1: Abzug an jedem nicht gesunden Spieltag, v2: nur am ersten gesperrten, recovering zaehlt nicht", () => {
    const lauf = (regel: "v1" | "v2" | null) => {
      let gs = verletzungsStand(regel, "injured");
      gs = { ...gs, playerFormState: advancePlayerFormState(gs, "md1") };
      gs = { ...gs, playerFormState: advancePlayerFormState(gs, "md2") };
      const rec = verletzungsStand(regel, "recovering");
      gs = { ...gs, seasonState: { ...gs.seasonState, playerAvailabilityState: rec.seasonState.playerAvailabilityState }, playerFormState: advancePlayerFormState({ ...gs, seasonState: { ...gs.seasonState, playerAvailabilityState: rec.seasonState.playerAvailabilityState } }, "md3") };
      return gs.playerFormState![0];
    };
    const v1 = lauf("v1");
    const ohne = lauf(null);
    const v2 = lauf("v2");
    // v1: drei Abzuege (50 -> 40 -> 41,5-10 -> ...), ohne Stempel identisch zu v1
    expect(ohne).toEqual(v1);
    expect(v1.verlauf!.filter((e) => e.b?.a === "v")).toHaveLength(3);
    // v2: ein Abzug am ersten Tag, Tag 2 gesperrt (Marke w), Tag 3 "recovering" ohne Marke
    expect(v2.verlauf!.filter((e) => e.b?.a === "v")).toHaveLength(1);
    expect(v2.verlauf!.map((e) => e.w ?? 0)).toEqual([1, 1, 0]);
    expect(v2.verlauf![0].f).toBe(50 - FORM_VERLETZUNG_ABZUG);
    expect(v2.form).toBeGreaterThan(v1.form + 15);
  });
});

describe("Form-Erklaerung: Trainings-Ueberlastung bekommt einen eigenen Anteil", () => {
  it("die Ueberlastung steht als „Training zu hart“ in der Zerlegung und im Satz, nicht in der Leistung", () => {
    const anteile = zerlegeFormAenderung({ vorher: 50, nachher: 47, eingesetzt: false, bremse: null, ueberlastung: 3 });
    expect(anteile).toEqual([{ id: "training", label: "Training zu hart", wert: -3 }]);
    const satz = formBegruendung({ seasonId: "s1", matchdayId: "md1", form: 47, vorher: 50, eingesetzt: false, ueberlastung: 3 });
    expect(satz).toContain("Zu hartes Training");
    expect(formBegruendung({ seasonId: "s1", matchdayId: "md2", form: 50, vorher: 50, eingesetzt: false, gesperrt: true })).toContain("gesperrt");
  });
});
