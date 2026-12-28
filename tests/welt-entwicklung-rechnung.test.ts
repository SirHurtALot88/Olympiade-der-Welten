import { describe, expect, it } from "vitest";
import { auslandsEinsatzQuoten, POOL_ENTFALTUNG_ANTEIL } from "@/lib/schatten/welt-entwicklung-rechnung";
import { entwickleNichtGefuehrteSpieler } from "@/lib/schatten/schatten-spielstand";
import { einsatzFaktor, einsatzQuote } from "@/lib/training/entwicklung-alter";
import type { GameState } from "@/lib/data/olyDataTypes";

const ATTR = ["power", "speed", "stamina", "health", "dexterity", "torment", "spirit", "awareness", "charisma", "intelligence", "will", "determination"] as const;

function spieler(id: string, wert: number) {
  return { id, name: id, className: "Hero", attributeSheetStats: Object.fromEntries(ATTR.map((a) => [a, wert])), disciplineRatings: {} };
}

function lebenslauf(playerId: string, alterBasis: number, entwicklung = "normal") {
  return { playerId, alterBasis, basisSaison: 1, entwicklung, verlauf: "regel", abbauStart: 30, abbauTempo: 0.1, karriereEnde: 38, leben: 1 };
}

/** Spielstand: ein junges Talent im Ausland, ein junges Talent im freien Pool, ein alter Spieler im Ausland, ein Kader-Spieler. */
function spielstand(extra: Record<string, unknown> = {}, regel: "alt" | "neu" = "neu"): GameState {
  const st = (format: string) => ({ seasonId: "season-1", wechsel: [{ ab: null, format }] });
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", totalMatchdays: 10, matchdayIds: [] },
    seasonState: { seasonId: "season-1", matchdayResults: [], weltEntwicklung: st(regel), alterRegel: st("neu"), entfaltungEinsatz: st("neu"), entwicklungsRegel: { seasonId: "season-1", regel: "neu7" } },
    players: [spieler("a-jung", 40), spieler("p-jung", 40), spieler("a-alt", 70), spieler("k", 50)],
    rosters: [{ teamId: "t1", playerId: "k" }],
    teams: [],
    playerLifecycle: [lebenslauf("a-jung", 19), lebenslauf("p-jung", 19), lebenslauf("a-alt", 35), lebenslauf("k", 25)],
    disciplines: [],
    playerPotential: ["a-jung", "p-jung", "a-alt", "k"].map((playerId) => ({ playerId, potentialBand: "high", hiddenPotentialScore: 85, hiddenAttributeCeiling: Object.fromEntries(ATTR.map((a) => [a, 90])), confidence: 1, source: "generated" })),
    schattenWelt: { version: 1, angelegtNach: 0, letzterAbschluss: 0, teams: [{ id: "AUR-1-01", k: "AUR", liga: 1, kasse: 0, spieler: [{ p: "a-jung", g: 1, e: 3 }, { p: "a-alt", g: 1, e: 3 }] }], verlauf: [], ...extra },
  } as unknown as GameState;
}

const summe = (gs: GameState, id: string) => Object.values(gs.players.find((p) => p.id === id)!.attributeSheetStats as Record<string, number>).reduce((a, b) => a + b, 0);

describe("welt-entwicklung: Spieler ohne Kader", () => {
  it("Alterskurve: junge wachsen, alte bauen ab, der Kader bleibt unberuehrt", () => {
    const gs = spielstand();
    const e = entwickleNichtGefuehrteSpieler(gs);
    expect(summe(e.gameState, "a-jung")).toBeGreaterThan(summe(gs, "a-jung"));
    expect(summe(e.gameState, "a-alt")).toBeLessThan(summe(gs, "a-alt"));
    expect(summe(e.gameState, "k")).toBe(summe(gs, "k"));
    expect(e.ids).not.toContain("k");
  });

  it("freier Pool waechst langsamer als das Ausland (2/3 der Entfaltung)", () => {
    const gs = spielstand();
    const e = entwickleNichtGefuehrteSpieler(gs);
    const ausland = summe(e.gameState, "a-jung") - summe(gs, "a-jung");
    const pool = summe(e.gameState, "p-jung") - summe(gs, "p-jung");
    expect(pool).toBeGreaterThan(0);
    expect(pool).toBeLessThan(ausland);
    // nahe 2/3 (die weiche Bremse der Stufe neu7 zieht grosse Zuwaechse leicht zusammen, Rundung auf zwei Stellen)
    expect(pool / ausland).toBeGreaterThan(POOL_ENTFALTUNG_ANTEIL - 0.1);
    expect(pool / ausland).toBeLessThan(POOL_ENTFALTUNG_ANTEIL + 0.15);
  });

  it("Einsatz: ein Auslandsspieler mit vielen Einsaetzen waechst schneller als einer ohne", () => {
    const viel = spielstand({ wertung: { version: 1, saison: 1, bisSpieltag: 20, tabelle: [], duelle: [], spieler: [["a-jung", 100, 20, 9]] } });
    const keiner = spielstand({ wertung: { version: 1, saison: 1, bisSpieltag: 20, tabelle: [], duelle: [], spieler: [["a-jung", 0, 0, 0]] } });
    const mitViel = entwickleNichtGefuehrteSpieler(viel).gameState;
    const mitKeiner = entwickleNichtGefuehrteSpieler(keiner).gameState;
    expect(summe(mitViel, "a-jung")).toBeGreaterThan(summe(mitKeiner, "a-jung"));
    expect(einsatzFaktor(einsatzQuote(20, 20))).toBeGreaterThan(einsatzFaktor(einsatzQuote(0, 20)));
  });

  it("Einsatzquoten kommen nur aus der Wertung dieser Saison", () => {
    const welt = (saison: number) => ({ ...spielstand(), schattenWelt: { ...(spielstand().schattenWelt as object), wertung: { version: 1, saison, bisSpieltag: 10, tabelle: [], duelle: [], spieler: [["x", 1, 5, 1]] } } }) as unknown as GameState;
    expect(auslandsEinsatzQuoten(welt(1)).has("x")).toBe(true);
    expect(auslandsEinsatzQuoten(welt(2)).size).toBe(0);
  });

  it("auslandEntwicklung: nur die Auslandsklubs werden an die Kader angeglichen, Pool und Kader bleiben gleich", () => {
    const rechne = (format: "alt" | "neu") => {
      const gs = spielstand();
      const st = { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" };
      Object.assign(gs.seasonState, { entwicklungsRegel: { seasonId: "season-1", regel: "neu8" }, wachstumsBremse: st, wachstumsFormel: st, auslandEntwicklung: { seasonId: "season-1", wechsel: [{ ab: null, format }] } });
      return { vorher: gs, nachher: entwickleNichtGefuehrteSpieler(gs).gameState };
    };
    const alt = rechne("alt");
    const neu = rechne("neu");
    for (const id of ["a-jung", "a-alt"]) expect(summe(neu.nachher, id)).toBeLessThan(summe(alt.nachher, id));
    expect(summe(neu.nachher, "a-jung")).toBeGreaterThan(summe(neu.vorher, "a-jung"));
    for (const id of ["p-jung", "k"]) expect(summe(neu.nachher, id)).toBe(summe(alt.nachher, id));
  });
});
