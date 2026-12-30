import { describe, expect, it, vi } from "vitest";

import type { GameState, LigaDraftZustand } from "@/lib/data/olyDataTypes";

const mocks = vi.hoisted(() => ({ topf: 400 as number | undefined, aktiv: true, frei: 300 }));

vi.mock("@/lib/finance/vorstand-budget-gespraech", () => ({
  lesBudgetVereinbarung: () => (mocks.topf == null ? null : { transferTopf: mocks.topf }),
}));
vi.mock("@/lib/finance/vorstand-budgetfreigabe", () => ({ kaufRahmen: () => ({ abloeseFrei: mocks.frei }) }));
vi.mock("@/lib/resolve/draft-restgeld", () => ({ draftRestgeldAktivFuer: () => mocks.aktiv }));

import { autoDraftPlanFuer, teurererSchlusspick } from "@/lib/draft/liga-draft-ki";

const draft = (art: "mensch" | "ki", startKasse = 500) =>
  ({ teams: { "M-M": { art, startKasse, startKaderIds: [] } }, verlauf: [] }) as unknown as LigaDraftZustand;
const stand = { rosters: [], teams: [{ teamId: "M-M", cash: 0 }], transferHistory: [] } as unknown as GameState;

describe("Restgeld beim Auto-Draft", () => {
  it("plant beim Menschen mit 90 % des Budgets, nie mehr als die Startkasse", () => {
    Object.assign(mocks, { topf: 400, aktiv: true });
    expect(autoDraftPlanFuer(stand, draft("mensch"), "M-M")).toEqual({ planKasse: 360, rest: 40 });
    expect(autoDraftPlanFuer(stand, draft("mensch", 200), "M-M")).toEqual({ planKasse: 180, rest: 20 });
  });

  it("nimmt ohne Budget-Gespräch die Freigabe zu Draft-Beginn", () => {
    Object.assign(mocks, { topf: undefined, aktiv: true, frei: 300 });
    expect(autoDraftPlanFuer(stand, draft("mensch"), "M-M")).toEqual({ planKasse: 270, rest: 30 });
  });

  it("lässt KI-Klubs und alte Spiele wie bisher", () => {
    Object.assign(mocks, { topf: 400, aktiv: true });
    expect(autoDraftPlanFuer(stand, draft("ki"), "M-M")).toBeNull();
    mocks.aktiv = false;
    expect(autoDraftPlanFuer(stand, draft("mensch"), "M-M")).toEqual({ planKasse: 400, rest: 0 });
    mocks.topf = undefined;
    expect(autoDraftPlanFuer(stand, draft("mensch"), "M-M")).toBeNull();
  });
});

describe("Restgeld: letzter Pick stockt auf", () => {
  const s = (playerId: string, marketValue: number, salary = 1) => ({ playerId, marketValue, salary });
  const pool = [s("klein", 5), s("mittel", 20), s("gross", 30), s("zu-teuer", 50), s("gehalt", 34, 20)];
  const basis = { best: pool[0]!, pool, offenePlaetze: 1, frei: 35, gehaltFrei: 10 };

  it("nimmt den teuersten, der in Geld und Gehalt passt", () => {
    expect(teurererSchlusspick(basis)?.playerId).toBe("gross");
  });

  it("ändert nichts vor dem letzten Platz oder ohne freies Geld", () => {
    expect(teurererSchlusspick({ ...basis, offenePlaetze: 2 })).toBeNull();
    expect(teurererSchlusspick({ ...basis, offenePlaetze: 0 })).toBeNull();
    expect(teurererSchlusspick({ ...basis, frei: 5 })).toBeNull();
  });
});
