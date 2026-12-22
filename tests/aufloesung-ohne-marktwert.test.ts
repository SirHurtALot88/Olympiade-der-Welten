/**
 * Stempel `aufloesungOhneMarktwert` (22.12.): die Vertragsaufloesung auf Spielerwunsch bringt keinen Marktwert mehr, das Team zahlt nur den nicht
 * erlassenen Teil des Restgehalts. Reicht die Kasse nicht, bleibt der Spieler. Ohne den Stempel bleibt alles wie zuvor.
 */
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/market/transfermarkt-sale-factor", () => ({
  buildTransfermarktSaleFactorBreakdown: () => ({ salePrice: 40 }),
  normalizeVisibleRosterMoney: (value: number | null) => value,
}));
vi.mock("@/lib/foundation/player-economy-contract", () => ({
  resolvePlayerEconomyContract: () => ({ marketValue: 30, purchasePrice: 30 }),
}));

const { acceptContractDissolution, buildContractDissolutionOffers } = await import("@/lib/morale/contract-dissolution-service");
const { decideAiContractDissolution } = await import("@/lib/morale/ai-contract-dissolution-service");

const STEMPEL = { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" };

function spielstand(input: { neu: boolean; cash?: number }) {
  return {
    season: { id: "season-1", matchdayIds: ["md-1"] },
    players: [{ id: "p1", name: "Bumblecrank" }],
    rosters: [{ teamId: "C-C", playerId: "p1", contractLength: 3, salary: 5 }],
    teams: [{ teamId: "C-C", cash: input.cash ?? 100 }],
    transferHistory: [],
    seasonState: { seasonId: "season-1", ...(input.neu ? { aufloesungOhneMarktwert: STEMPEL } : {}) },
  } as never;
}

const angebot = (gs: never) =>
  buildContractDissolutionOffers({ gameState: gs, teamId: "C-C", seasonId: "season-1", saveId: "s", moraleByPlayerId: { p1: 20 } })[0];

const nimmAn = (gs: never) =>
  acceptContractDissolution({ gameState: gs, offer: angebot(gs), seasonId: "season-1", saveId: "s", decidedAt: "2026-12-22T00:00:00.000Z" }) as never as {
    teams: Array<{ cash: number }>;
    rosters: unknown[];
    transferHistory: Array<{ fee: number; netCashImpact: number; marketValue: number }>;
    seasonState: { contractDissolutions?: unknown[] };
  };

describe("Vertragsaufloesung ohne Marktwert", () => {
  it("ohne Stempel: Erloes minus zahlbarer Rest (wie bisher)", () => {
    const gs = spielstand({ neu: false });
    const offer = angebot(gs);
    expect(offer.salePrice).toBe(40);
    expect(offer.ohneMarktwert).toBeUndefined();
    expect(nimmAn(gs).teams[0].cash).toBeCloseTo(100 + 40 - offer.payableBuyout, 2);
  });

  it("mit Stempel: kein Erloes, nur der nicht erlassene Rest geht ab, Kasse = Buchung", () => {
    const gs = spielstand({ neu: true });
    const offer = angebot(gs);
    expect(offer.salePrice).toBe(0);
    expect(offer.kasseReicht).toBe(true);
    // Restlaufzeit 3: zwei Jahre a 5 sind offen, ein Teil davon ist erlassen.
    expect(offer.openBuyout).toBe(10);
    expect(offer.payableBuyout).toBeGreaterThan(0);
    expect(offer.payableBuyout).toBeLessThan(10);
    const danach = nimmAn(gs);
    expect(danach.teams[0].cash).toBeCloseTo(100 - offer.payableBuyout, 2);
    expect(danach.rosters).toEqual([]);
    expect(danach.transferHistory[0].fee).toBe(0);
    expect(danach.transferHistory[0].netCashImpact).toBeCloseTo(-offer.payableBuyout, 2);
    expect(danach.transferHistory[0].marketValue).toBe(30);
  });

  it("mit Stempel und zu wenig Geld: der Spieler bleibt, nichts wird gebucht oder protokolliert", () => {
    const gs = spielstand({ neu: true, cash: 1 });
    expect(angebot(gs).kasseReicht).toBe(false);
    const danach = nimmAn(gs);
    expect(danach.teams[0].cash).toBe(1);
    expect(danach.rosters).toHaveLength(1);
    expect(danach.transferHistory).toEqual([]);
    expect(danach.seasonState.contractDissolutions).toBeUndefined();
  });

  it("sagt 'wird noch unzufriedener' nur, wenn es eine gespeicherte Moral gibt, die sinken kann", () => {
    const ohne = spielstand({ neu: true });
    expect(angebot(ohne).moralSinkt).toBe(false);
    const mit = { ...(ohne as object), playerMoraleState: [{ playerId: "p1", teamId: "C-C", morale: 25 }] } as never;
    expect(angebot(mit).moralSinkt).toBe(true);
  });

  it("KI rechnet mit dem neuen Betrag und nimmt auch bei geplantem Verkauf nicht blind an", () => {
    const basis = {
      marketValue: 30,
      salary: 5,
      remainingYears: 2,
      purchasePrice: 30,
      qualityShareInTeam: 1,
      ratingValue: 30,
      rosterBefore: 12,
      playerMin: 10,
      playerOpt: 12,
      cashBefore: 100,
      renewal: { wouldRenew: false, renewalSalary: null, renewalLength: 2, verkaufGeplant: true },
    };
    const neu = decideAiContractDissolution({ ...basis, offer: angebot(spielstand({ neu: true })) });
    expect(neu.netCash).toBeLessThan(0);
    expect(neu.decision).toBe("declined");
    const alt = decideAiContractDissolution({ ...basis, offer: angebot(spielstand({ neu: false })) });
    expect(alt.decision).toBe("accepted");
    expect(alt.reason).toBe("verkauf_geplant");
  });
});
