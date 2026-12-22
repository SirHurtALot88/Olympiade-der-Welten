/**
 * Spielervermittler: die Klubs pruefen mit dem Vermittlerpreis, nicht mit dem vollen Richtpreis (22.12.).
 * Vorher fiel jeder Klub heraus, der die volle Abloese nicht zahlen konnte, und fuer starke Spieler hiess es „kein Team“.
 */
import { describe, expect, it } from "vitest";
import { vermittlerKaeufer } from "@/lib/ai/kaeufer-gebot";
import { istKiTeam } from "@/lib/ai/ki-merkliste";
import type { GameState } from "@/lib/data/olyDataTypes";
import { createFreshSeasonOneGameState } from "@/lib/game-state/singleplayer-state";
import { abloeseFuer } from "@/lib/market/abloese-modell";

/** Ein KI-Klub mit elf guenstigen Spielern kann einen starken Spieler kaufen, dessen volle Abloese ueber seiner Kasse liegt. */
function spielstand(kasse: (preis: { mw: number; richtpreis: number }) => number) {
  const basis = createFreshSeasonOneGameState();
  const [kaeufer, verkaeufer] = basis.teams.filter((t) => istKiTeam(basis, t.teamId)).map((t) => t.teamId);
  const nachWert = [...basis.players].filter((p) => p.marketValue > 0).sort((a, b) => a.marketValue - b.marketValue || (a.id < b.id ? -1 : 1));
  const eigene = nachWert.slice(0, 11);
  const seine = nachWert.slice(-14);
  const platz = (teamId: string) => (p: (typeof nachWert)[number]) => ({ id: `r-${p.id}`, teamId, playerId: p.id, salary: 1, upkeep: 0, contractLength: 4, purchasePrice: p.marketValue, currentValue: p.marketValue });
  const rosters = [...eigene.map(platz(kaeufer!)), ...seine.map(platz(verkaeufer!))] as unknown as GameState["rosters"];
  const star = seine[seine.length - 3]!;
  const roh = { ...basis, rosters } as GameState;
  const richtpreis = abloeseFuer(roh, star, roh.rosters.find((r) => r.playerId === star.id)!, { ohneStempel: true })!.richtpreis;
  const gs = { ...roh, teams: roh.teams.map((t) => ({ ...t, cash: t.teamId === kaeufer ? kasse({ mw: star.marketValue, richtpreis }) : 0 })) } as GameState;
  return { gs, kaeufer: kaeufer!, star, richtpreis };
}

describe("Vermittler: die Klubs rechnen mit dem Vermittlerpreis", () => {
  it("wer die volle Abloese nicht zahlen kann, den Vermittlerpreis aber schon, bietet", () => {
    const { gs, kaeufer, star, richtpreis } = spielstand(({ mw, richtpreis }) => Math.min(richtpreis * 0.95, mw * 0.95));
    const preisMin = star.marketValue * 0.3;
    expect(gs.teams.find((t) => t.teamId === kaeufer)!.cash).toBeLessThan(richtpreis);
    const treffer = vermittlerKaeufer(gs, [{ playerId: star.id, preisMin }]).get(star.id) ?? [];
    expect(treffer.map((k) => k.teamId)).toContain(kaeufer);
    for (const k of treffer) expect(k.zb).toBeGreaterThanOrEqual(preisMin - 0.01);
  });

  it("ohne Geld fuer den Vermittlerpreis bietet keiner", () => {
    const { gs, star } = spielstand(() => 0);
    expect(vermittlerKaeufer(gs, [{ playerId: star.id, preisMin: star.marketValue * 0.55 }]).get(star.id) ?? []).toEqual([]);
  });
});
