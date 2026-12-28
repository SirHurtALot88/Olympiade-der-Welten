import { describe, expect, it } from "vitest";

import { computeCompositeSellScore } from "@/lib/ai/ai-composite-sell-score";
import type { GameState } from "@/lib/data/olyDataTypes";
import {
  abschiedsZeile,
  freundschaftStandZeilen,
  staffelSumme,
  verkaufTrifft,
} from "@/lib/morale/freundschaft-moral";
import { assessPlayerMorale } from "@/lib/morale/player-morale-service";
import { MENSCHEN_TEILE } from "@/lib/resolve/menschen-regel";
import { verkaeuferPreis } from "@/lib/market/angebot-preis";

const eintrag = (laufend: number) => ({ laufend, narbe: 0, gemeinsam: 3 });

function verkauf(playerId: string, matchdayId = "matchday-2", seasonId = "season-1", extra: object = {}) {
  return { id: `h-${playerId}-${matchdayId}`, playerId, seasonId, matchdayId, transferType: "sell", fromTeamId: "t1", toTeamId: null, fee: 10, happenedAt: "2026-01-02", ...extra };
}

/** Kader t1: ich, Freund, Bund, Rivale, Fremder. */
function spielstand(opt: { teile?: string[]; verkauft?: string[]; spieltag?: number; history?: object[]; seasonId?: string } = {}): GameState {
  const teile = opt.teile ?? ["beziehungen", "freundschaft-moral"];
  const seasonId = opt.seasonId ?? "season-1";
  const ids = ["ich", "freund", "bund", "rivale", "fremd"];
  const verkauft = opt.verkauft ?? [];
  return {
    season: { id: seasonId, matchdayIds: Array.from({ length: 10 }, (_, i) => `matchday-${i + 1}`) },
    matchdayState: { matchdayId: `matchday-${opt.spieltag ?? 2}` },
    players: ids.map((id) => ({ id, name: id.toUpperCase(), traitsPositive: [], traitsNegative: [], subclasses: [], race: "Human", className: "Hero", alignment: "N", gender: "m", coreStats: {}, disciplineRatings: {}, rating: 50, marketValue: 20 })),
    rosters: ids.filter((id) => !verkauft.includes(id)).map((id) => ({ id: `r-${id}`, teamId: "t1", playerId: id, salary: 5, contractLength: 2, purchasePrice: 20, joinedSeasonId: "season-1" })),
    teams: [{ teamId: "t1", shortCode: "T1", name: "T1", cash: 50 }],
    teamIdentities: [],
    disciplines: [],
    transferHistory: opt.history ?? verkauft.map((id) => verkauf(id)),
    seasonState: {
      seasonId,
      menschenRegel: { seasonId, wechsel: [{ ab: null, format: "neu" }], ursprung: "neu", teile },
      spielerBeziehungenRegel: { seasonId, wechsel: [{ ab: null, format: "neu" }] },
      spielerBeziehungen: { version: 1, von: { ich: { freund: eintrag(35), bund: eintrag(70), rivale: eintrag(-40) }, freund: { ich: eintrag(35) } } },
      matchdayResults: [],
      playerDisciplinePerformances: [],
      disciplineResults: [],
      standings: {},
    },
  } as unknown as GameState;
}

describe("Freundschaft wirkt auf die Moral (M5)", () => {
  it("neue Spiele bekommen den Teil", () => {
    expect(MENSCHEN_TEILE).toContain("freundschaft-moral");
  });

  it("je weiterer zaehlt weniger: voll, halb, Viertel, ohne Deckel", () => {
    expect(staffelSumme([1, 2, 1, 1])).toBe(2 + 0.5 + 0.25 + 0.25);
    expect(staffelSumme([])).toBe(0);
  });

  it("Freunde und Rivalen im Kader stehen mit Namen da", () => {
    expect(freundschaftStandZeilen(spielstand(), "ich", "t1").map((z) => [z.label, z.valueDelta])).toEqual([
      ["Freunde im Kader: BUND, FREUND", 2.5],
      ["Rivalen im Kader: RIVALE", -1],
    ]);
  });

  it("ohne Teil passiert nichts", () => {
    const ohne = spielstand({ teile: ["beziehungen"], verkauft: ["bund"] });
    expect(freundschaftStandZeilen(ohne, "ich", "t1")).toEqual([]);
    expect(abschiedsZeile(ohne, "ich", "t1")).toBeNull();
    expect(verkaufTrifft(spielstand({ teile: ["beziehungen"] }), "bund", "t1")).toEqual([]);
  });

  it("Vorschau: Freund -3, Bund -6, nur wer ihn als Freund sieht", () => {
    expect(verkaufTrifft(spielstand(), "bund", "t1")).toEqual([{ playerId: "ich", name: "ICH", stufe: "bund", punkte: -6 }]);
    expect(verkaufTrifft(spielstand(), "freund", "t1")).toEqual([{ playerId: "ich", name: "ICH", stufe: "freund", punkte: -3 }]);
    expect(verkaufTrifft(spielstand(), "rivale", "t1")).toEqual([]);
  });

  it("die Vorschau rechnet laufende Abschiede mit (zweiter Abschied zaehlt halb) und stimmt mit der Buchung", () => {
    const danach = spielstand({ verkauft: ["bund"] });
    expect(verkaufTrifft(danach, "freund", "t1")[0]!.punkte).toBe(-1.5);
    expect(abschiedsZeile(spielstand({ verkauft: ["bund", "freund"] }), "ich", "t1")!.valueDelta).toBe(-7.5);
  });

  it("jeder Verkauf zaehlt genau einmal, auch mit zwei Protokollzeilen, und klingt ueber 8 Spieltage aus", () => {
    const zwei = [verkauf("bund"), { ...verkauf("bund"), id: "kauf", transferType: "buy", toTeamId: "t2" }];
    expect(abschiedsZeile(spielstand({ verkauft: ["bund"], history: zwei }), "ich", "t1")).toMatchObject({ label: "Abschied von BUND", valueDelta: -6 });
    expect(abschiedsZeile(spielstand({ verkauft: ["bund"], spieltag: 6 }), "ich", "t1")!.valueDelta).toBe(-3);
    expect(abschiedsZeile(spielstand({ verkauft: ["bund"], spieltag: 10 }), "ich", "t1")).toBeNull();
  });

  it("Wegschicken zaehlt voll (auch Aufloesung), Vertragsende halb", () => {
    const zeile = (extra: object) => abschiedsZeile(spielstand({ verkauft: ["bund"], history: [verkauf("bund", "matchday-2", "season-1", extra)] }), "ich", "t1")!.valueDelta;
    expect(zeile({ aufloesung: true })).toBe(-6);
    expect(zeile({ transferType: "contract_exit", source: "contract_dissolution_accepted", phase: "contract_dissolution" })).toBe(-6);
    expect(zeile({ transferType: "contract_exit", source: "ai_contract_expiry", phase: "contract_renewal" })).toBe(-3);
    expect(zeile({ transferType: "contract_exit", source: "manual_player_release", phase: "contract_renewal" })).toBe(-3);
    expect(zeile({ transferType: "contract_exit", source: "vorvertrag", phase: "season_end_management" })).toBe(-3);
  });

  it("Karriereende zaehlt halb, am Saisonende und in der neuen Saison", () => {
    const mitEnde = (opt: Parameters<typeof spielstand>[0]) => {
      const gs = spielstand({ verkauft: ["bund"], history: [], ...opt });
      const ereignis = { eventId: "k", seasonId: "season-1", teamId: "t1", playerId: "bund", decisionReason: "karriere_ende", timestamp: "2026-01-02" };
      return { ...gs, seasonState: { ...gs.seasonState, contractEvents: [ereignis] } } as GameState;
    };
    expect(abschiedsZeile(mitEnde({ spieltag: 10 }), "ich", "t1")!.valueDelta).toBe(-3);
    expect(abschiedsZeile(mitEnde({ seasonId: "season-2", spieltag: 1 }), "ich", "t1")!.valueDelta).toBe(-3);
    expect(abschiedsZeile(mitEnde({ seasonId: "season-3", spieltag: 1 }), "ich", "t1")).toBeNull();
  });

  it("die Forderung an Kaeufer steigt, wenn der Verkauf im Kader weh tut", () => {
    // Ohne FORDERUNGS_GRENZE: hier zaehlt nur der Freundschafts-Aufschlag, er laege sonst schon an der Obergrenze.
    const ohneGrenze = (gs: GameState) => ({ ...gs, seasonState: { ...gs.seasonState, forderungsGrenze: { seasonId: gs.season.id, wechsel: [{ ab: null, format: "alt" as const }] } } });
    const preis = (teile: string[], id: string) => verkaeuferPreis(ohneGrenze(spielstand({ teile })), "t1", id, null, null, null, true, true);
    const ohne = preis(["beziehungen"], "bund");
    const mit = preis(["beziehungen", "freundschaft-moral"], "bund");
    if (!ohne.ok || !mit.ok) throw new Error(`kein Preis: ${JSON.stringify([ohne, mit])}`);
    expect(mit.richtpreis).toBeCloseTo(Math.round(ohne.richtpreis * (1 + 0.2 * (6 / 15)) * 100) / 100, 5);
    expect(preis(["beziehungen", "freundschaft-moral"], "rivale")).toEqual(preis(["beziehungen"], "rivale"));
  });

  it("Rueckholung und spaeter Dazugekommene zaehlen nicht", () => {
    expect(abschiedsZeile(spielstand({ history: [verkauf("bund")] }), "ich", "t1")).toBeNull();
    const spaeter = [verkauf("bund"), verkauf("ich", "matchday-2", "season-1", { transferType: "buy", fromTeamId: null, toTeamId: "t1", happenedAt: "2026-01-03" })];
    expect(abschiedsZeile(spielstand({ verkauft: ["bund"], history: spaeter }), "ich", "t1")).toBeNull();
  });

  it("Verkauf im Fenster zum Saisonwechsel wirkt in der neuen Saison nach", () => {
    const history = [verkauf("bund", "matchday-10", "season-1")];
    expect(abschiedsZeile(spielstand({ verkauft: ["bund"], history, seasonId: "season-2", spieltag: 1 }), "ich", "t1")!.valueDelta).toBe(-6);
    const mitte = [verkauf("bund", "matchday-5", "season-1")];
    expect(abschiedsZeile(spielstand({ verkauft: ["bund"], history: mitte, seasonId: "season-2", spieltag: 1 }), "ich", "t1")).toBeNull();
  });

  it("die Moral faellt sofort um die volle Zahl und wird beim naechsten Mal nicht doppelt abgezogen", () => {
    const vorher = spielstand();
    const gespeichert = assessPlayerMorale({ gameState: vorher, playerId: "ich", teamId: "t1" })!;
    const zeile = { playerId: "ich", teamId: "t1", morale: gespeichert.morale, lastUpdatedSeasonId: "season-1", reasons: gespeichert.reasons, visibleMood: gespeichert.visibleMood, contractIntent: gespeichert.contractIntent };
    const danach = spielstand({ verkauft: ["freund"] });
    const ohneVerkauf = assessPlayerMorale({ gameState: { ...danach, transferHistory: [], playerMoraleState: [zeile] } as GameState, playerId: "ich", teamId: "t1" })!;
    const mit = assessPlayerMorale({ gameState: { ...danach, playerMoraleState: [zeile] } as GameState, playerId: "ich", teamId: "t1" })!;
    expect(mit.morale).toBeCloseTo(ohneVerkauf.morale - 3, 5);
    expect(mit.abschiedPunkte).toBe(-3);
    expect(mit.reasons[0]).toMatchObject({ label: "Abschied von FREUND", valueDelta: -3 });
    const zweite = assessPlayerMorale({
      gameState: { ...danach, playerMoraleState: [{ ...zeile, morale: mit.morale, reasons: mit.reasons, abschiedPunkte: mit.abschiedPunkte }] } as GameState,
      playerId: "ich",
      teamId: "t1",
    })!;
    // Zweite Fortschreibung am selben Spieltag: der alte Aufschlag wird abgezogen und neu gesetzt, nicht gestapelt.
    expect(zweite.morale).toBeGreaterThan(mit.morale - 1.5);
    expect(zweite.reasons.filter((r) => r.reasonId === "abschied_freund")).toHaveLength(1);
  });

  it("die KI behaelt einen Spieler mit Freunden eher", () => {
    const wert = (gameState: GameState, playerId: string) =>
      computeCompositeSellScore({
        teamId: "t1",
        team: gameState.teams[0]!,
        identity: null,
        player: gameState.players.find((p) => p.id === playerId)!,
        roster: gameState.rosters.find((r) => r.playerId === playerId)!,
        gameState,
        expectedSellValue: 30,
        marketValue: 30,
        salary: 5,
        teamCash: 50,
        teamSalaryTotal: 25,
        cashPressureScore: 0.2,
      });
    const mit = wert(spielstand(), "bund");
    const ohne = wert(spielstand({ teile: ["beziehungen"] }), "bund");
    expect(mit.components.freundschaftKeep).toBeLessThan(0);
    expect(ohne.components.freundschaftKeep).toBe(0);
    expect(mit.total).toBeLessThan(ohne.total);
    expect(wert(spielstand(), "fremd").components.freundschaftKeep).toBe(0);
  });
});
