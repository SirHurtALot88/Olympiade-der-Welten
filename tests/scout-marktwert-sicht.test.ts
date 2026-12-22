/**
 * SCOUTING UND MARKTWERT-NEBEL (22.12.): Fundliste, Report, Wunschliste und der Marktwert-Filter der Scouting-Auftraege zeigen und pruefen den Marktwert, den das Team SIEHT
 * (bei Fremden der untere Rand der Spanne), nie den verdeckten Leistungswert. Vorher stand dort die genaue Zahl, und ein Filter „bis X“ liess sie durch Probieren ablesen.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { marktwertAnzeigeFuerTeam, marktwertSichtText, marktwertSichtVon } from "@/lib/marktwert/marktwert-sicht";
import { stempleMarktwertModellNeuesSpiel } from "@/lib/resolve/marktwert-modell";
import { stempleMarktwertNebelNeuesSpiel } from "@/lib/resolve/marktwert-nebel";
import { scoutSuchfeldGroesse } from "@/lib/scouting/scout-auftraege";

const MENSCH = "M-M";
const KI = "K-1";
const ENV = ["OLY_MARKTWERT", "NEXT_PUBLIC_OLY_MARKTWERT", "OLY_MARKTWERT_NEBEL", "NEXT_PUBLIC_OLY_MARKTWERT_NEBEL"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spieler(nr: number): Player {
  return { id: `p-${nr}`, name: `Spieler ${nr}`, marketValue: 10 + nr, salaryDemand: 2, className: "Krieger", race: "Mensch", coreStats: { pow: 50, spe: 50, men: 50, soc: 50 } } as never as Player;
}

function welt(): GameState {
  const id = "season-1";
  let gs = {
    scenarioMeta: { gameMode: "battle" },
    season: { id, totalMatchdays: 10, matchdayIds: [`${id}-md-1`] },
    seasonState: { seasonId: id, matchdayResults: [], scoutAuftragRegel: { seasonId: id, wechsel: [{ ab: null, format: "neu" }] } },
    teams: [
      { teamId: MENSCH, name: "Mayhem", shortCode: MENSCH, cash: 100, humanControlled: true },
      { teamId: KI, name: "Konkurrenz", shortCode: KI, cash: 100, humanControlled: false },
    ],
    players: Array.from({ length: 30 }, (_, i) => spieler(i + 1)),
    rosters: [{ id: "r1", teamId: MENSCH, playerId: "p-1", salary: 1, contractLength: 2 }],
  } as never as GameState;
  gs = stempleMarktwertModellNeuesSpiel(gs);
  return stempleMarktwertNebelNeuesSpiel(gs);
}

describe("Scouting liest den gezeigten Marktwert", () => {
  beforeEach(() => { for (const n of ENV) { gemerkt[n] = process.env[n]; delete process.env[n]; } });
  afterEach(() => { for (const n of ENV) { if (gemerkt[n] === undefined) delete process.env[n]; else process.env[n] = gemerkt[n]; } });

  const bis = (gs: GameState, team: string, grenze: number) => scoutSuchfeldGroesse(gs, team, { bereich: { art: "offen" }, filter: { marktwertBis: grenze } });

  it("Filter eines Menschen-Teams zaehlt nach dem unteren Rand der Spanne, nicht nach dem verdeckten Wert", () => {
    const gs = welt();
    const frei = gs.players.filter((p) => p.id !== "p-1");
    const grenze = 25;
    const nachSicht = frei.filter((p) => marktwertAnzeigeFuerTeam(gs, MENSCH, p)!.von <= grenze).length;
    const nachVerdeckt = frei.filter((p) => (p.marketValue ?? 0) <= grenze).length;
    expect(nachSicht).toBeGreaterThan(nachVerdeckt);
    expect(bis(gs, MENSCH, grenze)).toBe(nachSicht);
  });

  it("KI-Teams suchen wie bisher", () => {
    const gs = welt();
    // p-1 steht im Kader des Menschen (fuer die KI vergeben, also nicht im Suchfeld).
    expect(bis(gs, KI, 25)).toBe(gs.players.filter((p) => p.id !== "p-1" && (p.marketValue ?? 0) <= 25).length);
  });

  it("die Anzeige ist bei Fremden eine Spanne, beim eigenen Spieler genau", () => {
    const gs = welt();
    const fremd = marktwertSichtVon(gs, MENSCH, gs.players[10]!);
    expect(fremd.exakt).toBe(false);
    expect(marktwertSichtText(fremd)).toMatch(/^\d+ bis \d+ C$/);
    expect(marktwertSichtVon(gs, MENSCH, gs.players[0]!).exakt).toBe(true);
    // Im Browser liegt die fertige Anzeige am Spieler: die gilt, ohne selbst zu rechnen.
    const geliefert = { ...gs.players[10]!, marktwertAnzeige: { von: 3, bis: 9, exakt: false } } as Player;
    expect(marktwertSichtText(marktwertSichtVon(gs, MENSCH, geliefert))).toBe("3 bis 9 C");
  });
});
