/** Reicht das Aufräumen nicht, hält das Vorrechnen den Server nicht bei jedem Klick erneut dafür an (01.01.). */
import { afterEach, describe, expect, it, vi } from "vitest";

const verlangt: number[] = [];
vi.mock("@/lib/persistence/speicher-frei-geben", () => ({
  freierSpeicherMb: (noetigMb: number) => {
    verlangt.push(noetigMb);
    return 800;
  },
}));

import { starteDraftVorrechnung } from "@/lib/draft/draft-vorrechnen";

describe("draft vorrechnen: aufräumen", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("verlangt nach einem vergeblichen Lauf fünf Minuten lang keinen neuen", () => {
    vi.useFakeTimers();
    const klick = () => starteDraftVorrechnung({ persistence: {} as never, saveId: "s", teamId: "t", playerId: "p" });
    expect(klick()).toBe(false);
    expect(klick()).toBe(false);
    vi.advanceTimersByTime(5 * 60_000 + 1);
    expect(klick()).toBe(false);
    expect(verlangt).toEqual([900, 0, 900]);
  });
});
