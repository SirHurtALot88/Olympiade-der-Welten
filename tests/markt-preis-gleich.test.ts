import { describe, expect, it } from "vitest";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { deckeleVerkaufAnMarkt, deckeleVerkaufspreis, marktPreisGleichAktivFuer } from "@/lib/market/markt-preis-gleich";

function spielstand(format: "alt" | "neu" | null): GameState {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2"] },
    seasonState: {
      seasonId: "season-1",
      ...(format ? { marktPreisGleich: { seasonId: "season-1", wechsel: [{ ab: null, format }] } } : {}),
    },
    matchdayState: { matchdayId: "md-1" },
  } as unknown as GameState;
}

const spieler = { id: "p1", marketValue: 20, displayMarketValue: 20 } as unknown as Player;
const roh = { saleFactor: 1.4, salePrice: 28, baseMarketValue: 20 };

describe("markt-preis-gleich: Verkauf an den Markt höchstens Kaufpreis desselben Spielers", () => {
  it("Kern: begrenzt nur nach oben, nie nach unten", () => {
    expect(deckeleVerkaufspreis(28, 20)).toBe(20);
    expect(deckeleVerkaufspreis(15, 20)).toBe(15);
    expect(deckeleVerkaufspreis(15, null)).toBe(15);
    expect(deckeleVerkaufspreis(null, 20)).toBeNull();
  });

  it("neue Regel: Preis 28 bei MW 20 wird 20, Faktor 1,0", () => {
    const gs = spielstand("neu");
    expect(marktPreisGleichAktivFuer(gs)).toBe(true);
    const r = deckeleVerkaufAnMarkt(gs, roh, spieler);
    expect(r.salePrice).toBe(20);
    expect(r.saleFactor).toBe(1);
  });

  it("Rückweg alt: unverändert (dasselbe Objekt)", () => {
    const gs = spielstand("alt");
    expect(marktPreisGleichAktivFuer(gs)).toBe(false);
    expect(deckeleVerkaufAnMarkt(gs, roh, spieler)).toBe(roh);
  });

  it("Abschläge bleiben: Preis unter dem Kaufpreis wird nicht angehoben", () => {
    const r = deckeleVerkaufAnMarkt(spielstand("neu"), { saleFactor: 0.8, salePrice: 16, baseMarketValue: 20 }, spieler);
    expect(r.salePrice).toBe(16);
    expect(r.saleFactor).toBe(0.8);
  });

  it("eingefrorener Saison-MW über dem laufenden MW: Grenze ist der niedrigere (Kaufpreis heute)", () => {
    const billiger = { id: "p2", marketValue: 15, displayMarketValue: 15 } as unknown as Player;
    const r = deckeleVerkaufAnMarkt(spielstand("neu"), { saleFactor: 1.2, salePrice: 24, baseMarketValue: 20 }, billiger);
    expect(r.salePrice).toBe(15);
  });

  it("Kauf und Weiterverkauf am Markt macht keinen Gewinn: Kaufpreis MW, Verkauf höchstens MW", () => {
    const kauf = spieler.marketValue as number;
    const verkauf = deckeleVerkaufAnMarkt(spielstand("neu"), roh, spieler).salePrice as number;
    expect(verkauf - kauf).toBeLessThanOrEqual(0);
  });
});
