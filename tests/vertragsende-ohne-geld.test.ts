/**
 * Stempel `vertragsendeOhneGeld` (22.12.): Vertragsende bringt dem alten Klub nichts, auch nicht beim ersten Draft-Vertrag. Kasse vorher und nachher.
 */
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/market/transfermarkt-sale-factor", () => ({
  buildTransfermarktSaleFactorBreakdown: () => ({ salePrice: 40, baseMarketValue: 30 }),
  normalizeVisibleRosterMoney: (value: number | null) => value,
}));
vi.mock("@/lib/market/transfermarkt-sell-pricing-policy", () => ({
  applySellPricingPolicyToBreakdown: ({ baseBreakdown }: { baseBreakdown: unknown }) => ({ breakdown: baseBreakdown }),
}));
vi.mock("@/lib/foundation/player-economy-contract", () => ({
  resolvePlayerEconomyContract: () => ({ marketValue: 30, purchasePrice: 30 }),
}));

const { vertragsendeBringtAbloese } = await import("@/lib/contracts/vertragsende-abloese");
const { buildContractExitValue } = await import("@/lib/contracts/contract-renewal-service");

const GELD = { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] };
const OHNE = { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" };
const eintrag = { id: "r1", playerId: "p1", teamId: "t1", contractLength: 1, salary: 5, purchasePrice: 30, draftPickS1: true } as never;

const stand = (ohne: boolean) =>
  ({
    season: { id: "season-1", matchdayIds: ["md-1"] },
    rosters: [eintrag],
    seasonState: { seasonId: "season-1", geldKreislauf: GELD, ...(ohne ? { vertragsendeOhneGeld: OHNE } : {}) },
  }) as never;

describe("Vertragsende ohne Geld", () => {
  it("ohne Stempel: der erste Draft-Vertrag bringt wie bisher seinen Wert", () => {
    expect(vertragsendeBringtAbloese(stand(false), eintrag)).toBe(true);
    expect(buildContractExitValue(stand(false), null, eintrag).exitValue).toBe(40);
  });

  it("mit Stempel: 0, auch beim ersten Draft-Vertrag; der Vergleichswert bleibt sichtbar", () => {
    expect(vertragsendeBringtAbloese(stand(true), eintrag)).toBe(false);
    const exit = buildContractExitValue(stand(true), null, eintrag);
    expect(exit.exitValue).toBe(0);
    expect(exit.marketValueAtExit).toBe(30);
  });
});
