import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { potenzialAnzeigeFuer, projiziereAnzeigeRohwerte } from "@/lib/foundation/potenzial-anzeige";

const ATTRIBUTE = ["power", "health", "determination", "stamina", "speed", "dexterity", "awareness", "intelligence", "will", "charisma", "spirit", "torment"];
const alle = (wert: number) => Object.fromEntries(ATTRIBUTE.map((a) => [a, wert]));
const spieler = (id: string, wert: number) => ({ id, attributeSheetStats: alle(wert), coreStats: { pow: wert, spe: wert, men: wert, soc: wert } });
const record = (playerId: string, pa: number, decke: number) => ({ playerId, hiddenPotentialScore: pa, hiddenAttributeCeiling: alle(decke), confidence: 0 });

/** Welt mit Schnitten 26 bis 75 (Bester 75 wie in Chris' Spiel) und drei Spielern mit bekannten Werten. */
const welt = () =>
  ({
    season: { id: "s1" },
    seasonState: { seasonId: "s1" },
    players: [...Array.from({ length: 50 }, (_, i) => spieler(`p${i}`, 26 + i)), spieler("jung", 50), spieler("star", 72)],
    playerPotential: [record("jung", 66, 90), record("star", 99, 95)],
  }) as unknown as GameState;

describe("Potenzial-Anzeige auf der Skala der Stärke", () => {
  it("zeigt nie mehr als 100, nie weniger als die Stärke, und 100 erst ab Schnitt 78", () => {
    const gs = welt();
    const star = potenzialAnzeigeFuer(gs, "star")!;
    expect(star.potenzial).toBe(100);
    expect(star.staerke).toBeLessThan(100);
    const jung = potenzialAnzeigeFuer(gs, "jung")!;
    expect(jung.potenzial!).toBeGreaterThanOrEqual(jung.staerke);
    expect(jung.potenzial!).toBeLessThan(100);
  });

  it("lässt eine Scout-Spanne eine Spanne bleiben, mit dem wahren Wert darin", () => {
    const gs = welt();
    const jung = potenzialAnzeigeFuer(gs, "jung")!;
    const spanne = jung.potenzialSpanne(58, 72)!;
    expect(spanne.exakt).toBe(false);
    expect(spanne.von).toBeLessThan(Math.round(jung.potenzial!));
    expect(spanne.bis).toBeGreaterThan(Math.round(jung.potenzial!));
    // auch ganz oben bleibt es eine Spanne
    const oben = potenzialAnzeigeFuer(gs, "star")!.potenzialSpanne(92, 99)!;
    expect(oben.bis).toBe(100);
    expect(oben.von).toBeLessThanOrEqual(98);
  });

  it("zeigt bei vollem Wissen dieselbe Zahl wie das Profil", () => {
    const jung = potenzialAnzeigeFuer(welt(), "jung")!;
    expect(jung.potenzialSpanne(66, 66)).toEqual({ von: Math.round(jung.potenzial!), bis: Math.round(jung.potenzial!), exakt: true });
    expect(jung.staerkeSpanne(50, 50).von).toBe(Math.round(jung.staerke));
  });

  it("zeigt ohne Attributbogen (kompakter Spielstand im Browser) dasselbe wie mit", () => {
    const voll = welt();
    const anker = { gemessenIn: "s1", median: 50.5, best: 75, anzahl: 52 };
    (voll.seasonState as { staerkeAnker?: unknown }).staerkeAnker = anker;
    const karte = projiziereAnzeigeRohwerte(voll);
    const kompakt = {
      ...voll,
      players: voll.players.map((p) => ({ ...p, attributeSheetStats: undefined })),
      seasonState: { ...voll.seasonState, foundationPotenzialAnzeige: karte },
    } as GameState;
    for (const id of ["jung", "star"]) {
      const a = potenzialAnzeigeFuer(voll, id)!;
      const b = potenzialAnzeigeFuer(kompakt, id)!;
      expect(b.staerke).toBeCloseTo(a.staerke, 2);
      expect(b.potenzial!).toBeCloseTo(a.potenzial!, 2);
    }
    // erneutes Kompaktieren verliert nichts
    expect(projiziereAnzeigeRohwerte(kompakt)).toEqual(karte);
  });
});
