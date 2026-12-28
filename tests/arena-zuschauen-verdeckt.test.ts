import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { hoereZuschauen, leseZuschauen, schautZu, setzeZuschauen } from "@/lib/room/zuschauen";
import { standVorSpieltag } from "@/lib/standings/stand-vor-spieltag";

const eintrag = { roomCode: "ABCD-1234", matchdayId: "matchday-2", disciplineId: "gewichtheben" };

describe("Wer noch zuschaut, sieht das Ergebnis nicht vorab (Chris, 28.12.)", () => {
  beforeEach(() => {
    const ablage = new Map<string, string>();
    vi.stubGlobal("window", {
      sessionStorage: {
        getItem: (k: string) => ablage.get(k) ?? null,
        setItem: (k: string, v: string) => void ablage.set(k, v),
        removeItem: (k: string) => void ablage.delete(k),
      },
    });
  });
  afterEach(() => {
    setzeZuschauen(null);
    vi.unstubAllGlobals();
  });

  it("merkt sich das laufende Spiel nur fuer diesen Raum und meldet das Ende", () => {
    const gemeldet = vi.fn();
    const ab = hoereZuschauen(gemeldet);
    setzeZuschauen(eintrag);
    expect(leseZuschauen()).toEqual(eintrag);
    expect(schautZu("ABCD-1234")).toBe(true);
    expect(schautZu("ZZZZ-9999")).toBe(false);
    setzeZuschauen(null);
    expect(schautZu("ABCD-1234")).toBe(false);
    expect(gemeldet).toHaveBeenCalledTimes(2);
    ab();
  });

  it("stellt Punkte und Rang auf den Stand vor dem Spieltag, ohne das Original anzufassen", () => {
    const stand = {
      teams: [
        { teamId: "a", name: "A" },
        { teamId: "b", name: "B" },
      ],
      seasonState: {
        standings: {
          a: { points: 1, rank: 2, matchdayBaselineId: "matchday-2", matchdayBaselinePoints: 1 },
          b: { points: 4, rank: 1, matchdayBaselineId: "matchday-2", matchdayBaselinePoints: 0 },
        },
      },
    } as unknown as GameState;
    const vorher = standVorSpieltag(stand, "matchday-2");
    expect(vorher.seasonState.standings!.b.points).toBe(0);
    expect(vorher.seasonState.standings!.a.rank).toBe(1);
    expect(vorher.seasonState.standings!.b.rank).toBe(2);
    expect(stand.seasonState.standings!.b.points).toBe(4);
    expect(standVorSpieltag(stand, "matchday-3")).toBe(stand);
  });
});
