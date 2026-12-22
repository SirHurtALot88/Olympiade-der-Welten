/**
 * FESTE VERKÄUFE (22.12.): angenommene Angebote laufen erst nach den Vormerkungen. Eine Einigung, die auf so einen Verkauf wartet,
 * bleibt im ersten Durchgang liegen und wird danach gebucht; platzt sie dann, steht das im Postfach.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const kauf = vi.fn();
vi.mock("@/lib/market/transfermarkt-local-service", () => ({ executeLocalTransfermarktBuy: (...args: unknown[]) => kauf(...args) }));

vi.mock("@/lib/market/transfermarkt-expected-sell-value", () => ({ buildExpectedSellValueForRosterEntry: () => ({ expectedSellValue: 5, buyoutCost: 0 }) }));

import { vormerkUebersicht } from "@/lib/market/vormerk-liste";
import { buildZusageGeplatztMeldungen } from "@/lib/foundation/inbox-neue-meldungen";
import { fuehreKaufVormerkungenAus } from "@/lib/market/kauf-vormerkung";
import { kaderMitZusagen } from "@/lib/market/kauf-zusage";
import { standMitFestenVerkaeufen } from "@/lib/market/feste-verkaeufe";
import type { GameState } from "@/lib/data/olyDataTypes";

const MD = Array.from({ length: 10 }, (_, i) => `matchday-${i + 1}`);

function stand(): GameState {
  return {
    season: { id: "season-2", currentMatchday: 10, matchdayIds: MD },
    matchdayState: { matchdayId: MD[9], status: "resolved" },
    gamePhase: "transfer_buy_phase",
    scenarioMeta: { gameMode: "battle" },
    seasonState: {
      seasonId: "season-2",
      matchdayResults: [],
      transferMitte: { seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }] },
      transferWechsel: { seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }] },
      angebote: [{ id: "a1", seasonId: "season-2", kaeuferTeamId: "B", verkaeuferTeamId: "A", playerId: "p-weg", activePlayerId: "r1", betrag: 10, status: "angenommen" }],
      verkaufVormerkungen: [],
      kaufVormerkungen: [{ id: "k1", teamId: "A", playerId: "p-neu", seasonId: "season-2", zusage: { abloese: 8, gehalt: 2, jahresGehaelter: [2], laufzeit: 1, form: "balanced", klausel: 0, handgeld: null } }],
    },
    teams: [{ teamId: "A", name: "Alpha", cash: 1 }, { teamId: "B", name: "Beta", cash: 50 }],
    rosters: [{ id: "r1", teamId: "A", playerId: "p-weg", contractLength: 2, salary: 2 }],
    players: [{ id: "p-weg", name: "Weg", marketValue: 10, salary: 2, attributes: {} }, { id: "p-neu", name: "Neu", marketValue: 8, salary: 2, attributes: {} }],
    transferHistory: [],
    teamIdentities: [],
    logs: [],
  } as unknown as GameState;
}

function persistenz(anfang: GameState) {
  let gameState = anfang;
  return {
    stand: () => gameState,
    persistence: {
      getSaveById: () => ({ saveId: "s", status: "active", gameState }),
      saveSingleplayerState: (_id: string, neu: GameState) => {
        gameState = neu;
      },
    } as never,
  };
}

beforeEach(() => kauf.mockReset());

describe("feste Verkäufe im Fenster", () => {
  it("lässt eine wartende Einigung liegen und bucht sie im zweiten Durchgang", () => {
    const p = persistenz(stand());
    expect(fuehreKaufVormerkungenAus({ saveId: "s", persistence: p.persistence, durchgang: "vor_angeboten" })).toEqual([]);
    expect(kauf).not.toHaveBeenCalled();
    expect(p.stand().seasonState.kaufVormerkungen).toHaveLength(1);

    kauf.mockReturnValue({ activePlayerCreated: true, purchasePrice: 8 });
    const [ergebnis] = fuehreKaufVormerkungenAus({ saveId: "s", persistence: p.persistence, durchgang: "nach_angeboten" });
    expect(ergebnis?.ergebnis).toBe("gekauft");
    expect(p.stand().seasonState.kaufVormerkungen).toHaveLength(0);
  });

  it("meldet eine geplatzte Einigung im Postfach des Teams", () => {
    const p = persistenz(stand());
    kauf.mockReturnValue({ activePlayerCreated: false, blockingReasons: ["insufficient_cash"] });
    fuehreKaufVormerkungenAus({ saveId: "s", persistence: p.persistence, durchgang: "nach_angeboten" });
    const meldungen = (teamId: string) =>
      buildZusageGeplatztMeldungen({ saveId: "s", gameState: p.stand(), team: { teamId } as never, createdAt: "2026-12-22T00:00:00Z" } as never);
    expect(meldungen("A")).toHaveLength(1);
    expect(meldungen("A")[0]?.description).toContain("Neu");
    expect(meldungen("B")).toHaveLength(0);
  });

  it("zählt den Platz eines vorgemerkten Verkaufs nur einmal", () => {
    const vorher = stand();
    vorher.seasonState.angebote = [];
    vorher.seasonState.verkaufVormerkungen = [{ id: "v1", teamId: "A", playerId: "p-weg", seasonId: "season-2" }] as never;
    const { gameState, verkaeufe } = standMitFestenVerkaeufen(vorher, "A");
    expect(verkaeufe).toHaveLength(1);
    expect(kaderMitZusagen(gameState, "A", 1 - verkaeufe.length, "x", true)).toBe(1);
  });
});

describe("Reiter „Zugesagt“", () => {
  it("führt den angenommenen Verkauf mit Klub und Betrag, trennt den Vermittler-Auftrag und rechnet oben mit", () => {
    const gs = stand();
    gs.seasonState.transferImmer = { seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }] } as never;
    gs.rosters.push({ id: "r2", teamId: "A", playerId: "p-sucht", contractLength: 2, salary: 1 } as never);
    gs.players.push({ id: "p-sucht", name: "Sucht", marketValue: 5, salary: 1, attributes: {} } as never);
    gs.seasonState.verkaufVormerkungen = [{ id: "v2", teamId: "A", playerId: "p-sucht", activePlayerId: "r2", seasonId: "season-2", vermittler: { mwFix: 5 } }] as never;
    const liste = vormerkUebersicht(gs, "A");
    const zeile = (playerId: string) => liste.zeilen.find((z) => z.playerId === playerId);
    expect(zeile("p-weg")).toMatchObject({ gruppe: "zugesagt", art: "verkauf", klub: "an Beta", betrag: 10, ohneStorno: true });
    expect(zeile("p-sucht")?.gruppe).toBe("ohne_kaeufer");
    expect(zeile("p-neu")).toMatchObject({ gruppe: "zugesagt", betrag: -8 });
    expect(liste).toMatchObject({ kasse: 1, festVerkauft: 10, festGekauft: 8 });
    expect(liste.frei).toBe(Math.max(0, 1 + 10 - liste.reserviert));
  });
});
