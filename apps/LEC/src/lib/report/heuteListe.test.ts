import { describe, expect, it } from "vitest";
import { inHeuteListe } from "./heuteMarkt";

describe("inHeuteListe", () => {
  const ok = { hidden: false, ebayEndedAt: null, delistMarkedAt: null, ebayActive: true };
  it("zeigt normale und unbekannte Artikel", () => {
    expect(inHeuteListe(ok)).toBe(true);
    expect(inHeuteListe({ ...ok, ebayActive: null })).toBe(true);
    expect(inHeuteListe(undefined)).toBe(true);
  });
  it("blendet ausgeblendete, vorgemerkte, beendete und nicht aktive aus", () => {
    expect(inHeuteListe({ ...ok, hidden: true })).toBe(false);
    expect(inHeuteListe({ ...ok, delistMarkedAt: "2026-12-01T00:00:00Z" })).toBe(false);
    expect(inHeuteListe({ ...ok, ebayEndedAt: "2026-12-01T00:00:00Z" })).toBe(false);
    expect(inHeuteListe({ ...ok, ebayActive: false })).toBe(false);
  });
});
