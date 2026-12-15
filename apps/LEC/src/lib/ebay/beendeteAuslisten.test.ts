import { describe, expect, it } from "vitest";
import { beendeteAuslistenFilter } from "./beendeteAuslisten";

describe("beendete Artikel im Nachtlauf auslisten (Chris 15.12.2026)", () => {
  it("nur beendete, nicht aktive Artikel mit Bestand, noch nicht vorgemerkt, nicht ausgeblendet, seit mindestens einem Tag", () => {
    const now = new Date("2026-12-16T04:00:00Z");
    const f = beendeteAuslistenFilter(now);
    expect(f.ebayActive).toBe(false);
    expect(f.stock).toEqual({ gt: 0 });
    expect(f.delistMarkedAt).toBeNull();
    expect(f.hidden).toBe(false);
    expect(f.ebayEndedAt.lte.toISOString()).toBe("2026-12-15T04:00:00.000Z");
  });
});
