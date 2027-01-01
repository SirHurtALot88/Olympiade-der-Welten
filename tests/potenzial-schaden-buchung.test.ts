import { afterEach, describe, expect, it } from "vitest";
import type { GameState } from "@/lib/data/olyDataTypes";
import { buchePotenzialSchadenNachSpieltag } from "@/lib/progression/potenzial-schaden-spieltag";
import { ohneVerletzungsAbzug } from "@/lib/verletzung/verletzungs-abzug";

const ATTRIBUTE = ["power", "health", "stamina", "intelligence", "awareness", "determination", "speed", "dexterity", "charisma", "will", "spirit", "torment"];
const werte = (w = 60) => Object.fromEntries(ATTRIBUTE.map((a) => [a, w]));
const marke = { potenzialSchaden: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" } };

function stand(spieler: Record<string, unknown>): GameState {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2"] },
    seasonState: { seasonId: "season-1", matchdayResults: [], ...marke },
    players: [{ id: "p1", name: "Probe", attributeSheetStats: werte(), disciplineRatings: {}, coreStats: {}, ...spieler }],
    playerPotential: [{ playerId: "p1", potentialBand: "medium", hiddenPotentialScore: 80, wahresPotenzial: 78, hiddenAttributeCeiling: werte(80), confidence: 1, source: "generated" }],
    rosters: [{ playerId: "p1", teamId: "t1" }],
    teams: [],
    disciplines: [],
  } as unknown as GameState;
}

const narbe = (extra: Record<string, unknown> = {}) => ({
  attributeSheetStats: { ...werte(), speed: 40 },
  attributAbzuege: [{ quelle: "verletzung", ref: "verletzung:e1", werte: { speed: 20 } }],
  verletzungsSchaeden: [
    { id: "e1", seit: { seasonId: "season-1", matchdayId: "md-1" }, ausBis: null, diagnose: "Kreuzbandriss", art: "knieband", schwere: "schwer", verlust: { speed: 30 }, zurueckAnteil: 1 / 3, dauer: 3, schritt: 3, fertig: { seasonId: "season-1", matchdayId: "md-1" }, ...extra },
  ],
});

const buche = (gs: GameState) => buchePotenzialSchadenNachSpieltag(gs, { saveId: "save", seasonId: "season-1", matchdayId: "md-1" });
const record = (gs: GameState) => gs.playerPotential![0]!;

afterEach(() => delete process.env.OLY_POTENZIAL_SCHADEN);

describe("Potenzialschaden buchen", () => {
  it("schwere Verletzung: Potenzial, wahrer Wert und Obergrenze sinken um den bleibenden Verlust, genau einmal", () => {
    const gs = buche(stand(narbe()));
    expect(record(gs).hiddenAttributeCeiling!.speed).toBe(60);
    expect(record(gs).hiddenAttributeCeiling!.power).toBe(80);
    const punkte = 80 - record(gs).hiddenPotentialScore!;
    expect(punkte).toBeGreaterThan(0);
    expect(78 - record(gs).wahresPotenzial!).toBeCloseTo(punkte, 5);
    // Das Wachstum rechnet den gewanderten Teil nicht mehr als Luft.
    expect(ohneVerletzungsAbzug({ speed: 40 }, gs.players[0]!).speed).toBe(40);
    expect(buche(gs)).toBe(gs);
  });

  it("mittlere und laufende Verletzungen ändern nichts", () => {
    for (const extra of [{ schwere: "mittel" }, { fertig: undefined }]) {
      const gs = stand(narbe(extra));
      expect(buche(gs)).toBe(gs);
    }
  });

  it("schweres Leiden drückt, die Heilung gibt das meiste zurück; leichtes ändert nichts", () => {
    const leiden = (start: number) => ({
      attributeSheetStats: { ...werte(), will: 45 },
      attributAbzuege: [{ quelle: "leiden", ref: "leiden:depression", werte: { will: 15 } }],
      leiden: [{ id: "depression", stufe: start, start, seit: { seasonId: "season-1", matchdayId: "md-1" }, ausloeser: "x", dauer: 5, rest: 5 }],
    });
    const leicht = stand(leiden(1));
    expect(buche(leicht)).toBe(leicht);
    const krank = buche(stand(leiden(3)));
    const tief = record(krank).hiddenPotentialScore!;
    expect(tief).toBeLessThan(80);
    const gesund = buche({ ...krank, players: [{ ...krank.players[0]!, leiden: [], attributAbzuege: [], attributeSheetStats: werte() as never }] });
    const danach = record(gesund).hiddenPotentialScore!;
    const zeile = record(gesund).potenzialSchaeden!.find((z) => z.quelle === "leiden")!;
    expect(zeile.geheilt).toBe(true);
    expect(80 - zeile.punkte).toBeLessThan(80);
    expect(zeile.punkte).toBeCloseTo((80 - tief) * 0.2, 1);
    expect(danach).toBeGreaterThan(tief);
  });

  it("Rückweg gibt alles zurück", () => {
    const gs = buche(stand(narbe()));
    process.env.OLY_POTENZIAL_SCHADEN = "alt-sofort";
    const zurueck = buche(gs);
    expect(record(zurueck).hiddenPotentialScore).toBe(80);
    expect(record(zurueck).wahresPotenzial).toBe(78);
    expect(record(zurueck).hiddenAttributeCeiling!.speed).toBe(80);
    expect(record(zurueck).potenzialSchaeden).toBeUndefined();
    expect(zurueck.players[0]!.verletzungsSchaeden![0]!.imPotenzial).toBeUndefined();
  });
});
