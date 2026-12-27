import { beforeEach, describe, expect, it, vi } from "vitest";

const ohne = vi.hoisted(() => ({ an: true }));
const markt = vi.hoisted(() => ({ verkauft: [] as string[], gekauft: [] as string[] }));
const interesse = vi.hoisted(() => ({ fuer: new Map<string, Array<{ teamId: string; zb: number }>>() }));

vi.mock("@/lib/resolve/ki-ohne-tausch", () => ({ OHNE_TAUSCH_MINDESTKADER: 12, kiOhneTauschAktivFuer: () => ohne.an }));
vi.mock("@/lib/market/wechsel-gehalt", () => ({ mindestGehaltImWechsel: () => 0, mitWechselGehalt: (p: unknown) => p }));
vi.mock("@/lib/resolve/mehr-wechsel", () => ({ mehrWechselAktivFuer: () => false }));
vi.mock("@/lib/resolve/gehalt-puffer", () => ({ gehaltPufferAktivFuer: () => false }));
vi.mock("@/lib/resolve/kader-regel", () => ({ KADER_BASIS: { min: 8, max: 14 }, MINDESTKADER: 12, kaderMinPlusFuer: () => 0, kaderPlusFuer: () => 0 }));
vi.mock("@/lib/ai/organic-squad/types", () => ({ rosterMinFuer: () => 11, rosterMaxFuer: () => 16 }));
vi.mock("@/lib/ai/ki-merkliste", () => ({ istKiTeam: () => true }));
vi.mock("@/lib/ai/ki-tausch", () => ({ tauschKandidaten: (g: { rosters: Array<{ teamId: string; playerId: string }> }, t: string) => g.rosters.filter((r) => r.teamId === t).map((eintrag) => ({ eintrag, wert: 10 })) }));
vi.mock("@/lib/ai/kaeufer-gebot", () => ({ vermittlerKaeufer: () => interesse.fuer }));
vi.mock("@/lib/marktwert/marktwert-spielstand", () => ({ marktwertFuer: () => 10 }));
vi.mock("@/lib/market/transfermarkt-local-service", () => ({
  executeLocalTransfermarktSell: (x: { teamId: string; activePlayerId: string }) => {
    markt.verkauft.push(`${x.teamId}:${x.activePlayerId}`);
    return { activePlayerRemoved: true, netProceeds: 10 };
  },
  executeLocalTransfermarktBuy: (x: { teamId: string; playerId: string }) => {
    markt.gekauft.push(`${x.teamId}:${x.playerId}`);
    return { activePlayerCreated: true };
  },
  resolveTransferBuyAffordabilityCash: () => 0,
}));

import { fuehreTauschAbgangAus } from "@/lib/market/ki-tausch-ausfuehrung";

// Verkaeufer V hat nach dem Verkauf des Ziels noch 12 Spieler, Kaeufer K will p1 loswerden.
const stand = (verkaeuferKader: number) => ({
  season: { id: "s1" },
  players: [],
  rosters: [
    { id: "r1", teamId: "K", playerId: "p1", salary: 3 },
    { id: "r2", teamId: "K", playerId: "p2", salary: 4 },
    ...Array.from({ length: verkaeuferKader }, (_, i) => ({ id: `v${i}`, teamId: "V", playerId: `v${i}`, salary: 1 })),
  ],
  seasonState: {},
});
const lauf = (verkaeuferKader = 12) => {
  const gs = stand(verkaeuferKader);
  const persistence = { getSaveById: () => ({ status: "active", gameState: gs }), saveSingleplayerState: () => undefined } as never;
  return fuehreTauschAbgangAus({ saveId: "x", persistence }, { id: "a", kaeuferTeamId: "K", verkaeuferTeamId: "V", playerId: "ziel", tauschAbgangPlayerId: "p1", betrag: 20 }, "s", 2);
};

describe("ohne Tausch: der Abgang wird an einen dritten Klub verkauft", () => {
  beforeEach(() => {
    markt.verkauft = [];
    markt.gekauft = [];
    interesse.fuer = new Map([["p1", [{ teamId: "C", zb: 8 }]]]);
    ohne.an = true;
  });

  it("der Verkaeufer des Ziels bekommt nie den Abgang, ein dritter Klub kauft ihn", () => {
    expect(lauf()).toEqual({ weg: "dritter", gehaltAbgang: 3 });
    expect(markt.gekauft).toEqual(["C:p1"]);
    expect(markt.verkauft).toEqual(["K:r1"]);
  });
  it("auch der Verkaeufer als einziger Interessent zaehlt nicht; kein Ausweg ueber den freien Markt", () => {
    interesse.fuer = new Map([["p1", [{ teamId: "V", zb: 8 }]]]);
    expect(() => lauf()).toThrow("tausch_kein_abnehmer");
    expect(markt.verkauft).toEqual([]);
  });
  it("will keiner den gewaehlten Spieler, geht ein anderer mit genug Gehalt", () => {
    interesse.fuer = new Map([["p2", [{ teamId: "C", zb: 8 }]]]);
    expect(lauf()).toEqual({ weg: "dritter", gehaltAbgang: 4 });
    expect(markt.gekauft).toEqual(["C:p2"]);
  });
  it("ein Verkaeufer faellt dadurch nie unter 12", () => {
    expect(() => lauf(11)).toThrow("tausch_verkaeufer_unter_mindestkader");
  });
  it("ohne den Stempel bleibt es beim Tausch mit dem Verkaeufer", () => {
    ohne.an = false;
    expect(lauf().weg).toBe("tausch");
    expect(markt.gekauft).toEqual(["V:p1"]);
  });
});
