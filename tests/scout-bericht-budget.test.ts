/** Restgehalt im Scout-Bericht: im Startdraft die empfohlene Zahl aus „Geld in der Liga“, sonst der normale Gehaltsrahmen. */
import { describe, expect, it, vi } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { scoutBerichtBudgetFuer } from "@/lib/scouting/scout-bericht-budget";

vi.mock("@/lib/finance/gehaltsgeld", () => ({ gehaltsgeldFuer: () => ({ gedeckelt: true, budget: 50, gebunden: 30, wunsch: 12, kader: 10 }) }));
vi.mock("@/lib/finance/liga-geld", () => ({ draftGeldLageFuer: () => ({ empfohlen: 40 }) }));

const stand = (status?: "laeuft" | "fertig") => ({ seasonState: { ligaDraft: status ? { status } : undefined } }) as unknown as GameState;

describe("Scout-Bericht: Restgehalt", () => {
  it("nimmt im laufenden Startdraft dieselbe empfohlene Zahl wie Draft und Vorstandsgespräch", () => {
    expect(scoutBerichtBudgetFuer(stand("laeuft"), "a")).toEqual({ empfohlen: 40, gebunden: 30, rest: 10, offen: 2 });
  });

  it("nimmt außerhalb des Startdrafts den normalen Gehaltsrahmen", () => {
    expect(scoutBerichtBudgetFuer(stand("fertig"), "a")?.empfohlen).toBe(50);
    expect(scoutBerichtBudgetFuer(stand(), "a")?.empfohlen).toBe(50);
  });
});
