/**
 * KI_NACHWUCHS (22.12., Stempel `kiNachwuchs`): KI-Klubs holen junge Spieler nach Ausrichtung und Kasse, schuetzen sie bis 23 und merken auch abloesefreie Spieler vor.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

const alter = new Map<string, number>();
vi.mock("@/lib/alter/lebenslauf", () => ({ alterVonSpieler: (_gs: unknown, id: string) => alter.get(id) ?? null }));
const neigung = new Map<string, number>();
vi.mock("@/lib/foundation/team-development-tendency", () => ({
  getTeamDevelopmentTendency: (input: { team: { teamId: string } }) => ({ score: neigung.get(input.team.teamId) ?? 0, reason: "" }),
}));
const kauf = vi.hoisted(() => ({ gehalt: 2, kasse: 100, kaeufe: [] as Array<{ teamId: string; playerId: string }>, staat: null as null | { rosters: unknown[] } }));
vi.mock("@/lib/market/transfermarkt-local-service", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  previewLocalTransfermarktBuy: () => ({ canBuy: true, cashBefore: kauf.kasse, purchasePrice: 0, salary: kauf.gehalt, handgeld: null }),
  executeLocalTransfermarktBuy: (p: { teamId: string; playerId: string }) => {
    kauf.kaeufe.push({ teamId: p.teamId, playerId: p.playerId });
    kauf.staat!.rosters = [...kauf.staat!.rosters, { teamId: p.teamId, playerId: p.playerId }];
    return { canBuy: true, transferCreated: true };
  },
}));

import { fuehreKiNachwuchsAus } from "@/lib/ai/ai-nachwuchs-service";
import { nachwuchsSchutzIds, nachwuchsWunschVon } from "@/lib/ai/ki-nachwuchs";
import { planeKiVormerkungen } from "@/lib/ai/ki-vormerken";

const MD = Array.from({ length: 20 }, (_, i) => `matchday-${i + 1}`);
const NORMAL = 14; // ohne Kader-Regel-Stempel

type Spieler = { id: string; alter: number; mw: number };

function spielstand(opt: { kader?: Spieler[]; frei?: Spieler[]; regel?: "neu" | "alt"; spieltag?: number; mensch?: boolean; wuensche?: unknown[]; teams?: string[]; freiPot?: number; kaderPot?: number } = {}) {
  const kader = opt.kader ?? Array.from({ length: 12 }, (_, i) => ({ id: `k${i}`, alter: 28, mw: 50 + i }));
  const frei = opt.frei ?? [{ id: "f1", alter: 19, mw: 5 }, { id: "f2", alter: 21, mw: 8 }, { id: "f3", alter: 30, mw: 1 }];
  alter.clear();
  for (const s of [...kader, ...frei]) alter.set(s.id, s.alter);
  const spieltag = opt.spieltag ?? 4;
  const stempel = (format: string) => ({ seasonId: "season-2", wechsel: [{ ab: null, format }] });
  const teams = opt.teams ?? ["K1"];
  return {
    gamePhase: "season_active",
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-2", currentMatchday: spieltag, matchdayIds: MD },
    matchdayState: { matchdayId: MD[spieltag - 1], status: "planning" },
    seasonState: {
      seasonId: "season-2",
      matchdayResults: [],
      entwicklungsplaetze: stempel("neu"),
      kiNachwuchs: { ...stempel(opt.regel ?? "neu"), ursprung: "neu" },
      transferMitte: stempel("neu"),
      transferWechsel: stempel("neu"),
      transferImmer: stempel("neu"),
      kiVormerken: stempel("neu"),
      kaufVormerkungen: [],
      transferWishlist: opt.wuensche ?? [],
    },
    teams: teams.map((teamId) => ({ teamId, name: teamId, cash: 100, rosterLimit: NORMAL, humanControlled: opt.mensch ?? false })),
    teamIdentities: teams.map((teamId) => ({ teamId, playerOpt: 12, playerMin: 10 })),
    players: [...kader, ...frei].map((s) => ({ id: s.id, name: s.id, marketValue: s.mw, disciplineRatings: {} })),
    playerPotential: [
      ...frei.map((s) => ({ playerId: s.id, hiddenPotentialScore: opt.freiPot ?? 80 })),
      ...(opt.kaderPot == null ? [] : kader.map((s) => ({ playerId: s.id, hiddenPotentialScore: opt.kaderPot! }))),
    ],
    rosters: kader.map((s) => ({ teamId: teams[0], playerId: s.id })),
    transferHistory: [],
    logs: [],
  } as never;
}

const persistence = (gs: unknown) => ({ getSaveById: () => ({ gameState: gs }) }) as never;

afterEach(() => {
  neigung.clear();
  kauf.kaeufe = [];
  kauf.gehalt = 2;
  kauf.kasse = 100;
});

describe("Nachwuchs-Wunsch", () => {
  it("Ausbildungsklub will beide Plaetze und zielt ueber das Normalmaximum, hoechstens Normalmaximum + 2", () => {
    neigung.set("K1", 1);
    expect(nachwuchsWunschVon(spielstand(), "K1")).toMatchObject({ plaetze: 2, abKader: 12, zielKader: NORMAL + 2 });
  });

  it("Menschen-Teams und der Rueckweg alt bleiben unberuehrt", () => {
    neigung.set("K1", 1);
    expect(nachwuchsWunschVon(spielstand({ mensch: true }), "K1")).toBeNull();
    expect(nachwuchsWunschVon(spielstand({ regel: "alt" }), "K1")).toBeNull();
  });

  it("Talente sind bis 23 geschuetzt, mit 24 nicht mehr", () => {
    neigung.set("K1", 1);
    const alte = Array.from({ length: 12 }, (_, i) => ({ id: `k${i}`, alter: 28, mw: 50 + i }));
    const jung = spielstand({ kader: [...alte, { id: "t", alter: 23, mw: 3 }] });
    expect([...nachwuchsSchutzIds(jung, "K1")]).toEqual(["t"]);
    const aelter = spielstand({ kader: [...alte, { id: "t", alter: 24, mw: 3 }] });
    expect([...nachwuchsSchutzIds(aelter, "K1")]).toEqual([]);
  });
});

describe("KI holt Nachwuchs", () => {
  const lauf = (gs: unknown) => {
    kauf.staat = gs as never;
    return fuehreKiNachwuchsAus({ saveId: "s", persistence: persistence(gs) });
  };

  it("holt je Klub und Spieltag hoechstens einen jungen Vereinslosen, nie einen alten", () => {
    neigung.set("K1", 1);
    const gs = spielstand();
    expect(lauf(gs)).toHaveLength(1);
    expect(["f1", "f2"]).toContain(kauf.kaeufe[0]!.playerId);
  });

  it("nicht am ersten Spieltag, nicht mit Rueckweg alt, nicht wenn die Kasse die Gehaelter nicht traegt", () => {
    neigung.set("K1", 1);
    expect(lauf(spielstand({ spieltag: 1 }))).toEqual([]);
    expect(lauf(spielstand({ regel: "alt" }))).toEqual([]);
    kauf.gehalt = 10;
    kauf.kasse = 19;
    expect(lauf(spielstand())).toEqual([]);
  });

  it("nimmt nur, wer mindestens so viel Potenzial verspricht wie die Mitte des eigenen Kaders", () => {
    neigung.set("K1", 0);
    expect(lauf(spielstand({ freiPot: 50, kaderPot: 70 }))).toEqual([]);
    expect(lauf(spielstand({ freiPot: 75, kaderPot: 70 }))).toHaveLength(1);
  });

  it("nicht solange der Hauptkader noch nicht voll ist", () => {
    neigung.set("K1", 1);
    expect(lauf(spielstand({ kader: Array.from({ length: 11 }, (_, i) => ({ id: `k${i}`, alter: 28, mw: 50 })) }))).toEqual([]);
  });
});

describe("Vormerken abloesefreier Spieler", () => {
  const wuensche = [{ id: "w", teamId: "K1", playerId: "f3", ki: { besitzerTeamId: null, stufe: 3, vorsprung: 1, disziplinId: null, abgedeckt: 0, seit: null, stand: null } }];
  const frei = () => ({ preis: 0, kasse: 100 });
  const elf = Array.from({ length: 11 }, (_, i) => ({ id: `k${i}`, alter: 28, mw: 50 }));

  it("mit Regel zaehlt Preis 0, solange der Hauptkader Platz hat; ohne Regel wie vorher gar nicht", () => {
    expect(planeKiVormerkungen(spielstand({ kader: elf, wuensche }), frei).neu).toBe(1);
    expect(planeKiVormerkungen(spielstand({ wuensche }), frei).neu).toBe(0);
    expect(planeKiVormerkungen(spielstand({ kader: elf, wuensche, regel: "alt" }), frei).neu).toBe(0);
  });
});
