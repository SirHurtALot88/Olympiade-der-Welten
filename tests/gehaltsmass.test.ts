import { describe, expect, it } from "vitest";

import { lohnGebietNachziehen } from "@/lib/contracts/gehaltskurve";
import { GEHALTSMASS_TEIL, kaderBandAbstand, verlaengerungsKonjunkturFuer } from "@/lib/contracts/gehaltsmass";
import type { GameState } from "@/lib/data/olyDataTypes";
import { AUFLOESUNG_RUHE_TEIL } from "@/lib/morale/ai-contract-dissolution-service";
import { MENSCHEN_NACHRUESTBAR, MENSCHEN_TEILE } from "@/lib/resolve/menschen-regel";

const kader = (n: number) => Array.from({ length: 20 }, () => n);

describe("Gehaelter mit Mass", () => {
  it("laesst den Lohnregler zwischen 14 und 18 Spielern ruhen", () => {
    for (const n of [14, 16, 18]) expect(kaderBandAbstand(kader(n), kader(n))).toBe(0);
    expect(kaderBandAbstand(kader(19), kader(19))).toBe(1);
    expect(kaderBandAbstand(kader(12), kader(12))).toBe(-2);
  });

  it("zieht eine hohe Lohnhoehe bei vollen Kadern sanft zur Mitte statt sie weiter zu heben", () => {
    const danach = lohnGebietNachziehen(1.135, kaderBandAbstand(kader(16), kader(16)), 0);
    expect(danach).toBeLessThan(1.135);
    expect(danach).toBeGreaterThan(1.12);
  });

  it("aendert ohne den Teil keine Verlaengerung", () => {
    expect(verlaengerungsKonjunkturFuer({ seasonState: {} } as unknown as GameState)).toBe(1);
  });

  it("gibt beide Teile neuen Spielen und ruestet sie nach", () => {
    for (const teil of [GEHALTSMASS_TEIL, AUFLOESUNG_RUHE_TEIL]) {
      expect(MENSCHEN_TEILE).toContain(teil);
      expect(MENSCHEN_NACHRUESTBAR).toContain(teil);
    }
  });
});
