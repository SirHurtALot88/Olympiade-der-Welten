import { describe, expect, it } from "vitest";

import { PROGRESSION_ATTRIBUTE_ORDER, type ProgressionClassName } from "@/lib/training/class-progression-config";
import { ausgleicheKlassen, klasseFuerNeueFigur, rangfolge, STANDARD_BESETZUNG, STANDARD_ZUSCHLAEGE, type KlassenSpieler } from "@/lib/training/klassen-balance";
import { wendeKlassenAusgleichAn, klassenPrognose } from "@/lib/training/klassen-saisonwechsel";

let zustand = 7;
const zufall = () => ((zustand = (zustand * 48271) % 2147483647) / 2147483647);
const werte = () => PROGRESSION_ATTRIBUTE_ORDER.map(() => Math.round(20 + zufall() * 60));

function welt(n: number): KlassenSpieler[] {
  return Array.from({ length: n }, (_, i) => {
    const w = werte();
    const klasse = rangfolge(w, STANDARD_ZUSCHLAEGE)[0]!.klasse;
    return { id: `p${i}`, klasse, werte: w, anker: w };
  });
}

describe("Klassen-Ausgleich", () => {
  it("wechselt nie, wer sich nicht verändert hat, auch wenn die Klassen ungleich besetzt sind", () => {
    expect(ausgleicheKlassen(welt(600)).wechsel).toEqual([]);
  });

  it("wechselt nur mit Verschiebung, und gesperrte Spieler nie", () => {
    const spieler = welt(600).map((s) => ({ ...s, werte: s.werte.map((x) => Math.min(99, Math.max(1, x + Math.round(zufall() * 16 - 8)))) }));
    const { wechsel } = ausgleicheKlassen(spieler);
    expect(wechsel.length).toBeGreaterThan(0);
    expect(wechsel.length).toBeLessThan(spieler.length * 0.4);
    const gesperrt = ausgleicheKlassen(spieler.map((s) => ({ ...s, gesperrt: true })));
    expect(gesperrt.wechsel).toEqual([]);
  });

  it("gibt einer neuen Figur bei engem Rennen die schwächer besetzte Klasse", () => {
    const attribute = Object.fromEntries(PROGRESSION_ATTRIBUTE_ORDER.map((a) => [a, 50]));
    const beste = klasseFuerNeueFigur(attribute);
    const voll = { ...STANDARD_BESETZUNG, [beste]: 10_000 } as Record<ProgressionClassName, number>;
    const r = rangfolge(PROGRESSION_ATTRIBUTE_ORDER.map(() => 50), STANDARD_ZUSCHLAEGE);
    const nah = r[0]!.punkte - r[1]!.punkte <= 10;
    expect(klasseFuerNeueFigur(attribute, voll) === beste).toBe(!nah);
  });

  it("schreibt am Saisonwechsel Klasse, Akte und Buch genau einmal", () => {
    const spieler = welt(600).map((s, i) => ({
      id: s.id,
      name: s.id,
      className: s.klasse,
      klassenAnker: s.anker,
      trainingClass: s.klasse,
      classHistory: [],
      attributeSheetStats: Object.fromEntries(PROGRESSION_ATTRIBUTE_ORDER.map((a, j) => [a, Math.min(99, Math.max(1, s.werte[j]! + ((i + j) % 5) * 5 - 10))])),
    }));
    const gs = {
      season: { id: "season-2", matchdayIds: [] },
      scenarioMeta: { gameMode: "battle" },
      players: spieler,
      seasonState: { seasonId: "season-2", klassenAusgleich: { seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }] } },
    } as never;
    const danach = wendeKlassenAusgleichAn(gs, "season-2");
    const buch = danach.seasonState.klassenBuch!;
    expect(buch.saisonId).toBe("season-2");
    expect(buch.wechsel.length).toBeGreaterThan(0);
    const erster = buch.wechsel[0]!;
    const p = danach.players.find((x) => x.id === erster.playerId)!;
    expect(p.className).toBe(erster.nach);
    expect(p.trainingClass).toBe(erster.nach);
    expect(p.classHistory!.at(-1)).toMatchObject({ reason: "klassen_ausgleich", previousClassName: erster.von, className: erster.nach });
    expect(erster.grund.length).toBeGreaterThan(10);
    expect(wendeKlassenAusgleichAn(danach, "season-2")).toBe(danach);
  });

  it("sagt ohne Verschiebung keinen Wechsel voraus", () => {
    const w = werte();
    const klasse = rangfolge(w, STANDARD_ZUSCHLAEGE)[0]!.klasse;
    const attribute = Object.fromEntries(PROGRESSION_ATTRIBUTE_ORDER.map((a, j) => [a, w[j]!]));
    const gs = {
      season: { id: "season-2", matchdayIds: [] },
      scenarioMeta: { gameMode: "battle" },
      seasonState: { seasonId: "season-2", klassenAusgleich: { seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }] }, klassenBuch: { saisonId: null, zuschlaege: [...STANDARD_ZUSCHLAEGE], wechsel: [] } },
    } as never;
    expect(klassenPrognose(gs, { id: "p", className: klasse, klassenAnker: w } as never, attribute as never)).toBeNull();
  });
});
