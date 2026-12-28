import { describe, expect, it } from "vitest";
import { begrenzeForderung, forderungsObergrenze } from "@/lib/market/forderungs-obergrenze";
import { preisMitAufschlagNormal, WICHTIGKEIT } from "@/lib/market/spieler-wichtigkeit";
import type { GameState } from "@/lib/data/olyDataTypes";

const stand = (regel: "alt" | "neu") =>
  ({ scenarioMeta: { gameMode: "battle" }, season: { id: "season-1" }, matchdayState: { matchdayId: "season-1-matchday-1" }, seasonState: { forderungsGrenze: { seasonId: "season-1", wechsel: [{ ab: null, format: regel }] } } }) as unknown as GameState;

describe("Obergrenze der Forderung (Chris 28.12.)", () => {
  it("zweifach bis 25 C, gleitet bis 50 C auf 1,6", () => {
    expect(forderungsObergrenze(10)).toBe(20);
    expect(forderungsObergrenze(25)).toBe(50);
    expect(forderungsObergrenze(37.5)).toBe(67.5);
    expect(forderungsObergrenze(50)).toBe(80);
    expect(forderungsObergrenze(100)).toBe(160);
  });

  it("steigt mit dem Marktwert immer", () => {
    for (let mw = 1; mw < 120; mw += 0.5) expect(forderungsObergrenze(mw + 0.5)).toBeGreaterThan(forderungsObergrenze(mw));
  });

  it("Leistungsträger: 1,9 im letzten Vertragsjahr, rund 1,6 im Winter", () => {
    const w = { stufe: "leistungstraeger" as const, faktor: WICHTIGKEIT.faktorNormal.leistungstraeger };
    const letztes = preisMitAufschlagNormal(7.5, 10, w, 10, 0.75);
    const winter = preisMitAufschlagNormal(6.5, 10, w, 10, 0.65);
    expect(letztes).toBeGreaterThan(18);
    expect(letztes).toBeLessThanOrEqual(19);
    expect(winter).toBeGreaterThan(15.5);
    expect(winter).toBeLessThanOrEqual(16.5);
  });

  it("begrenzt nur mit dem Stempel", () => {
    expect(begrenzeForderung(stand("neu"), 30, 10)).toBe(20);
    expect(begrenzeForderung(stand("alt"), 30, 10)).toBe(30);
    expect(begrenzeForderung(stand("neu"), 30, 0)).toBe(30);
  });
});
