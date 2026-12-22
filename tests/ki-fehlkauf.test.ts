/**
 * KI_FEHLKAUF (Stempel `kiFehlkauf`, Doku `docs/regeln/ki-fehlkauf.md`): Wann gilt ein Spieler als Fehlkauf, und was macht der Klub damit. Kaeufersuche, Vertragspreise und Kaderregeln sind nachgestellt.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const welt = vi.hoisted(() => ({
  aktiv: true,
  fenster: false,
  verletzt: new Set<string>(),
  abgabeErlaubt: true,
  bieter: new Map<string, Array<{ teamId: string; zb: number }>>(),
  zusagen: [] as Array<{ kaeuferTeamId: string; playerId: string; betrag: number }>,
  vermittler: [] as string[],
  ziele: [] as Array<{ teamId: string; playerId: string; zb: number }>,
  gesehen: [] as string[][],
  liste: [] as Array<{ teamId: string; playerId: string; preis: number }>,
}));

vi.mock("@/lib/resolve/ki-fehlkauf", () => ({ kiFehlkaufAktivFuer: () => welt.aktiv }));
vi.mock("@/lib/market/angebot-vorgang", () => ({
  angebotVorgangAktiv: () => true,
  legeAngebotAn: (gs: any, input: { kaeuferTeamId: string; playerId: string; betrag: number }) => {
    welt.zusagen.push({ kaeuferTeamId: input.kaeuferTeamId, playerId: input.playerId, betrag: input.betrag });
    const angebot = { id: `a-${input.playerId}`, ...input, status: "offen" };
    return { ok: true, angebot, gameState: { ...gs, seasonState: { ...gs.seasonState, angebote: [...(gs.seasonState.angebote ?? []), angebot] } } };
  },
}));
vi.mock("@/lib/market/angebot-lesen", () => ({ angeboteDerSaison: (gs: any) => gs.seasonState.angebote ?? [], angebotLebt: (a: any) => a.status === "offen" || a.status === "angenommen" }));
vi.mock("@/lib/ai/kaeufer-gebot", () => ({
  vermittlerKaeufer: () => welt.bieter,
  aktualisiereKaeuferGebote: (gs: any) => {
    welt.gesehen.push(gs.rosters.map((r: { playerId: string }) => r.playerId));
    return { ...gs, seasonState: { ...gs.seasonState, kiGebote: { gebote: welt.ziele } } };
  },
}));
vi.mock("@/lib/market/feste-verkaeufe", () => ({
  standMitFestenVerkaeufen: (gs: any, teamId: string) => {
    const weg = new Set((gs.seasonState.angebote ?? []).filter((a: any) => a.status === "angenommen" && a.playerId.startsWith(`${teamId}-`)).map((a: any) => a.playerId));
    return { gameState: { ...gs, rosters: gs.rosters.filter((r: any) => !weg.has(r.playerId)) }, verkaeufe: [...weg] };
  },
}));
vi.mock("@/lib/market/ki-kaeufer-ablauf", () => ({
  legeKiAngebote: (gs: any) => {
    const g = gs.seasonState.kiGebote.gebote[0];
    const angebot = { id: `e-${g.playerId}`, kaeuferTeamId: g.teamId, playerId: g.playerId, status: "offen" };
    return { ...gs, seasonState: { ...gs.seasonState, angebote: [...(gs.seasonState.angebote ?? []), angebot] } };
  },
}));
vi.mock("@/lib/market/transfer-window-policy", () => ({ isTransferSellPhaseOpen: () => welt.fenster }));
vi.mock("@/lib/market/kauf-vormerkung", () => ({ naechstesKaufFenster: () => "mitte" }));
vi.mock("@/lib/market/transfer-mitte-fenster", () => ({ mittelSpieltagNummer: () => 10 }));
vi.mock("@/lib/market/spielervermittler", () => ({
  vermittlerAngebotFuer: () => ({ preisMin: 10, preisMax: 12 }),
  bucheVermittler: (gs: any, input: { activePlayerId: string }) => {
    welt.vermittler.push(input.activePlayerId);
    return { ok: true, gameState: { ...gs } };
  },
}));
vi.mock("@/lib/market/transferliste", () => ({
  TRANSFERLISTE_KERN: 6,
  steuertKiTeam: (_gs: unknown, teamId: string) => teamId !== "MENSCH",
  setzeAufTransferliste: (gs: any) => ({ ok: true, gameState: gs }),
  alleTransferlisten: () => welt.liste,
}));
vi.mock("@/lib/market/transferliste-markt", () => ({ ausgeschriebenerPreis: (_gs: unknown, _teamId: string, playerId: string) => welt.liste.find((e) => e.playerId === playerId)?.preis ?? null }));
vi.mock("@/lib/market/erwarteter-kader", () => ({ KI_OFFENE_LUECKEN: 1, kiAbgabeErlaubt: () => welt.abgabeErlaubt, platzAmWechsel: () => true }));
vi.mock("@/lib/market/vorvertrag-lesen", () => ({ nurNochAbloesefrei: () => false }));
vi.mock("@/lib/market/unverkaeuflich", () => ({ istUnverkaeuflich: () => false }));
vi.mock("@/lib/marketing/marketing-kontext", () => ({ istVerletzt: (_gs: unknown, playerId: string) => welt.verletzt.has(playerId) }));
vi.mock("@/lib/foundation/entwicklungsplaetze-kader", () => ({ entwicklungsKaderVon: () => ({ belegtIds: [] }) }));
vi.mock("@/lib/marktwert/marktwert-spielstand", () => ({ preisVertragFuer: (_gs: unknown, spieler: { mw: number; gehalt: number }) => ({ marketValue: spieler.mw, salary: spieler.gehalt }) }));

import { FEHLKAUF, fehlkaufKandidaten, kiFehlkaufAbschluss } from "@/lib/ai/ki-fehlkauf";

/** Zwoelf Spieler je Klub: p0 bis p5 sind der Kern (hoher Marktwert), p6 bis p11 die Ergaenzung. `bank` sitzt immer draussen, alle anderen spielen jeden Spieltag. */
function stand(opt: { spieltage?: number; teams?: string[]; bank?: string[] } = {}) {
  const spieltage = opt.spieltage ?? 5;
  const teams = opt.teams ?? ["K1"];
  const bank = new Set(opt.bank ?? ["K1-p7"]);
  const players = teams.flatMap((t) => Array.from({ length: 12 }, (_, i) => ({ id: `${t}-p${i}`, name: `${t}-p${i}`, mw: i < 6 ? 30 - i : 8, gehalt: 3 })));
  const matchdayIds = Array.from({ length: 20 }, (_, i) => `md-${i + 1}`);
  return {
    gamePhase: "season_active",
    season: { id: "season-1", matchdayIds },
    matchdayState: { matchdayId: `md-${spieltage + 1}` },
    teams: teams.map((teamId) => ({ teamId })),
    players,
    rosters: players.map((p) => ({ id: `r-${p.id}`, playerId: p.id, teamId: p.id.split("-")[0] })),
    transferHistory: [],
    seasonState: {
      matchdayResults: Array.from({ length: spieltage }, (_, i) => ({ id: `e-${i}`, seasonId: "season-1", matchdayId: `md-${i + 1}` })),
      playerDisciplinePerformances: Array.from({ length: spieltage }, (_, i) => players.filter((p) => !bank.has(p.id)).map((p) => ({ matchdayResultId: `e-${i}`, playerId: p.id, finalPlayerScore: 50 }))).flat(),
      injuryEvents: [],
    },
  } as any;
}

beforeEach(() => {
  welt.aktiv = true;
  welt.fenster = false;
  welt.abgabeErlaubt = true;
  welt.verletzt.clear();
  welt.bieter = new Map();
  welt.zusagen.length = 0;
  welt.vermittler.length = 0;
  welt.ziele = [];
  welt.gesehen.length = 0;
  welt.liste = [];
});

describe("Fehlkauf erkennen", () => {
  it("wer nur draussen sitzt und Gehalt bindet, ist ein Fehlkauf", () => {
    expect(fehlkaufKandidaten(stand(), "K1")).toMatchObject([{ playerId: "K1-p7", grund: "sitzt" }]);
  });

  it("vor dem fuenften gewerteten Spieltag urteilt niemand", () => {
    expect(fehlkaufKandidaten(stand({ spieltage: FEHLKAUF.abSpieltag - 1 }), "K1")).toEqual([]);
  });

  it("die wichtigsten Spieler und Verletzte bleiben", () => {
    expect(fehlkaufKandidaten(stand({ bank: ["K1-p0"] }), "K1")).toEqual([]);
    welt.verletzt.add("K1-p7");
    expect(fehlkaufKandidaten(stand(), "K1")).toEqual([]);
  });

  it("ein Neuzugang bekommt erst seine Zeit", () => {
    const gs = stand({ spieltage: 8 });
    gs.transferHistory = [{ seasonId: "season-1", transferType: "buy", toTeamId: "K1", playerId: "K1-p7", matchdayId: "md-6" }];
    expect(fehlkaufKandidaten(gs, "K1")).toEqual([]);
  });
});

describe("Fehlkauf abgeben", () => {
  it("sagt ihn dem besten Klub mit Bedarf fest zu, zum Preis in der Vermittlerspanne", () => {
    welt.bieter.set("K1-p7", [{ teamId: "K2", zb: 30 }]);
    const { gameState, bericht } = kiFehlkaufAbschluss(stand());
    expect(bericht.zugesagt).toMatchObject([{ teamId: "K1", kaeuferTeamId: "K2", preis: 12 }]);
    expect(gameState.seasonState.angebote).toMatchObject([{ playerId: "K1-p7", status: "angenommen" }]);
    expect(welt.vermittler).toEqual([]);
  });

  it("mit festem Verkauf sucht er Ersatz, als waere der Spieler schon weg, und speichert nur das Angebot", () => {
    welt.bieter.set("K1-p7", [{ teamId: "K2", zb: 30 }]);
    welt.ziele = [{ teamId: "K1", playerId: "K3-p2", zb: 9 }];
    const vorher = stand();
    const { gameState, bericht } = kiFehlkaufAbschluss(vorher);
    expect(welt.gesehen[0]).not.toContain("K1-p7");
    expect(gameState.rosters).toEqual(vorher.rosters);
    expect(gameState.seasonState.angebote).toMatchObject([{ playerId: "K1-p7", status: "angenommen" }, { kaeuferTeamId: "K1", playerId: "K3-p2", status: "offen" }]);
    expect(bericht.zugesagt[0]).toMatchObject({ ersatzPlayerId: "K3-p2" });
  });

  it("zuerst schaut er auf die Transferliste und bietet den ausgeschriebenen Preis", () => {
    welt.bieter.set("K1-p7", [{ teamId: "K2", zb: 30 }]);
    welt.liste = [{ teamId: "K3", playerId: "K3-p8", preis: 7.5 }];
    welt.bieter.set("K3-p8", [{ teamId: "K1", zb: 11 }]);
    welt.ziele = [{ teamId: "K1", playerId: "K3-p2", zb: 9 }];
    const { bericht } = kiFehlkaufAbschluss(stand());
    expect(bericht.zugesagt[0]).toMatchObject({ ersatzPlayerId: "K3-p8" });
    expect(welt.zusagen.at(-1)).toEqual({ kaeuferTeamId: "K1", playerId: "K3-p8", betrag: 7.5 });
  });

  it("nach einer Absage versucht er es spaeter beim naechsten Ziel", () => {
    welt.bieter.set("K1-p7", [{ teamId: "K2", zb: 30 }]);
    welt.ziele = [{ teamId: "K1", playerId: "K3-p2", zb: 9 }];
    const erster = kiFehlkaufAbschluss(stand()).gameState;
    erster.seasonState.angebote = erster.seasonState.angebote!.map((a) => (a.playerId === "K3-p2" ? { ...a, status: "abgelehnt" as const } : a));
    welt.ziele = [{ teamId: "K1", playerId: "K3-p3", zb: 9 }];
    const zweiter = kiFehlkaufAbschluss(erster);
    expect(zweiter.bericht.gelistet).toEqual([]);
    expect(zweiter.gameState.seasonState.kiFehlkaufBuch!.liste).toMatchObject([{ ersatzPlayerId: "K3-p3", ersatzVersuche: 2 }]);
  });

  it("wer schon fest vergeben ist, wird nicht ueberboten", () => {
    welt.bieter.set("K1-p7", [{ teamId: "K2", zb: 30 }]);
    welt.ziele = [{ teamId: "K1", playerId: "K1-p7", zb: 9 }];
    const { bericht } = kiFehlkaufAbschluss(stand());
    expect(bericht.zugesagt[0]!.ersatzPlayerId).toBeUndefined();
  });

  it("ohne Abnehmer steht er beim Vermittler", () => {
    const { bericht } = kiFehlkaufAbschluss(stand());
    expect(bericht.zugesagt).toEqual([]);
    expect(welt.vermittler).toEqual(["r-K1-p7"]);
  });

  it("ein Kaeufer nimmt je Durchgang nur einen Fehlkauf", () => {
    welt.bieter.set("K1-p7", [{ teamId: "K9", zb: 30 }]);
    welt.bieter.set("K2-p7", [{ teamId: "K9", zb: 30 }]);
    const { bericht } = kiFehlkaufAbschluss(stand({ teams: ["K1", "K2"], bank: ["K1-p7", "K2-p7"] }));
    expect(bericht.zugesagt).toHaveLength(1);
    expect(bericht.gelistet).toHaveLength(2);
  });

  it("je Halbserie nur eine Korrektur", () => {
    const erster = kiFehlkaufAbschluss(stand({ bank: ["K1-p7", "K1-p8"] }));
    expect(erster.bericht.gelistet).toHaveLength(1);
    expect(kiFehlkaufAbschluss(erster.gameState).bericht.gelistet).toEqual([]);
  });

  it("nichts im offenen Fenster, ohne Regel, fuer Menschen oder wenn der Kader zu klein wuerde", () => {
    const gs = stand();
    welt.fenster = true;
    expect(kiFehlkaufAbschluss(gs).gameState).toBe(gs);
    welt.fenster = false;
    welt.aktiv = false;
    expect(kiFehlkaufAbschluss(gs).gameState).toBe(gs);
    welt.aktiv = true;
    welt.abgabeErlaubt = false;
    expect(kiFehlkaufAbschluss(gs).gameState).toBe(gs);
    welt.abgabeErlaubt = true;
    const mensch = stand({ teams: ["MENSCH"], bank: ["MENSCH-p7"] });
    expect(kiFehlkaufAbschluss(mensch).gameState).toBe(mensch);
  });
});
