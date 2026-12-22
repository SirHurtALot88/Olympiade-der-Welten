/**
 * KADER_AM_WECHSEL (Chris 22.12., Doku `docs/regeln/kader-am-wechsel.md`): Mindestkader 12 und Hoechstkader 16 + 2 gelten fuer den Tag, an dem die Wechsel
 * vollzogen werden. Chris' Beispiel: 12 Spieler, Verkauf an Spieltag 3, Kauf an Spieltag 8, nach Spieltag 10 geht einer und kommt einer, also wieder 12.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

const dienst = vi.hoisted(() => ({ staat: null as null | { gameState: Record<string, any> }, geldErstNachVerkauf: {} as Record<string, string> }));

vi.mock("@/lib/finance/vorstand-budgetfreigabe", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  kaufRahmen: () => ({ gedeckelt: false, pflichtKader: 0, abloeseFrei: Infinity, gehaltFrei: Infinity, grenzeFuer: () => ({ fee: Infinity, salary: Infinity }) }),
}));
vi.mock("@/lib/market/transfermarkt-local-service", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  executeLocalTransfermarktSell: (params: { activePlayerId: string }) => {
    const gs = dienst.staat!.gameState;
    dienst.staat!.gameState = { ...gs, rosters: gs.rosters.filter((r: any) => r.id !== params.activePlayerId) };
    return { activePlayerRemoved: true, netProceeds: 5 };
  },
  executeLocalTransfermarktBuy: (params: { teamId: string; playerId: string }) => {
    const gs = dienst.staat!.gameState;
    const fehlt = dienst.geldErstNachVerkauf[params.teamId];
    if (fehlt && gs.rosters.some((r: any) => r.playerId === fehlt && r.teamId === params.teamId)) return { activePlayerCreated: false, blockingReasons: ["insufficient_cash"] };
    dienst.staat!.gameState = { ...gs, rosters: [...gs.rosters, { id: `neu-${params.playerId}`, playerId: params.playerId, teamId: params.teamId, contractLength: 3 }] };
    return { activePlayerCreated: true, purchasePrice: 9 };
  },
}));

import { fuehreAngeboteAus } from "@/lib/market/angebot-vorgang";
import {
  erwarteteKaderIds,
  kaderVerkaufsWarnung,
  kaderWechselHinweis,
  kiAbgabeErlaubt,
  platzAmWechsel,
} from "@/lib/market/erwarteter-kader";

const MD = Array.from({ length: 20 }, (_, i) => `matchday-${i + 1}`);
const stempel = (format = "neu") => ({ seasonId: "season-2", wechsel: [{ ab: null, format }] });
const ids = (praefix: string, n: number) => Array.from({ length: n }, (_, i) => `${praefix}${i + 1}`);

function spielstand(opt: { spieltag?: number; regel?: "neu" | "alt"; kader: Record<string, string[]>; seasonState?: Record<string, unknown> }) {
  const spieltag = opt.spieltag ?? 3;
  const alle = Object.values(opt.kader).flat();
  return {
    gamePhase: "season_active",
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-2", currentMatchday: spieltag, matchdayIds: MD },
    matchdayState: { matchdayId: MD[spieltag - 1], status: "planning" },
    seasonState: {
      seasonId: "season-2",
      matchdayResults: Array.from({ length: spieltag - 1 }, (_, i) => ({ seasonId: "season-2", matchdayId: MD[i] })),
      kaderRegel: { seasonId: "season-2", version: "plus2", minExtra: 2 },
      verhandlungRegel: stempel(),
      transferMitte: stempel(),
      transferWechsel: stempel(),
      transferImmer: stempel(),
      angebotVorgang: stempel(),
      mehrWechsel: stempel(),
      kaderAmWechsel: stempel(opt.regel ?? "neu"),
      ...(opt.seasonState ?? {}),
    },
    rosters: Object.entries(opt.kader).flatMap(([teamId, spieler]) => spieler.map((playerId) => ({ id: `r-${playerId}`, playerId, teamId, contractLength: 3 }))),
    teams: Object.keys(opt.kader).map((teamId) => ({ teamId, name: `Team ${teamId}`, cash: 500, humanControlled: teamId.startsWith("M"), kaderPlus: 2, kaderMinExtra: 2 })),
    players: [...alle, ...ids("frei", 4)].map((id) => ({ id, name: id, marketValue: 10 })),
    transferHistory: [],
    logs: [],
  } as any;
}

const verkauf = (teamId: string, playerId: string) => ({ id: `v-${playerId}`, teamId, playerId, activePlayerId: `r-${playerId}`, seasonId: "season-2" });
const kauf = (teamId: string, playerId: string) => ({ id: `k-${playerId}`, teamId, playerId, seasonId: "season-2" });
const angebot = (id: string, kaeufer: string, verkaeufer: string, playerId: string) => ({
  id,
  seasonId: "season-2",
  anbieterart: "ki",
  kaeuferTeamId: kaeufer,
  verkaeuferTeamId: verkaeufer,
  playerId,
  activePlayerId: `r-${playerId}`,
  betrag: 12,
  gestelltAm: MD[2],
  status: "angenommen",
  reserviert: 12,
});

describe("Chris' Beispiel: 12 Spieler, Verkauf an Spieltag 3, Kauf an Spieltag 8", () => {
  const kader = { M1: ids("m", 12) };

  it("vor dem Kauf nennt der Hinweis die Frist, nach dem Kauf sind es wieder 12", () => {
    const nachVerkauf = spielstand({ kader, seasonState: { verkaufVormerkungen: [verkauf("M1", "m1")] } });
    expect(erwarteteKaderIds(nachVerkauf, "M1").size).toBe(11);
    expect(kaderWechselHinweis(nachVerkauf, "M1")).toContain("Nach dem Fenster nach Spieltag 10 hättest du nur 11 Spieler, Minimum sind 12.");

    const nachKauf = spielstand({ spieltag: 8, kader, seasonState: { verkaufVormerkungen: [verkauf("M1", "m1")], kaufVormerkungen: [kauf("M1", "frei1")] } });
    expect(erwarteteKaderIds(nachKauf, "M1").size).toBe(12);
    expect(kaderWechselHinweis(nachKauf, "M1")).toBeNull();
  });

  it("die Verkaufswarnung rechnet den erwogenen Spieler mit; unter der alten Regel bleibt der heutige Kader massgeblich", () => {
    const gs = spielstand({ kader, seasonState: { kaufVormerkungen: [kauf("M1", "frei1")] } });
    expect(kaderVerkaufsWarnung(gs, "M1", "m1", 12, 12)).toBeNull();
    expect(kaderVerkaufsWarnung(spielstand({ regel: "alt", kader }), "M1", "m1", 12, 12)).toContain("nur noch 11");
  });
});

describe("KI-Klub: ein Platz darf bis zum Wechsel offen sein, nicht zwei", () => {
  const kader = { K1: ids("k", 12) };

  it("aus 12 darf er einen abgeben, nach einer Zusage keinen zweiten, nach vorgemerktem Ersatz wieder", () => {
    expect(kiAbgabeErlaubt(spielstand({ kader }), "K1", "k1")).toBe(true);
    const zugesagt = spielstand({ kader, seasonState: { angebote: [angebot("a1", "K2", "K1", "k1")] } });
    expect(kiAbgabeErlaubt(zugesagt, "K1", "k2")).toBe(false);
    const mitErsatz = spielstand({ kader, seasonState: { angebote: [angebot("a1", "K2", "K1", "k1")], kaufVormerkungen: [kauf("K1", "frei1")] } });
    expect(kiAbgabeErlaubt(mitErsatz, "K1", "k2")).toBe(true);
  });
});

describe("Hoechstkader am Wechseltag", () => {
  it("ein zugesagter Abgang macht den Platz frei, ein zugesagter Zugang belegt ihn", () => {
    const kader = { K1: ids("k", 16) };
    expect(platzAmWechsel(spielstand({ kader }), "K1", "frei1")).toBe(false);
    expect(platzAmWechsel(spielstand({ kader, seasonState: { verkaufVormerkungen: [verkauf("K1", "k1")] } }), "K1", "frei1")).toBe(true);
    expect(platzAmWechsel(spielstand({ kader: { K1: ids("k", 15) }, seasonState: { kaufVormerkungen: [kauf("K1", "frei2")] } }), "K1", "frei1")).toBe(false);
  });
});

describe("Vollzugstag: die Buchungsreihenfolge kippt keinen Wechsel", () => {
  afterEach(() => {
    dienst.staat = null;
    dienst.geldErstNachVerkauf = {};
  });

  function lauf(gs: any) {
    const staat = { gameState: gs };
    dienst.staat = staat;
    const persistence = {
      getSaveById: () => ({ saveId: "s", status: "active", gameState: staat.gameState }),
      saveSingleplayerState: (_id: string, neu: any) => {
        staat.gameState = neu;
      },
    };
    const ergebnisse = fuehreAngeboteAus({ saveId: "s", persistence: persistence as never, abschluss: false });
    return { ergebnisse, groesse: (teamId: string) => staat.gameState.rosters.filter((r: any) => r.teamId === teamId).length };
  }

  it("ein voller Kaeufer (16) verkauft und kauft im selben Fenster: beides geht, auch wenn der Kauf zuerst drankommt", () => {
    const gs = spielstand({
      spieltag: 11,
      kader: { K1: ids("k", 16), K2: ids("z", 13), K3: ids("d", 13) },
      seasonState: { angebote: [angebot("kauft", "K1", "K2", "z1"), angebot("verkauft", "K3", "K1", "k1")] },
    });
    const { ergebnisse, groesse } = lauf(gs);
    expect(ergebnisse.map((e) => [e.angebotId, e.ergebnis]).sort()).toEqual([["kauft", "ausgefuehrt"], ["verkauft", "ausgefuehrt"]]);
    expect([groesse("K1"), groesse("K2"), groesse("K3")]).toEqual([16, 12, 14]);
  });

  it("ein Klub mit 12 verkauft und kauft: am Ende wieder 12", () => {
    const gs = spielstand({
      spieltag: 11,
      kader: { K1: ids("k", 12), K2: ids("z", 13), K3: ids("d", 13) },
      seasonState: { angebote: [angebot("verkauft", "K3", "K1", "k1"), angebot("kauft", "K1", "K2", "z1")] },
    });
    const { ergebnisse, groesse } = lauf(gs);
    expect(ergebnisse.every((e) => e.ergebnis === "ausgefuehrt")).toBe(true);
    expect(groesse("K1")).toBe(12);
  });

  it("reicht die Kasse erst mit dem eigenen Verkauf, kommt der Kauf danach noch einmal dran", () => {
    dienst.geldErstNachVerkauf = { K1: "k1" };
    const gs = spielstand({
      spieltag: 11,
      kader: { K1: ids("k", 12), K2: ids("z", 13), K3: ids("d", 13) },
      seasonState: { angebote: [{ ...angebot("kauft", "K1", "K2", "z1"), betrag: 20, reserviert: 20 }, angebot("verkauft", "K3", "K1", "k1")] },
    });
    const { ergebnisse, groesse } = lauf(gs);
    expect(ergebnisse.map((e) => [e.angebotId, e.ergebnis])).toEqual([["verkauft", "ausgefuehrt"], ["kauft", "ausgefuehrt"]]);
    expect(groesse("K1")).toBe(12);
  });

  it("reicht sie auch danach nicht, scheitert der Kauf am Geld und nicht am Kader", () => {
    dienst.geldErstNachVerkauf = { K1: "k2" };
    const gs = spielstand({
      spieltag: 11,
      kader: { K1: ids("k", 12), K2: ids("z", 13), K3: ids("d", 13) },
      seasonState: { angebote: [{ ...angebot("kauft", "K1", "K2", "z1"), betrag: 20, reserviert: 20 }, angebot("verkauft", "K3", "K1", "k1")] },
    });
    const { ergebnisse } = lauf(gs);
    expect(ergebnisse.find((e) => e.angebotId === "kauft")).toMatchObject({ ergebnis: "gescheitert", grund: "budget_reicht_nicht" });
  });
});
