import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildPlayerRatingContractRows, mvsBetrag } from "@/lib/foundation/player-rating-contract";
import {
  mvsKurvenPunkte,
  mvsRangGrenzeFuer,
  mvsSkalaFuer,
  mvsSkalaSchalter,
  stempleMvsSkala,
  stempleMvsSkalaNeuesSpiel,
} from "@/lib/resolve/mvs-skala";

const ENV = ["OLY_MVS_SKALA", "NEXT_PUBLIC_OLY_MVS_SKALA"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(gewertet: string[] = [], teams = 40) {
  return {
    scenarioMeta: { gameMode: "battle" },
    teams: Array.from({ length: teams }, (_, i) => ({ teamId: `t${i}` })),
    season: { id: "season-1", matchdayIds: ["md-1", "md-2", "md-3"] },
    seasonState: {
      seasonId: "season-1",
      matchdayResults: gewertet.map((matchdayId) => ({ seasonId: "season-1", matchdayId })),
    },
  } as never;
}

type Stand = { seasonState: Record<string, unknown> };

describe("mvs-skala: Kurve, Stempel und Rueckweg", () => {
  beforeEach(() => {
    for (const n of ENV) {
      gemerkt[n] = process.env[n];
      delete process.env[n];
    }
  });
  afterEach(() => {
    for (const n of ENV) {
      if (gemerkt[n] === undefined) delete process.env[n];
      else process.env[n] = gemerkt[n];
    }
  });

  it("Kurve: Platz 1 = 20, Platz 50 = 0,5, streng fallend und abflachend, danach 0", () => {
    expect(mvsKurvenPunkte(1)).toBe(20);
    expect(mvsKurvenPunkte(50)).toBeCloseTo(0.5, 10);
    expect(mvsKurvenPunkte(51)).toBe(0);
    expect(mvsKurvenPunkte(0)).toBe(0);
    expect(mvsKurvenPunkte(null)).toBe(0);
    const werte = Array.from({ length: 50 }, (_, i) => mvsKurvenPunkte(i + 1));
    for (let i = 1; i < 50; i += 1) expect(werte[i]).toBeLessThan(werte[i - 1]!);
    for (let i = 2; i < 50; i += 1) expect(werte[i - 1]! - werte[i]!).toBeLessThan(werte[i - 2]! - werte[i - 1]!);
    expect(mvsKurvenPunkte(3)).toBeCloseTo(17.2, 1);
    expect(mvsKurvenPunkte(10)).toBeCloseTo(10.2, 1);
    expect(mvsKurvenPunkte(25)).toBeCloseTo(3.3, 1);
  });

  it("Schalter: leer = neu, alt/aus = alt", () => {
    expect(mvsSkalaSchalter()).toBe("neu");
    process.env.OLY_MVS_SKALA = "alt";
    expect(mvsSkalaSchalter()).toBe("alt");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn, idempotent und beim Laden gehalten", () => {
    const gs = stempleMvsSkalaNeuesSpiel(spielstand()) as unknown as Stand;
    expect(gs.seasonState.mvsSkala).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleMvsSkala(gs as never)).toBe(gs);
  });

  it("laufender Spielstand bleibt alt, auch beim Saisonwechsel", () => {
    const geladen = stempleMvsSkala(spielstand(["md-1"])) as unknown as Stand;
    expect(mvsSkalaFuer(geladen as never, "md-2")).toBe("alt");
    const naechsteSaison = stempleMvsSkala({
      ...(geladen as object),
      season: { id: "season-2", matchdayIds: ["md-1"] },
      seasonState: { ...geladen.seasonState, seasonId: "season-2", matchdayResults: [] },
    } as never) as unknown as Stand;
    expect(mvsSkalaFuer(naechsteSaison as never, "md-1")).toBe("alt");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleMvsSkalaNeuesSpiel(spielstand()) as unknown as Stand;
    process.env.OLY_MVS_SKALA = "alt";
    const mitRueckweg = stempleMvsSkala({
      ...(gs as object),
      seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] },
    } as never);
    expect(mvsSkalaFuer(mitRueckweg as never, "md-1")).toBe("neu");
    expect(mvsSkalaFuer(mitRueckweg as never, "md-2")).toBe("alt");
  });

  it("Rang-Grenzen wachsen nur mit der neuen Skala und der Teamzahl", () => {
    expect(mvsRangGrenzeFuer(stempleMvsSkalaNeuesSpiel(spielstand()), 80)).toBe(100);
    expect(mvsRangGrenzeFuer(stempleMvsSkalaNeuesSpiel(spielstand([], 32)), 80)).toBe(80);
    expect(mvsRangGrenzeFuer(stempleMvsSkala(spielstand(["md-1"])), 80)).toBe(80);
  });
});

describe("mvs-skala: ein MVS, Betrag in alter Höhe", () => {
  const players = ["a", "b"].map((id) => ({ id, name: id, rating: 50, marketValue: 10 }) as never);
  const performances = [
    { playerId: "a", disciplineId: "schach", scoreContribution: 5 },
    { playerId: "b", disciplineId: "schach", scoreContribution: 3 },
  ] as never;

  it("neu: Kurve, Betrag = MVS × Faktor; alt: Tabelle, Betrag = MVS", () => {
    const neu = buildPlayerRatingContractRows({ players, mvsPerformances: performances, mvsSkala: "neu" });
    expect(neu.map((r) => r.mvs)).toEqual([20.5, 19.05]);
    expect(neu.map((r) => mvsBetrag(r))).toEqual([10.04, 9.33]);
    const alt = buildPlayerRatingContractRows({ players, mvsPerformances: performances });
    expect(alt.map((r) => r.mvs)).toEqual([10.5, 8.5]);
    expect(alt.map((r) => mvsBetrag(r))).toEqual([10.5, 8.5]);
  });
});
