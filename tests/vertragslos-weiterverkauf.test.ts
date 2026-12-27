import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { hoechstensKaufpreis, vertragslosHoechstpreis } from "@/lib/market/schnaeppchen-weiterverkauf";
import { stempleVertragslosWeiterverkaufNeuesSpiel } from "@/lib/resolve/vertragslos-weiterverkauf";

const ids = ["md1", "md2", "md3", "md4", "md5", "md6"];

function stand(spieltag: string, o: { fee?: number; handgeld?: number | null; von?: string | null; heute?: number; neu?: boolean } = {}): GameState {
  const gs = {
    season: { id: "season-1", matchdayIds: ids },
    players: [{ id: "p1", marketValue: o.heute ?? 20 }],
    matchdayState: { matchdayId: spieltag },
    teams: [
      { teamId: "ICH", humanControlled: true },
      { teamId: "KI", humanControlled: false },
    ],
    seasonState: { seasonId: "season-1", teamControlSettings: {} },
    transferHistory: [
      { id: "h1", playerId: "p1", fromTeamId: o.von ?? null, toTeamId: "ICH", fee: o.fee ?? 0, handgeld: o.handgeld === undefined ? 2 : o.handgeld, marketValue: 20, transferType: "buy", seasonId: "season-1", matchdayId: "md1", happenedAt: "2026-01-01" },
    ],
  } as unknown as GameState;
  return o.neu === false ? gs : stempleVertragslosWeiterverkaufNeuesSpiel(gs);
}

describe("keine Geldmaschine mit Vertragslosen", () => {
  it("frisch vertragslos geholt: höchstens das Handgeld, mindestens 0,5 C", () => {
    expect(hoechstensKaufpreis(stand("md1"), "ICH", "p1", 22)).toBe(2);
    expect(hoechstensKaufpreis(stand("md3"), "ICH", "p1", 22)).toBe(2);
    expect(hoechstensKaufpreis(stand("md1", { handgeld: null }), "ICH", "p1", 22)).toBe(0.5);
  });

  it("Entwicklung zahlt sich aus, aber ohne Sprung: Handgeld plus Zuwachs", () => {
    expect(hoechstensKaufpreis(stand("md3", { heute: 40 }), "ICH", "p1", 39)).toBe(22);
  });

  it("normale Verkäufe bleiben: mit Ablöse, mit Vorklub, entwickelt, später, KI-Klub, alter Spielstand", () => {
    expect(vertragslosHoechstpreis(stand("md1", { fee: 12 }), { teamId: "ICH", playerId: "p1" })).toBeNull();
    expect(vertragslosHoechstpreis(stand("md1", { von: "KI" }), { teamId: "ICH", playerId: "p1" })).toBeNull();
    expect(hoechstensKaufpreis(stand("md3", { heute: 24 }), "ICH", "p1", 22)).toBe(6);
    expect(hoechstensKaufpreis(stand("md6"), "ICH", "p1", 22)).toBe(22);
    expect(hoechstensKaufpreis(stand("md1"), "KI", "p1", 22)).toBe(22);
    expect(hoechstensKaufpreis(stand("md1", { neu: false }), "ICH", "p1", 22)).toBe(22);
  });
});
