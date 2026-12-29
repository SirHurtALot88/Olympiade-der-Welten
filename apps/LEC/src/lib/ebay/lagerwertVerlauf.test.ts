import { describe, expect, it } from "vitest";
import { berechneLagerwert, wochenStart } from "./lagerwertVerlauf";
import type { EbayListing } from "./trading";

const l = (price: number | null, quantity: number | null): EbayListing => ({ itemId: "1", title: "x", price, quantity, watchCount: 0 });

describe("Lagerwert der aktiven Angebote", () => {
  it("rechnet Angebote, Preis × Menge und Stück", () => {
    const p = berechneLagerwert([l(2, 3), l(10, 1), l(5, null)], new Date("2026-01-05T10:00:00Z"));
    expect(p).toMatchObject({ angebote: 3, gesamt: 21, gesamtOhneMenge: 17, stueck: 5, quelle: "auto" });
  });
  it("Wochenwechsel ist Montag 0 Uhr Berliner Zeit", () => {
    expect(wochenStart(new Date("2026-01-06T12:00:00Z"))).toBe("2026-01-05");
    expect(wochenStart(new Date("2026-01-11T23:30:00Z"))).toBe("2026-01-12");
    expect(wochenStart(new Date("2026-01-11T22:30:00Z"))).toBe("2026-01-05");
  });
});
