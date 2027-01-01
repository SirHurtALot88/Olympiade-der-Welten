/**
 * TRANSFERS IMMER (Chris 19.12., Stempel `transferImmer`): Kauf, Verkauf und Verlaengerung gehen jederzeit, ausserhalb eines Fensters wird vorgemerkt.
 * Geprueft auf Spielstand-Attrappen: Reservierung und Budget, Sperre nach Abgang, Verlaengerung vormerken, die gemeinsame Liste,
 * Konflikte beim Ausfuehren (Verkauf faellt mit Grund weg statt liegen zu bleiben) und die Gate-Lockerung fuer das Verlaengern im Saisonwechsel-Fenster.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

import { merkeVerlaengerungVor, nimmVerlaengerungVormerkungZurueck, vertragsFensterLiegtVoraus } from "@/lib/contracts/verlaengerung-vormerkung";
import { evaluateGamePhaseAction } from "@/lib/foundation/game-phase-action-policy";
import { kaufReserviert, merkeKaufVor } from "@/lib/market/kauf-vormerkung";
import { vormerkUebersicht } from "@/lib/market/vormerk-liste";
import { naechstesVerkaufsFenster, transferImmerAktiv, vormerkGrundText } from "@/lib/market/vormerk-regel";

const verkaufMock = vi.hoisted(() => ({ ergebnis: { activePlayerRemoved: false, blockingReasons: ["roster_min"] as string[], netProceeds: null as number | null } }));
vi.mock("@/lib/market/transfermarkt-local-service", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  executeLocalTransfermarktSell: () => verkaufMock.ergebnis,
}));

// UEBERSCHUSS_KAUF: der Verkaufsweg erreicht ueber den KI-Tausch die Auslandsangebote (Import-Kreis bis hierher); ohne Attrappe bindet er den echten Verkauf.
vi.mock("@/lib/schatten/auslands-angebote", () => ({ sucheAuslandsKaeufer: () => new Map(), verkaufeUeberVermittlerInsAusland: () => null }));

import { fuehreVerkaufsVormerkungenAus } from "@/lib/market/verkauf-vormerkung";

const MD = Array.from({ length: 20 }, (_, i) => `matchday-${i + 1}`);

function spielstand(opt: { aktuell?: number; phase?: string; immer?: "neu" | "alt"; ergebnisse?: number[]; wechsel?: "neu" | "alt"; verkauf?: boolean; historie?: unknown[] }) {
  const aktuell = opt.aktuell ?? 4;
  return {
    gamePhase: opt.phase ?? "season_active",
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-2", currentMatchday: aktuell, matchdayIds: MD },
    matchdayState: { matchdayId: MD[aktuell - 1], status: "planning" },
    seasonState: {
      seasonId: "season-2",
      matchdayResults: (opt.ergebnisse ?? Array.from({ length: aktuell - 1 }, (_, i) => i + 1)).map((n) => ({ seasonId: "season-2", matchdayId: MD[n - 1] })),
      transferMitte: { seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }] },
      transferWechsel: { seasonId: "season-2", wechsel: [{ ab: null, format: opt.wechsel ?? "neu" }] },
      transferImmer: { seasonId: "season-2", wechsel: [{ ab: null, format: opt.immer ?? "neu" }] },
      kaufVormerkungen: [],
      verkaufVormerkungen: opt.verkauf
        ? [{ id: "v1", teamId: "T1", activePlayerId: "r-kader", playerId: "p-kader", seasonId: "season-2", vorgemerktAm: MD[0], marktwertDamals: 9 }]
        : [],
      verlaengerungVormerkungen: [],
    },
    rosters: [
      { id: "r-kader", playerId: "p-kader", teamId: "T1", contractLength: 1 },
      { id: "r-lang", playerId: "p-lang", teamId: "T1", contractLength: 3 },
      { id: "r-fremd", playerId: "p-vergeben", teamId: "T2", contractLength: 1 },
    ],
    teams: [{ teamId: "T1", name: "Team Eins", cash: 50 }],
    players: [{ id: "p-frei", name: "Frei" }, { id: "p-kader", name: "Kader" }, { id: "p-lang", name: "Lang" }, { id: "p-vergeben", name: "Fremd" }],
    transferHistory: opt.historie ?? [],
    logs: [],
  } as never;
}

afterEach(() => {
  delete process.env.OLY_TRANSFER_IMMER;
});

describe("Regel transferImmer", () => {
  it("gilt nur mit Stempel neu und einem Fenster zum Ausfuehren", () => {
    expect(transferImmerAktiv(spielstand({}))).toBe(true);
    expect(transferImmerAktiv(spielstand({ immer: "alt" }))).toBe(false);
  });

  it("naechstes Verkaufsfenster: erste Haelfte Saisonmitte, danach Saisonwechsel", () => {
    expect(naechstesVerkaufsFenster(spielstand({ aktuell: 4 }))).toBe("mitte");
    expect(naechstesVerkaufsFenster(spielstand({ aktuell: 14 }))).toBe("wechsel");
  });
});

describe("Kauf vormerken mit Reservierung", () => {
  it("reserviert die Preisschaetzung und rechnet sie gegen die Kasse", () => {
    const a = merkeKaufVor(spielstand({}), { teamId: "T1", playerId: "p-frei", preisSchaetzung: 30, kasse: 50 });
    expect(a.ok).toBe(true);
    if (!a.ok) return;
    expect(kaufReserviert(a.gameState, "T1")).toBe(30);
    expect(kaufReserviert(a.gameState, "T2")).toBe(0);
    // Der zweite Spieler (Preis 25) passt nicht mehr: 50 - 30 = 20 frei.
    const zweiter = { ...a.gameState, players: [...(a.gameState as { players: unknown[] }).players, { id: "p-frei2", name: "Frei 2" }] } as never;
    expect(merkeKaufVor(zweiter, { teamId: "T1", playerId: "p-frei2", preisSchaetzung: 25, kasse: 50 })).toEqual({ ok: false, grund: "budget_reicht_nicht" });
    const ok = merkeKaufVor(zweiter, { teamId: "T1", playerId: "p-frei2", preisSchaetzung: 20, kasse: 50 });
    expect(ok.ok).toBe(true);
  });

  it("ohne Stempel keine Reservierung und kein Budget-Nein (altes Verhalten)", () => {
    const a = merkeKaufVor(spielstand({ immer: "alt" }), { teamId: "T1", playerId: "p-frei", preisSchaetzung: 999, kasse: 1 });
    expect(a.ok).toBe(true);
    if (!a.ok) return;
    expect(a.vormerkung.reserviert).toBeUndefined();
    expect(kaufReserviert(a.gameState, "T1")).toBe(0);
  });

  it("ein nach seinem Abgang gesperrter Spieler wird ehrlich abgelehnt", () => {
    const historie = [{ id: "h1", seasonId: "season-2", matchdayId: MD[1], transferType: "sell", fromTeamId: "T9", playerId: "p-frei", happenedAt: "2026-12-01T10:00:00Z", fee: 5 }];
    expect(merkeKaufVor(spielstand({ historie }), { teamId: "T1", playerId: "p-frei" })).toEqual({ ok: false, grund: "player_sold_this_season_unavailable" });
  });

  it("zweite Saisonhaelfte: vormerken geht (Saisonwechsel), die Reservierung gilt auch dort", () => {
    const spaet = spielstand({ aktuell: 14 });
    const a = merkeKaufVor(spaet, { teamId: "T1", playerId: "p-frei", preisSchaetzung: 10, kasse: 50 });
    expect(a.ok).toBe(true);
  });
});

describe("Verlaengerung vormerken", () => {
  const nachLetztemSpieltag = (extra: Parameters<typeof spielstand>[0] = {}) =>
    spielstand({ aktuell: 20, ergebnisse: Array.from({ length: 20 }, (_, i) => i + 1), ...extra });

  it("nur wenn die Vertraege noch zu sind (letzter Spieltag gespielt bis vor den Vertraegen)", () => {
    expect(vertragsFensterLiegtVoraus(spielstand({ aktuell: 4 }))).toBe(false);
    expect(vertragsFensterLiegtVoraus(nachLetztemSpieltag())).toBe(true);
    expect(vertragsFensterLiegtVoraus(nachLetztemSpieltag({ phase: "season_completed" }))).toBe(true);
    expect(vertragsFensterLiegtVoraus(nachLetztemSpieltag({ phase: "season_end_management" }))).toBe(false);
    expect(merkeVerlaengerungVor(spielstand({ aktuell: 4 }), { teamId: "T1", activePlayerId: "r-kader", laufzeit: 2 })).toEqual({
      ok: false,
      grund: "vertraege_offen_direkt_verlaengern",
    });
  });

  it("merkt vor, nimmt zurueck, lehnt Regelverstoesse ab (kein vorzeitiges Verlaengern)", () => {
    const stand = nachLetztemSpieltag();
    const a = merkeVerlaengerungVor(stand, { teamId: "T1", activePlayerId: "r-kader", laufzeit: 3 });
    expect(a.ok).toBe(true);
    if (!a.ok) return;
    expect(merkeVerlaengerungVor(a.gameState, { teamId: "T1", activePlayerId: "r-kader", laufzeit: 3 })).toEqual({ ok: false, grund: "schon_vorgemerkt" });
    expect(merkeVerlaengerungVor(stand, { teamId: "T1", activePlayerId: "r-lang", laufzeit: 2 })).toEqual({ ok: false, grund: "nicht_letztes_vertragsjahr" });
    expect(merkeVerlaengerungVor(stand, { teamId: "T1", activePlayerId: "r-fremd", laufzeit: 2 })).toEqual({ ok: false, grund: "spieler_nicht_im_team" });
    expect(merkeVerlaengerungVor(stand, { teamId: "T1", activePlayerId: "r-kader", laufzeit: 9 })).toEqual({ ok: false, grund: "laufzeit_ungueltig" });
    expect(merkeVerlaengerungVor(nachLetztemSpieltag({ immer: "alt" }), { teamId: "T1", activePlayerId: "r-kader", laufzeit: 2 })).toEqual({ ok: false, grund: "regel_aus" });
    const zurueck = nimmVerlaengerungVormerkungZurueck(a.gameState, "T1", "r-kader");
    expect((zurueck.seasonState.verlaengerungVormerkungen ?? []).length).toBe(0);
  });
});

describe("Liste Vorgemerkt", () => {
  it("fuehrt Kauf, Verkauf und Verlaengerung je Team mit Fenster und Reservierung zusammen", () => {
    let stand = spielstand({ aktuell: 20, ergebnisse: Array.from({ length: 20 }, (_, i) => i + 1), verkauf: true });
    const kauf = merkeKaufVor(stand, { teamId: "T1", playerId: "p-frei", preisSchaetzung: 12.5, kasse: 50, marktwert: 11 });
    if (!kauf.ok) throw new Error("erwartet ok");
    stand = kauf.gameState;
    const verl = merkeVerlaengerungVor(stand, { teamId: "T1", activePlayerId: "r-kader", laufzeit: 2 });
    if (!verl.ok) throw new Error("erwartet ok");
    const liste = vormerkUebersicht(verl.gameState, "T1");
    expect(liste.regelAktiv).toBe(true);
    expect(liste.zeilen.map((z) => z.art).sort()).toEqual(["kauf", "verkauf", "verlaengerung"]);
    expect(liste.zeilen.find((z) => z.art === "kauf")?.fensterText).toBe("zum Saisonwechsel");
    expect(liste.zeilen.find((z) => z.art === "verkauf")?.fensterText).toBe("zum Saisonwechsel");
    expect(liste.reserviert).toBe(12.5);
    expect(liste.kasse).toBe(50);
    expect(liste.frei).toBe(37.5);
    expect(vormerkUebersicht(verl.gameState, "T2").zeilen).toHaveLength(0);
  });
});

describe("Konflikte beim Ausfuehren", () => {
  function persistenz(start: never) {
    let stand = start as { logs: unknown[]; seasonState: { verkaufVormerkungen: unknown[] } };
    return {
      getSaveById: () => ({ saveId: "s1", gameState: stand }),
      saveSingleplayerState: (_id: string, neu: never) => {
        stand = neu;
      },
      aktuell: () => stand,
    };
  }

  it("Verkauf, der im Fenster nicht geht, faellt mit Begruendung weg (Stempel neu) und bleibt nicht liegen", () => {
    verkaufMock.ergebnis = { activePlayerRemoved: false, blockingReasons: ["roster_min"], netProceeds: null };
    const p = persistenz(spielstand({ aktuell: 11, ergebnisse: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], verkauf: true }));
    fuehreVerkaufsVormerkungenAus({ saveId: "s1", persistence: p as never });
    expect(p.aktuell().seasonState.verkaufVormerkungen).toHaveLength(0);
    expect(JSON.stringify(p.aktuell().logs)).toContain("Zugesagter Verkauf geplatzt");
  });

  it("alt: ein Verkauf, der nicht geht, bleibt wie bisher vorgemerkt", () => {
    verkaufMock.ergebnis = { activePlayerRemoved: false, blockingReasons: ["roster_min"], netProceeds: null };
    const p = persistenz(spielstand({ aktuell: 11, ergebnisse: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], verkauf: true, immer: "alt" }));
    fuehreVerkaufsVormerkungenAus({ saveId: "s1", persistence: p as never });
    expect(p.aktuell().seasonState.verkaufVormerkungen).toHaveLength(1);
  });

  it("ein gelungener Verkauf wird gebucht und aus der Liste genommen", () => {
    verkaufMock.ergebnis = { activePlayerRemoved: true, blockingReasons: [], netProceeds: 8.4 };
    const p = persistenz(spielstand({ aktuell: 11, ergebnisse: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], verkauf: true }));
    fuehreVerkaufsVormerkungenAus({ saveId: "s1", persistence: p as never });
    expect(p.aktuell().seasonState.verkaufVormerkungen).toHaveLength(0);
    expect(JSON.stringify(p.aktuell().logs)).toContain("Zugesagter Verkauf ausgeführt");
  });

  it("jeder Grund-Code hat einen Satz", () => {
    expect(vormerkGrundText("budget_reicht_nicht")).toContain("Budget");
    expect(vormerkGrundText("player_sold_this_season_unavailable:sell:season-2:season-3")).toContain("gesperrt");
    expect(vormerkGrundText(null)).toContain("unbekannt");
  });
});

describe("Verlaengern im Saisonwechsel-Fenster", () => {
  it("nach den Vertraegen bleibt Verlaengern offen (Stempel neu), ohne Stempel zu", () => {
    expect(evaluateGamePhaseAction(spielstand({ phase: "transfer_buy_phase" }), "renew_contract").allowed).toBe(true);
    expect(evaluateGamePhaseAction(spielstand({ phase: "next_season_ready" }), "renew_contract").allowed).toBe(true);
    expect(evaluateGamePhaseAction(spielstand({ phase: "transfer_buy_phase", immer: "alt" }), "renew_contract").allowed).toBe(false);
  });
});
