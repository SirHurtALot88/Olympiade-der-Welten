import { describe, expect, it } from "vitest";

import { neigeZumStartZiel, MAX_NUTZEN_ABSTAND } from "@/lib/draft/start-ziel-draft-neigung";
import { berechneStartZiele, START_ZIEL_BEREICHE } from "@/lib/board/start-ziele-stand";
import type { GameState } from "@/lib/data/olyDataTypes";

const spieler = (pow: number, spe: number, men = 50, soc = 50) => ({ pow, spe, men, soc });

describe("Start-Ziele: leichte Neigung im Draft", () => {
  it("zieht unter nahezu gleich Guten den vor, der zum Bereichsziel passt", () => {
    const top = [
      { utility: 10, player: spieler(70, 50) },
      { utility: 9.5, player: spieler(50, 70) },
    ];
    expect(neigeZumStartZiel(top, "spe")[0]!.player.spe).toBe(70);
    expect(neigeZumStartZiel(top, null)).toBe(top);
  });

  it("nimmt dafuer keinen deutlich schlechteren Spieler", () => {
    const weitZurueck = [
      { utility: 10, player: spieler(70, 50) },
      { utility: 10 - MAX_NUTZEN_ABSTAND - 0.5, player: spieler(50, 90) },
    ];
    expect(neigeZumStartZiel(weitZurueck, "spe")[0]!.player.pow).toBe(70);
    const schwaecher = [
      { utility: 10, player: spieler(80, 60, 80, 80) },
      { utility: 9.8, player: spieler(30, 90, 30, 30) },
    ];
    expect(neigeZumStartZiel(schwaecher, "spe")[0]!.player.pow).toBe(80);
  });
});

describe("Start-Ziele: feste Vorstandsziele", () => {
  const teams = Array.from({ length: 16 }, (_, i) => ({ teamId: `T${i}`, budget: 400 - i * 5, cash: 400 - i * 5 }));
  const gs = {
    season: { id: "season-1" },
    teams,
    teamIdentities: teams.map((t, i) => ({ teamId: t.teamId, pow: 1 + (i % 4) * 2, spe: 9 - (i % 3), men: 2 + (i % 5), soc: 4, ambition: 1 + (i % 9) })),
    seasonState: {},
  } as unknown as GameState;

  it("gibt jedem Klub genau ein Bereichsziel und verteilt sie auf alle vier Bereiche", () => {
    const stand = berechneStartZiele(gs);
    const bereiche = Object.values(stand.teams).map((t) => t.bereich);
    expect(bereiche).toHaveLength(16);
    for (const bereich of START_ZIEL_BEREICHE) expect(bereiche.filter((b) => b === bereich)).toHaveLength(4);
    for (const ziel of Object.values(stand.teams)) {
      expect(ziel.rang).toBeGreaterThanOrEqual(1);
      expect(ziel.rang).toBeLessThanOrEqual(16);
      expect(ziel.bereichRang).toBeGreaterThanOrEqual(3);
      expect(ziel.bereichRang).toBeLessThanOrEqual(10);
    }
  });
});
