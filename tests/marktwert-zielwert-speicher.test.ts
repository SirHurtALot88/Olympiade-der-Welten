/**
 * ZIELWERT-SPEICHER (KI-Picks im Draft, 24.12.): gemerkt ueber mehrere Spielstand-Objekte hinweg, aber nie ein anderer Preis als ohne Speicher.
 */
import { describe, expect, it } from "vitest";

import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { marktwertFuer, mitZielwertSpeicher } from "@/lib/marktwert/marktwert-spielstand";
import { stempleMarktwertModellNeuesSpiel } from "@/lib/resolve/marktwert-modell";

const ATTRIBUTE = ["power", "health", "stamina", "speed", "dexterity", "awareness", "intelligence", "determination", "will", "charisma", "spirit", "torment"];

const spieler = (id: string, wert: number, marketValue: number) =>
  ({ id, marketValue, attributeSheetStats: Object.fromEntries(ATTRIBUTE.map((a) => [a, wert])) }) as unknown as Player;

function spielstand(players: Player[]): GameState {
  return stempleMarktwertModellNeuesSpiel({
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["season-1-md-1", "season-1-md-2"] },
    seasonState: { seasonId: "season-1", matchdayResults: [] },
    rosters: [],
    players,
  } as never) as GameState;
}

const welt = () => [spieler("a", 30, 5), spieler("b", 50, 20), spieler("c", 70, 60)];

describe("mitZielwertSpeicher", () => {
  it("liefert dieselben Preise wie ohne Speicher, auch ueber neue Spielstand-Objekte", () => {
    const gs = spielstand(welt());
    const ohne = gs.players.map((p) => marktwertFuer(gs, p));
    mitZielwertSpeicher(() => {
      expect(gs.players.map((p) => marktwertFuer(gs, p))).toEqual(ohne);
      // Wie nach einem Kauf: neues Stand-Objekt, neue Liste, ein Spieler als Kopie mit anderem Trainingsfeld.
      const nachKauf = { ...gs, players: gs.players.map((p) => (p.id === "a" ? ({ ...p, trainingMode: "mittel" } as unknown as Player) : p)) };
      expect(nachKauf.players.map((p) => marktwertFuer(nachKauf, p))).toEqual(ohne);
    });
  });

  it("rechnet neu, wenn sich die Welt aendert (Attribute eines anderen Spielers)", () => {
    const gs = spielstand(welt());
    const anders = { ...gs, players: gs.players.map((p) => (p.id === "c" ? spieler("c", 95, 200) : p)) };
    const erwartet = marktwertFuer(anders, anders.players[1]!);
    mitZielwertSpeicher(() => {
      marktwertFuer(gs, gs.players[1]!);
      expect(marktwertFuer(anders, anders.players[1]!)).toBe(erwartet);
    });
  });
});
