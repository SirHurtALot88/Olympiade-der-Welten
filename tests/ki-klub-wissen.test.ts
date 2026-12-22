/**
 * KI-KLUB-WISSEN (Chris, 22.12., `docs/regeln/ki-klub-wissen.md`): ohne Stempel rechnet alles wie vorher; mit Stempel schaetzt jeder KI-Klub Marktwert und
 * Wunschpreis fremder Spieler innerhalb der Spanne, die ein Mensch saehe, fest je Klub und Spieler, genau erst bei eigenen und voll gescouteten Spielern.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

import { kbWettstreit, type KbBieter } from "@/lib/ai/kaeufer-gebot-kern";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { kiEroeffnung } from "@/lib/market/ki-kaeufer";
import { marktwertAnzeigeVon } from "@/lib/marktwert/marktwert-anzeige";
import { stempleKiKlubWissen, stempleKiKlubWissenNeuesSpiel } from "@/lib/resolve/ki-klub-wissen";
import { klubWissenFuer } from "@/lib/scouting/klub-wissen";

vi.mock("@/lib/marktwert/marktwert-spielstand", async (original) => ({
  ...(await original<typeof import("@/lib/marktwert/marktwert-spielstand")>()),
  marktwertFuer: (_gs: unknown, spieler: Player) => spieler.marketValue,
}));

const NEU = { seasonId: "S1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" };

function spieler(id: string, marketValue = 20): Player {
  return { id, name: id, marketValue } as unknown as Player;
}

function zustand(opts: { stempel?: boolean; eigene?: string[]; intel?: Record<string, number> } = {}): GameState {
  return {
    season: { id: "S1", matchdayIds: ["md-1"] },
    rosters: (opts.eigene ?? []).map((playerId) => ({ teamId: "T-1", playerId })),
    players: [],
    playerPotential: [],
    seasonState: {
      seasonId: "S1",
      marktwertModell: NEU,
      marktwertNebel: NEU,
      ...(opts.stempel === false ? {} : { kiKlubWissen: NEU }),
      scoutIntelByTeamId: { "T-1": Object.entries(opts.intel ?? {}).map(([playerId, certainty]) => ({ seasonId: "S1", playerId, certainty })) },
    },
  } as unknown as GameState;
}

const liste = Array.from({ length: 80 }, (_, i) => spieler(`p${i}`, 5 + (i % 40)));
const umgebung = { ...process.env };
afterEach(() => {
  process.env = { ...umgebung };
});

describe("KI-Klub-Wissen", () => {
  it("ohne Stempel: kein Klub-Wissen, die KI rechnet wie bisher mit echten Werten", () => {
    expect(klubWissenFuer(zustand({ stempel: false }), "T-1")).toBeNull();
  });

  it("schaetzt innerhalb der Spanne eines Menschen, fest je Klub und Spieler, und verschieden je Klub", () => {
    const gs = zustand();
    const eins = klubWissenFuer(gs, "T-1")!;
    const zwei = klubWissenFuer(gs, "T-2")!;
    let daneben = 0;
    let verschieden = 0;
    for (const p of liste) {
      const a = eins.spieler(p);
      const spanne = marktwertAnzeigeVon(p.marketValue, p.id, { exakt: false, stufe: 0, alter: null });
      expect(a.marktwert).toBeGreaterThanOrEqual(spanne.von);
      expect(a.marktwert).toBeLessThanOrEqual(spanne.bis);
      expect(klubWissenFuer(gs, "T-1")!.spieler(p)).toEqual(a);
      expect(a.wunschFaktor).toBeCloseTo(a.marktwert / p.marketValue);
      expect(a.eroeffnungFaktor).toBeLessThan(1);
      if (Math.abs(a.marktwert / p.marketValue - 1) > 0.2) daneben += 1;
      if (zwei.spieler(p).marktwert !== a.marktwert) verschieden += 1;
    }
    expect(daneben).toBeGreaterThan(10); // Fehlgriffe sind gewollt
    expect(verschieden).toBeGreaterThan(liste.length / 2);
  });

  it("kennt eigene Spieler und voll gescoutete genau, und mit Scouting wird der Fehler kleiner", () => {
    const p = liste[7]!;
    expect(klubWissenFuer(zustand({ eigene: [p.id] }), "T-1")!.spieler(p)).toMatchObject({ marktwert: p.marketValue, wunschFaktor: 1, eroeffnungFaktor: 1 });
    expect(klubWissenFuer(zustand({ intel: { [p.id]: 100 } }), "T-1")!.spieler(p)).toMatchObject({ wunschFaktor: 1, eroeffnungFaktor: 1 });
    const fehler = (certainty: number) => {
      const w = klubWissenFuer(zustand({ intel: Object.fromEntries(liste.map((s) => [s.id, certainty])) }), "T-1")!;
      return liste.reduce((summe, s) => summe + Math.abs(w.spieler(s).marktwert / s.marketValue - 1), 0) / liste.length;
    };
    expect(fehler(75)).toBeLessThan(fehler(0) / 2);
  });

  it("Stempel nur fuer neue Spiele, Rueckweg per Schalter", () => {
    const leer = { season: { id: "S1", matchdayIds: ["md-1"] }, seasonState: { seasonId: "S1", matchdayResults: [] } } as never as GameState;
    expect(stempleKiKlubWissenNeuesSpiel(leer).seasonState.kiKlubWissen?.ursprung).toBe("neu");
    expect(stempleKiKlubWissen(leer).seasonState.kiKlubWissen?.ursprung).toBeUndefined();
    process.env.OLY_KI_KLUB_WISSEN = "aus-sofort";
    expect(klubWissenFuer(zustand(), "T-1")).toBeNull();
  });

  it("Gebot: erstes Angebot tiefer, wenn der Klub den Preis nicht kennt; ohne Angabe wie bisher", () => {
    const gebot = { betrag: 12, richtpreis: 10, zahlungsbereitschaft: 14 };
    expect(kiEroeffnung({ ...gebot, eroeffnungFaktor: 0.8 })).toBeLessThan(kiEroeffnung(gebot));
    const bieter: KbBieter[] = [
      { teamId: "A", zb: 20, wissensgrad: 0.4 },
      { teamId: "B", zb: 18, wissensgrad: 0.4 },
    ];
    const ohne = kbWettstreit(10, 10, bieter)!;
    const gleich = kbWettstreit(10, 10, bieter.map((b) => ({ ...b, richtpreis: 10 })))!;
    expect([gleich.gebot, gleich.zweitesGebot, gleich.sieger.teamId]).toEqual([ohne.gebot, ohne.zweitesGebot, ohne.sieger.teamId]);
  });
});
