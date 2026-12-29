/**
 * Jeder Teil der Saison zaehlt einmal (29.12.): wer in der Saison den Kader verliess oder dazukam, wird nicht doppelt und nicht halb gerechnet (`saisonAnteile`).
 */
import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { saisonAnteile } from "@/lib/schatten/welt-entwicklung-rechnung";

const TAGE = Array.from({ length: 10 }, (_, i) => `md-${i + 1}`);
const spieler = (id: string, von: number, bis: number, seasonId = "season-1") => ({
  id,
  seasonTrainingAccumulator: { seasonId, verlauf: TAGE.slice(von, bis).map((m) => ({ m, s: "t" })) },
});

const gs = {
  season: { id: "season-1", matchdayIds: TAGE },
  transferHistory: [{ seasonId: "season-1", playerId: "zugang", toTeamId: "T1" }],
  players: [spieler("verkauft", 0, 4), spieler("zugang", 4, 10), spieler("treu", 3, 10), spieler("alt", 0, 10, "season-0"), { id: "frei" }],
} as unknown as GameState;

describe("Saisonanteile bei Wechseln", () => {
  const { weg, ankunft } = saisonAnteile(gs, new Set(["zugang", "treu"]));

  it("Verkaufter bekommt ausserhalb nur den Rest der Saison", () => {
    expect(weg.get("verkauft")).toBeCloseTo(0.6);
  });

  it("Zugang bekommt die Zeit vor seinem ersten gebuchten Spieltag", () => {
    expect(ankunft.get("zugang")).toBeCloseTo(0.4);
  });

  it("ohne Zugang, ohne Buchung oder aus alter Saison: keine Aufteilung", () => {
    expect(ankunft.has("treu")).toBe(false);
    expect(weg.has("alt")).toBe(false);
    expect(weg.has("frei")).toBe(false);
  });
});
