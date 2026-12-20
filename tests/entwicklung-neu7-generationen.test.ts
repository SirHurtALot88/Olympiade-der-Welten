import { afterEach, describe, expect, it } from "vitest";

import {
  ENTWICKLUNGS_REGEL_VORGABE,
  entwicklungAlterNeu6Fuer,
  entwicklungAlterStufeFuer,
  entwicklungKorridorNeu4Fuer,
  entwicklungMinusBremseNeu5Fuer,
  entwicklungNeuFuer,
  entwicklungVerteilungFuer,
  entwicklungsRegelSchalter,
  stempleEntwicklungsRegelNachLaden,
} from "@/lib/resolve/entwicklung-regel";
import {
  ALTERS_FENSTER,
  DECKEL_NACH_ALTER,
  ENTFALTUNG_K,
  ENTFALTUNG_RATE,
  ENTFALTUNG_RATE_NEU7,
  NETTO_JE_GESAMTWERT,
  entfaltungSaisonNetto,
  potenzialFaktor,
} from "@/lib/training/entwicklung-alter";
import { ENTWICKLUNGS_PARAMETER_NEU6, ENTWICKLUNGS_PARAMETER_NEU7, entwicklungsParameterFuer } from "@/lib/training/entwicklung-neu";

afterEach(() => {
  delete process.env.OLY_ENTWICKLUNG;
});

const stand = (regel: "neu5" | "neu6" | "neu7") =>
  ({
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-3", matchdayIds: ["m1", "m2"], totalMatchdays: 20 },
    seasonState: { seasonId: "season-3", entwicklungsRegel: { seasonId: "season-3", regel } },
  }) as never;

describe("Entwicklung neu7 (Generationen): Stempel und Rueckweg", () => {
  it("neu7 ist die Vorgabe; neu6 und neu5 sind Rueckwege, 'an' bedeutet neu7", () => {
    delete process.env.OLY_ENTWICKLUNG;
    expect(ENTWICKLUNGS_REGEL_VORGABE).toBe("neu7");
    expect(entwicklungsRegelSchalter()).toBe("neu7");
    for (const [wert, erwartet] of [["neu7", "neu7"], ["an", "neu7"], ["neu6", "neu6"], ["neu5", "neu5"], ["alt", "alt"]] as const) {
      process.env.OLY_ENTWICKLUNG = wert;
      expect(entwicklungsRegelSchalter()).toBe(erwartet);
    }
  });

  it("neu7 ist eine Alters-Saison mit Verteilung, Korridor und Minus-Bremse; die Stufe ist abfragbar", () => {
    const s = stand("neu7");
    expect(entwicklungNeuFuer(s) && entwicklungVerteilungFuer(s) && entwicklungKorridorNeu4Fuer(s) && entwicklungMinusBremseNeu5Fuer(s) && entwicklungAlterNeu6Fuer(s)).toBe(true);
    expect(entwicklungAlterStufeFuer(s)).toBe("neu7");
    expect(entwicklungAlterStufeFuer(stand("neu6"))).toBe("neu6");
    expect(entwicklungAlterStufeFuer(stand("neu5"))).toBeNull();
  });

  it("eine laufende neu6-Saison wird nie auf neu7 umgestempelt (gilt ab dem naechsten Saisonwechsel)", () => {
    const laufend = {
      scenarioMeta: { gameMode: "battle" },
      season: { id: "season-1", matchdayIds: ["md-1", "md-2"] },
      seasonState: { seasonId: "season-1", entwicklungsRegel: { seasonId: "season-1", regel: "neu6" } },
      matchdayState: { matchdayId: "md-1", status: "planning", resolvedFixtureIds: [] },
      players: [],
      playerProgressionEvents: [],
    } as never;
    expect(stempleEntwicklungsRegelNachLaden(laufend, "neu7")).toBe(laufend);
  });

  it("der Ligafaktor darf bei neu7 bis 2,0, bei neu6 und davor bis 1,6", () => {
    expect(ENTWICKLUNGS_PARAMETER_NEU6.ligaFaktorMax).toBe(1.6);
    expect(ENTWICKLUNGS_PARAMETER_NEU7.ligaFaktorMax).toBe(2);
    expect(entwicklungsParameterFuer(stand("neu7")).ligaFaktorMax).toBe(2);
    expect(entwicklungsParameterFuer(stand("neu6")).ligaFaktorMax).toBe(1.6);
    expect(entwicklungsParameterFuer(stand("neu5")).ligaFaktorMax).toBe(1.6);
    // alles andere bleibt wie neu6
    expect({ ...entwicklungsParameterFuer(stand("neu7")), ligaFaktorMax: 0 }).toEqual({ ...entwicklungsParameterFuer(stand("neu6")), ligaFaktorMax: 0 });
  });
});

describe("Entwicklung neu7: Entfaltung", () => {
  it("neu6 rechnet unveraendert (K x Rate x Fenster x Luecke x 7,1), auch wenn ein Potenzial mitgegeben wird", () => {
    const neu6 = entfaltungSaisonNetto({ alter: 19, entwicklung: "normal", verlauf: "regel", luecke: 20 });
    expect(neu6).toBeCloseTo(ENTFALTUNG_K * ENTFALTUNG_RATE.normal * 1 * 20 * NETTO_JE_GESAMTWERT, 6);
    expect(entfaltungSaisonNetto({ alter: 19, entwicklung: "normal", verlauf: "regel", luecke: 20, potenzial: 90, stufe: "neu6" })).toBeCloseTo(neu6, 6);
  });

  it("neu7: der normale Typ schliesst gut ein Zehntel der Luecke je Saison (statt 3 %), mit dem Faktor nach Potenzial", () => {
    const luecke = 20;
    const bei = (potenzial: number) => entfaltungSaisonNetto({ alter: 19, entwicklung: "normal", verlauf: "regel", luecke, potenzial, stufe: "neu7" }) / NETTO_JE_GESAMTWERT / luecke;
    expect(bei(91)).toBeCloseTo(ENTFALTUNG_RATE_NEU7.normal * 1.3, 6);
    expect(bei(76)).toBeCloseTo(ENTFALTUNG_RATE_NEU7.normal * 0.8, 6);
    expect(bei(61)).toBeCloseTo(ENTFALTUNG_RATE_NEU7.normal * 0.3, 6);
    expect(bei(40)).toBeCloseTo(ENTFALTUNG_RATE_NEU7.normal * 0.3, 6);
    expect(bei(120)).toBeCloseTo(ENTFALTUNG_RATE_NEU7.normal * 1.3, 6);
  });

  it("der Potenzial-Faktor wirkt nur bei neu7, ohne Potenzial gilt 1", () => {
    expect(potenzialFaktor(80, "neu6")).toBe(1);
    expect(potenzialFaktor(null, "neu7")).toBe(1);
    expect(potenzialFaktor(61, "neu7")).toBeCloseTo(0.3, 9);
    expect(potenzialFaktor(91, "neu7")).toBeCloseTo(1.3, 9);
    expect(potenzialFaktor(76, "neu7")).toBeCloseTo(0.8, 9);
  });

  it("die Typen bleiben geordnet: wunder > blitz > schnell > normal > langsam > stockend, bei gleicher Luecke und gleichem Potenzial", () => {
    const typen = ["wunder", "blitz", "schnell", "normal", "langsam", "stockend"] as const;
    const werte = typen.map((entwicklung) => entfaltungSaisonNetto({ alter: 19, entwicklung, verlauf: "regel", luecke: 10, potenzial: 91, stufe: "neu7" }));
    for (let i = 1; i < werte.length; i += 1) expect(werte[i]!).toBeLessThan(werte[i - 1]!);
    // Wunderkind und Blitz laufen in den Saison-Deckel (40 bis 21 Jahre) bei grosser Luecke, nie darueber
    expect(entfaltungSaisonNetto({ alter: 19, entwicklung: "wunder", verlauf: "regel", luecke: 60, potenzial: 91, stufe: "neu7" })).toBe(40);
  });

  it("das Fenster bleibt laenger offen: bis 23 voll, bis 26 0,9, bis 29 0,6, danach zu; Deckel nach Alter unveraendert 40/30/20", () => {
    expect([19, 22, 25, 28, 30].map((a) => ALTERS_FENSTER(a, "regel", "neu7"))).toEqual([1, 1, 0.9, 0.6, 0]);
    expect([19, 22, 25, 28, 30].map((a) => ALTERS_FENSTER(a, "regel", "neu6"))).toEqual([1, 0.8, 0.45, 0.18, 0]);
    for (const a of [19, 22, 25]) expect(DECKEL_NACH_ALTER(a, "neu7")).toBe(DECKEL_NACH_ALTER(a, "neu6"));
    expect([19, 22, 25].map((a) => DECKEL_NACH_ALTER(a, "neu7"))).toEqual([40, 30, 20]);
  });

  it("kein Wunder mit 23: ein 18-Jaehriger mit Potenzial 91 und Luecke 30 erreicht das Potenzial nicht in drei Saisons", () => {
    // Wunder-Typ, schlechtester Fall fuer 'zu frueh': Luecke schrumpft je Saison, der Deckel 40/30 bremst.
    let luecke = 30;
    let alter = 18;
    for (let i = 0; i < 5; i += 1) {
      const netto = entfaltungSaisonNetto({ alter, entwicklung: "wunder", verlauf: "regel", luecke, potenzial: 91, stufe: "neu7" });
      luecke -= netto / NETTO_JE_GESAMTWERT;
      alter += 1;
    }
    expect(luecke).toBeGreaterThan(0.5);
  });
});
