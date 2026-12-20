/**
 * KI VORMERKT WIE DER SPIELER (Chris 19.12., Stempel `kiVormerken`): die KI-Teams merken freie Wunschziele in derselben Liste vor wie der Mensch;
 * Drosselung, Budget, Rueckweg, Menschen-Eintraege bleiben, und im Fenster entscheidet bei Konflikten das Hoechstgebot.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

const kaufMock = vi.hoisted(() => ({ staat: null as null | { gameState: Record<string, unknown> } }));
vi.mock("@/lib/market/transfermarkt-local-service", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  executeLocalTransfermarktBuy: (params: { teamId: string; playerId: string }) => {
    const gs = kaufMock.staat!.gameState as { rosters: Array<Record<string, unknown>> };
    gs.rosters = [...gs.rosters, { id: `r-${params.playerId}`, playerId: params.playerId, teamId: params.teamId }];
    return { activePlayerCreated: true, purchasePrice: 5 };
  },
}));

import {
  KI_VORMERKEN_NEU_JE_LAUF,
  KI_VORMERKEN_OFFEN_MAX,
  fuehreKiVormerkenAus,
  kiVormerkenAktiv,
  planeKiVormerkungen,
} from "@/lib/ai/ki-vormerken";
import { fuehreKaufVormerkungenAus, sortiereNachGebot } from "@/lib/market/kauf-vormerkung";
import { vormerkGrundText } from "@/lib/market/vormerk-regel";

const MD = Array.from({ length: 20 }, (_, i) => `matchday-${i + 1}`);
const FREIE = ["p1", "p2", "p3", "p4", "p5"];

function wunsch(teamId: string, playerId: string, stufe: 1 | 2 | 3, vorsprung: number, besitzer: string | null = null) {
  return { id: `w-${teamId}-${playerId}`, teamId, playerId, ki: { besitzerTeamId: besitzer, stufe, vorsprung, disziplinId: null, abgedeckt: 0, seit: null, stand: null } };
}

function spielstand(opt: { aktuell?: number; ki?: "neu" | "alt"; kaufVormerkungen?: unknown[]; teams?: unknown[]; wuensche?: unknown[]; rosters?: unknown[] } = {}) {
  const aktuell = opt.aktuell ?? 4;
  return {
    gamePhase: "season_active",
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-2", currentMatchday: aktuell, matchdayIds: MD },
    matchdayState: { matchdayId: MD[aktuell - 1], status: "planning" },
    seasonState: {
      seasonId: "season-2",
      matchdayResults: Array.from({ length: aktuell - 1 }, (_, i) => ({ seasonId: "season-2", matchdayId: MD[i] })),
      transferMitte: { seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }] },
      transferWechsel: { seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }] },
      transferImmer: { seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }] },
      kiVormerken: { seasonId: "season-2", wechsel: [{ ab: null, format: opt.ki ?? "neu" }] },
      kaufVormerkungen: opt.kaufVormerkungen ?? [],
      transferWishlist: opt.wuensche ?? [
        wunsch("K1", "p1", 3, 9),
        wunsch("K1", "p2", 3, 8),
        wunsch("K1", "p3", 2, 7),
        wunsch("K1", "p4", 1, 6),
        wunsch("K1", "p5", 1, 5),
      ],
    },
    rosters: opt.rosters ?? [],
    teams: opt.teams ?? [
      { teamId: "K1", name: "KI Eins", cash: 100, humanControlled: false },
      { teamId: "M1", name: "Mensch Eins", cash: 100, humanControlled: true },
    ],
    players: FREIE.map((id) => ({ id, name: id, marketValue: 10 })),
    transferHistory: [],
    logs: [],
  } as never;
}

const preis = (p: number, kasse = 100) => () => ({ preis: p, kasse });

afterEach(() => {
  delete process.env.OLY_KI_VORMERKEN;
});

describe("KI-Vormerklauf", () => {
  it("merkt je Lauf hoechstens zwei neue vor, die obersten Wunschziele zuerst, mit Reservierung und Quelle ki", () => {
    const r = planeKiVormerkungen(spielstand(), preis(10));
    expect(r.neu).toBe(KI_VORMERKEN_NEU_JE_LAUF);
    const liste = (r.gameState as { seasonState: { kaufVormerkungen: Array<{ playerId: string; quelle?: string; reserviert: number; teamId: string }> } }).seasonState.kaufVormerkungen;
    expect(liste.map((e) => e.playerId)).toEqual(["p1", "p2"]);
    expect(liste.every((e) => e.quelle === "ki" && e.reserviert === 10 && e.teamId === "K1")).toBe(true);
  });

  it("hoechstens drei offene je Team; ein zweiter Lauf fuellt nur auf", () => {
    const eins = planeKiVormerkungen(spielstand(), preis(10));
    const zwei = planeKiVormerkungen(eins.gameState, preis(10));
    expect(zwei.neu).toBe(KI_VORMERKEN_OFFEN_MAX - KI_VORMERKEN_NEU_JE_LAUF);
    const drei = planeKiVormerkungen(zwei.gameState, preis(10));
    expect(drei.neu).toBe(0);
    expect(drei.gameState).toBe(zwei.gameState);
  });

  it("Budget: Preis muss in Kasse minus Reserviertes passen", () => {
    const r = planeKiVormerkungen(spielstand(), preis(60));
    expect(r.neu).toBe(1);
  });

  it("Menschen-Eintraege und Menschenteams bleiben unberuehrt", () => {
    const menschlich = { id: "kaufvormerkung-M1-p1", teamId: "M1", playerId: "p1", seasonId: "season-2", vorgemerktAm: MD[0], marktwertDamals: 10, reserviert: 12 };
    const r = planeKiVormerkungen(spielstand({ kaufVormerkungen: [menschlich] }), preis(10));
    const liste = (r.gameState as { seasonState: { kaufVormerkungen: unknown[] } }).seasonState.kaufVormerkungen;
    expect(liste).toContainEqual(menschlich);
    expect(liste).toHaveLength(3);
  });

  it("vergebene Spieler und Spieler fremder Teams werden nicht vorgemerkt, alte KI-Eintraege fallen still weg", () => {
    const alt = { id: "kaufvormerkung-K1-p1", teamId: "K1", playerId: "p1", seasonId: "season-2", vorgemerktAm: MD[0], marktwertDamals: 10, reserviert: 10, quelle: "ki" };
    const r = planeKiVormerkungen(
      spielstand({ kaufVormerkungen: [alt], rosters: [{ id: "r1", playerId: "p1", teamId: "M1" }], wuensche: [wunsch("K1", "p1", 3, 9), wunsch("K1", "p2", 3, 8, "M1"), wunsch("K1", "p3", 2, 7)] }),
      preis(10),
    );
    const liste = (r.gameState as { seasonState: { kaufVormerkungen: Array<{ playerId: string }> } }).seasonState.kaufVormerkungen;
    expect(liste.map((e) => e.playerId)).toEqual(["p3"]);
    expect(r.entfernt).toBe(1);
  });

  it("Rueckweg: Stempel alt, offenes Fenster oder fehlende Regel lassen den Spielstand unveraendert", () => {
    const alt = spielstand({ ki: "alt" });
    expect(kiVormerkenAktiv(alt)).toBe(false);
    expect(planeKiVormerkungen(alt, preis(10)).gameState).toBe(alt);
    const offen = spielstand({ aktuell: 11 });
    expect(planeKiVormerkungen(offen, preis(10)).gameState).toBe(offen);
  });
});

describe("Konflikte im Fenster", () => {
  it("sortiert nach Hoechstgebot, dann Mensch vor KI, dann Reihenfolge", () => {
    const e = (id: string, reserviert: number, quelle?: "ki") => ({ id, teamId: id, playerId: "p1", seasonId: "season-2", vorgemerktAm: null, marktwertDamals: null, reserviert, ...(quelle ? { quelle } : {}) });
    const sortiert = sortiereNachGebot([e("a", 10, "ki"), e("b", 12, "ki"), e("c", 10), e("d", 10)]);
    expect(sortiert.map((x) => x.id)).toEqual(["b", "c", "d", "a"]);
  });

  it("fuehrt im offenen Fenster aus: Hoechstgebot gewinnt, Verlierer faellt mit Grund weg, KI schreibt keine Verlaufszeile", () => {
    const vm = (teamId: string, reserviert: number, quelle?: "ki") => ({ id: `kaufvormerkung-${teamId}-p1`, teamId, playerId: "p1", seasonId: "season-2", vorgemerktAm: MD[0], marktwertDamals: 10, reserviert, ...(quelle ? { quelle } : {}) });
    const gs = spielstand({ aktuell: 11, kaufVormerkungen: [vm("K1", 10, "ki"), vm("M1", 14)] }) as unknown as { rosters: unknown[]; logs: Array<{ message: string }> };
    const staat = { gameState: gs as unknown as Record<string, unknown> };
    kaufMock.staat = staat;
    const persistence = {
      getSaveById: () => ({ saveId: "s", status: "active", gameState: staat.gameState }),
      saveSingleplayerState: (_id: string, neu: Record<string, unknown>) => {
        staat.gameState = neu;
      },
    };
    const ergebnisse = fuehreKaufVormerkungenAus({ saveId: "s", persistence: persistence as never });
    expect(ergebnisse.map((x) => [x.teamId, x.ergebnis, x.grund])).toEqual([
      ["M1", "gekauft", undefined],
      ["K1", "entfallen", "ueberboten"],
    ]);
    const nachher = staat.gameState as unknown as { rosters: Array<{ teamId: string }>; logs: Array<{ message: string }>; seasonState: { kaufVormerkungen: unknown[] } };
    expect(nachher.rosters.map((r) => r.teamId)).toEqual(["M1"]);
    expect(nachher.logs).toHaveLength(1);
    expect(nachher.logs[0]!.message).toContain("Mensch Eins");
    expect(nachher.seasonState.kaufVormerkungen).toEqual([]);
    expect(vormerkGrundText("ueberboten")).toContain("mehr geboten");
  });
});

describe("Runner", () => {
  it("schreibt nur bei Aenderung und fragt den Preis ueber die Kaufvorschau", () => {
    const gs = spielstand();
    let gespeichert: unknown = null;
    const persistence = { getSaveById: () => ({ saveId: "s", status: "active", gameState: gs }), saveSingleplayerState: (_i: string, n: unknown) => (gespeichert = n) };
    // Ohne echte Spielstand-Daten wirft die Vorschau, dann wird nichts vorgemerkt und nichts geschrieben.
    const r = fuehreKiVormerkenAus({ saveId: "s", persistence: persistence as never });
    expect(r?.neu).toBe(0);
    expect(gespeichert).toBeNull();
  });
});
