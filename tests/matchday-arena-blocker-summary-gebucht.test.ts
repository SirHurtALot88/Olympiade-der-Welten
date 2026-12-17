import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

import { buildMatchdayArenaBlockerSummary } from "@/lib/foundation/matchday-arena-blocker-summary";
import * as readinessModule from "@/lib/foundation/matchday-arena-readiness";

// Spieltag 9 (17.12.): ein KI-Team mit unvollständiger Aufstellung machte die Vorschau „incomplete_lineups“ und warf das
// menschliche Team nach der Wertung beider Disziplinen aus der Arena zurück auf die Taktik.
describe("Arena-Sperre aus der Vorschau gilt nur vor der Buchung", () => {
  const bereit = (hasResults: boolean) =>
    ({
      isReady: true,
      blocker: null,
      hasResults,
      openLineupSlots: 0,
    }) as unknown as ReturnType<typeof readinessModule.getMatchdayArenaReadiness>;

  it("vor der Buchung sperrt der Vorschau-Status die Arena wie bisher", () => {
    const spy = vi.spyOn(readinessModule, "getMatchdayArenaReadiness").mockReturnValue(bereit(false));
    const summary = buildMatchdayArenaBlockerSummary({
      gameState: {} as never,
      activeTeamId: "D-P",
      resolvePreviewStatus: "incomplete_lineups",
    });
    expect(summary.isArenaReady).toBe(false);
    expect(summary.reasons).toContain("resolve_status:incomplete_lineups");
    spy.mockRestore();
  });

  it("nach der Buchung sperrt er nicht mehr (Weiter führt nicht zurück zur Taktik)", () => {
    const spy = vi.spyOn(readinessModule, "getMatchdayArenaReadiness").mockReturnValue(bereit(true));
    const summary = buildMatchdayArenaBlockerSummary({
      gameState: {} as never,
      activeTeamId: "D-P",
      resolvePreviewStatus: "incomplete_lineups",
    });
    expect(summary.isArenaReady).toBe(true);
    expect(summary.reasons).toEqual([]);
    spy.mockRestore();
  });

  it("Quelltext: die Ausnahme hängt an hasResults", () => {
    const quelle = readFileSync("lib/foundation/matchday-arena-blocker-summary.ts", "utf8");
    expect(quelle).toContain("readiness.hasResults ? []");
  });
});
