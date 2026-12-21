/**
 * MARKTWERT-ANZEIGE (M3): eigene Spieler exakt, fremde als Spanne, der wahre Wert nie in der Mitte, Buch nicht im Browser, Rueckweg in den Spielstand streicht das Feld.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { marktwertAnzeigeText, marktwertAnzeigeVon, spannenHalbbreite } from "@/lib/marktwert/marktwert-anzeige";
import { marktwertFuer, schreibeMarktwertBuchFort } from "@/lib/marktwert/marktwert-spielstand";
import { marktwertFuerBrowser } from "@/lib/marktwert/marktwert-sicht";
import { getPlayerDisplayMarketValue, getPlayerDisplayMarketValueRange } from "@/lib/foundation/player-display-market-value";
import { rehydrateGameStateAfterCompactPut } from "@/lib/persistence/foundation-initial-compact-state";
import { stempleMarktwertModellNeuesSpiel } from "@/lib/resolve/marktwert-modell";
import type { GameState } from "@/lib/data/olyDataTypes";

const ATTR = ["power", "health", "stamina", "speed", "dexterity", "awareness", "intelligence", "determination", "will", "charisma", "spirit", "torment"];
const ENV = ["OLY_MARKTWERT", "NEXT_PUBLIC_OLY_MARKTWERT"] as const;
const gemerkt: Record<string, string | undefined> = {};

function welt(neu: boolean): GameState {
  const id = "season-1";
  const spieler = Array.from({ length: 60 }, (_, i) => ({
    id: `p${i}`, name: `p${i}`, marketValue: 5 + i * 1.3,
    attributeSheetStats: Object.fromEntries(ATTR.map((a) => [a, 30 + i])),
  }));
  const lebenslauf = spieler.map((p, i) => ({ playerId: p.id, alterBasis: 19 + (i % 19), basisSaison: 1, entwicklung: "normal", verlauf: "regel", abbauStart: 33, abbauTempo: 0.045, karriereEnde: 38, leben: 1 }));
  let gs = {
    scenarioMeta: { gameMode: "battle" },
    season: { id, totalMatchdays: 10, matchdayIds: Array.from({ length: 10 }, (_, i) => `${id}-md-${i + 1}`) },
    teams: [
      { teamId: "T1", name: "Eins", shortCode: "E", cash: 100 },
      { teamId: "T2", name: "Zwei", shortCode: "Z", cash: 100 },
    ],
    seasonState: {
      seasonId: id, matchdayResults: [],
      alterRegel: { seasonId: id, wechsel: [{ ab: null, format: "neu" }] },
      teamControlSettings: {
        T1: { teamId: "T1", controlMode: "manual", ownerId: "user_local" },
        T2: { teamId: "T2", controlMode: "ai", ownerId: "ai" },
      },
    },
    players: spieler,
    rosters: spieler.map((p, i) => ({ id: `r${i}`, teamId: i < 30 ? "T1" : "T2", playerId: p.id, salary: 1, contractLength: 2 })),
    playerLifecycle: lebenslauf,
    playerPotential: [],
  } as never as GameState;
  if (neu) gs = stempleMarktwertModellNeuesSpiel(gs);
  return gs;
}

describe("Marktwert-Anzeige", () => {
  beforeEach(() => {
    for (const n of ENV) { gemerkt[n] = process.env[n]; delete process.env[n]; }
  });
  afterEach(() => {
    for (const n of ENV) { if (gemerkt[n] === undefined) delete process.env[n]; else process.env[n] = gemerkt[n]; }
  });

  it("Spanne: der wahre Wert liegt drin, nie in der Mitte, enger bei besserer Kenntnis", () => {
    const breiten: number[] = [];
    for (const stufe of [0, 2, 4, 5]) {
      let mitteImmer = true;
      for (let i = 0; i < 40; i++) {
        const a = marktwertAnzeigeVon(40, `x${i}`, { exakt: false, stufe });
        expect(a.von).toBeLessThanOrEqual(40);
        expect(a.bis).toBeGreaterThanOrEqual(40);
        expect(a.exakt).toBe(false);
        if (Math.abs((a.von + a.bis) / 2 - 40) > 0.3) mitteImmer = false;
      }
      expect(mitteImmer).toBe(false);
      const a = marktwertAnzeigeVon(40, "x", { exakt: false, stufe });
      breiten.push(a.bis - a.von);
    }
    expect(breiten[0]!).toBeGreaterThan(breiten[1]!);
    expect(breiten[1]!).toBeGreaterThan(breiten[2]!);
    expect(breiten[2]!).toBeGreaterThan(breiten[3]!);
    expect(spannenHalbbreite(0)).toBe(0.2);
    expect(spannenHalbbreite(5)).toBe(0.04);
  });

  it("exakt: eine Zahl; Text", () => {
    expect(marktwertAnzeigeVon(24.567, "a", { exakt: true, stufe: 0 })).toEqual({ von: 24.57, bis: 24.57, exakt: true });
    expect(marktwertAnzeigeText({ von: 24.5, bis: 31, exakt: false })).toBe("24,5 bis 31");
    expect(marktwertAnzeigeText({ von: 24.57, bis: 24.57, exakt: true })).toBe("24,6");
  });

  it("Browser-Stand (neu): eigene exakt, fremde Spanne, Buch nicht ausgeliefert, Server-Stand unveraendert", () => {
    const quelle = schreibeMarktwertBuchFort(welt(true) as never, "season-1-md-1") as GameState;
    expect(quelle.seasonState.marktwertBuch).toBeTruthy();
    const browser = marktwertFuerBrowser(quelle, quelle, "user_local", null);
    expect(browser.seasonState.marktwertBuch).toBeUndefined();
    expect(quelle.seasonState.marktwertBuch).toBeTruthy();
    const eigen = browser.players.find((p) => p.id === "p3")!;
    const fremd = browser.players.find((p) => p.id === "p40")!;
    expect(eigen.marktwertAnzeige?.exakt).toBe(true);
    expect(eigen.marktwertAnzeige!.von).toBeCloseTo(marktwertFuer(quelle, quelle.players.find((p) => p.id === "p3")!), 2);
    expect(fremd.marktwertAnzeige?.exakt).toBe(false);
    const wahr = marktwertFuer(quelle, quelle.players.find((p) => p.id === "p40")!);
    expect(fremd.marktwertAnzeige!.von).toBeLessThanOrEqual(wahr);
    expect(fremd.marktwertAnzeige!.bis).toBeGreaterThanOrEqual(wahr);
    // Sortieren und Filtern: unterer Rand
    expect(getPlayerDisplayMarketValue(fremd)).toBe(fremd.marktwertAnzeige!.von);
    expect(getPlayerDisplayMarketValueRange(fremd)).toEqual(fremd.marktwertAnzeige);
    // Der Server-Stand traegt das Feld nie
    expect(quelle.players.some((p) => p.marktwertAnzeige)).toBe(false);
  });

  it("alter Stempel: der Browser-Stand bleibt unveraendert (dasselbe Objekt)", () => {
    const gs = welt(false);
    expect(marktwertFuerBrowser(gs, gs, "user_local", null)).toBe(gs);
    expect(getPlayerDisplayMarketValueRange(gs.players[0])).toBeNull();
  });

  it("Rueckweg (PUT): das Buch des Spielstands gewinnt, das Anzeige-Feld wird gestrichen", () => {
    const quelle = schreibeMarktwertBuchFort(welt(true) as never, "season-1-md-1") as GameState;
    const browser = marktwertFuerBrowser(quelle, quelle, "user_local", null);
    const zurueck = rehydrateGameStateAfterCompactPut(quelle, browser);
    expect(zurueck.seasonState.marktwertBuch).toBe(quelle.seasonState.marktwertBuch);
    expect(zurueck.players.some((p) => (p as { marktwertAnzeige?: unknown }).marktwertAnzeige)).toBe(false);
  });
});
