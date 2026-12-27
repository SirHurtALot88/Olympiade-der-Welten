import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { hoechstensKaufpreis } from "@/lib/market/schnaeppchen-weiterverkauf";
import { stempleZuHabenNeuesSpiel } from "@/lib/resolve/zu-haben";

const ids = ["md1", "md2", "md3", "md4", "md5", "md6"];

function stand(spieltag: string, o: { fee?: number; marktwert?: number; heute?: number; saison?: number } = {}): GameState {
  const gs = {
    season: { id: `season-${o.saison ?? 1}`, matchdayIds: ids },
    players: [{ id: "p1", marketValue: o.heute ?? o.marktwert ?? 20 }],
    matchdayState: { matchdayId: spieltag },
    teams: [
      { teamId: "ICH", humanControlled: true },
      { teamId: "KI", humanControlled: false },
    ],
    seasonState: { seasonId: `season-${o.saison ?? 1}`, teamControlSettings: {} },
    transferHistory: [
      { id: "h1", playerId: "p1", fromTeamId: "KI", toTeamId: "ICH", fee: o.fee ?? 10, marketValue: o.marktwert ?? 20, transferType: "buy", seasonId: "season-1", matchdayId: "md1", happenedAt: "2026-01-01" },
    ],
  } as unknown as GameState;
  return stempleZuHabenNeuesSpiel(gs);
}

describe("keine Geldmaschine mit „Zu haben“", () => {
  it("deckelt den Weiterverkauf im selben und nächsten Fenster auf den Kaufpreis", () => {
    expect(hoechstensKaufpreis(stand("md1"), "ICH", "p1", 22)).toBe(10);
    expect(hoechstensKaufpreis(stand("md3"), "ICH", "p1", 22)).toBe(10);
    expect(hoechstensKaufpreis(stand("md1"), "ICH", "p1", 8)).toBe(8);
  });
  it("lässt später, ohne Schnäppchen und bei KI-Klubs alles wie bisher", () => {
    expect(hoechstensKaufpreis(stand("md6"), "ICH", "p1", 22)).toBe(22);
    expect(hoechstensKaufpreis(stand("md1", { fee: 25 }), "ICH", "p1", 30)).toBe(30);
    expect(hoechstensKaufpreis(stand("md1"), "KI", "p1", 22)).toBe(22);
  });
  it("gilt nicht mehr nach einer Saison", () => {
    expect(hoechstensKaufpreis(stand("md1", { saison: 2 }), "ICH", "p1", 22)).toBe(22);
  });
  it("gilt nicht, wenn der Marktwert deutlich gestiegen ist, bei kleiner Schwankung schon", () => {
    expect(hoechstensKaufpreis(stand("md3", { heute: 24 }), "ICH", "p1", 22)).toBe(22);
    expect(hoechstensKaufpreis(stand("md3", { heute: 20.4 }), "ICH", "p1", 22)).toBe(10);
  });
});
