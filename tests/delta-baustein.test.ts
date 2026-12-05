import { describe, expect, it } from "vitest";

import { deltaKlasse, deltaTon, formatDelta } from "@/components/foundation/broadcast/Delta";

describe("Delta-Baustein (Plus gruen, Minus rot, Null neutral)", () => {
  it("formatiert mit Komma und Vorzeichen", () => {
    expect(formatDelta(4.83)).toBe("+4,8");
    expect(formatDelta(-4.26)).toBe("−4,3");
    expect(formatDelta(0.02)).toBe("±0,0");
    expect(formatDelta(12, 0)).toBe("+12");
  });
  it("waehlt den Ton, auch umgekehrt fuer Kosten", () => {
    expect(deltaTon(1)).toBe("plus");
    expect(deltaTon(-1)).toBe("minus");
    expect(deltaTon(0.01)).toBe("null");
    expect(deltaTon(-1, 0.05, true)).toBe("plus");
  });
  it("traegt zwei Klassen, damit Seitenregeln die Farbe nicht schlucken", () => {
    expect(deltaKlasse(2)).toBe("bc-delta bc-plus");
    expect(deltaKlasse(-2)).toBe("bc-delta bc-minus");
  });
});
