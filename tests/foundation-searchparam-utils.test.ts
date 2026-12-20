import { describe, expect, it } from "vitest";

import { ersterStringParam } from "@/lib/foundation/searchparam-utils";

describe("ersterStringParam", () => {
  it("laesst einen einzelnen String unveraendert", () => {
    expect(ersterStringParam("abc")).toBe("abc");
  });

  it("laesst undefined unveraendert", () => {
    expect(ersterStringParam(undefined)).toBeUndefined();
  });

  it("nimmt bei einem doppelt vorkommenden Query-Parameter den ersten Wert statt eines Arrays", () => {
    // GEMELDET (`wp4g7o`): `?saveId=a&saveId=b` macht aus `searchParams.saveId` bei Next.js ein
    // Array -- `readFoundationInitial` rief darauf `.trim()` auf und warf
    // "TypeError: b.trim is not a function", weil Arrays kein `.trim()` haben.
    expect(ersterStringParam(["a", "b"])).toBe("a");
  });

  it("liefert undefined fuer ein leeres Array", () => {
    expect(ersterStringParam([])).toBeUndefined();
  });

  it("verhindert genau die gemeldete TypeError: .trim() auf einem Array schlaegt fehl, auf dem Ergebnis von ersterStringParam nicht", () => {
    const doppelterQueryWert: string | string[] = ["a", "b"];
    // Der ungeschuetzte Weg, der vor dem Fix in `readFoundationInitial` lief:
    expect(() => (doppelterQueryWert as unknown as { trim(): string }).trim()).toThrow(TypeError);
    // Mit dem Fix davor geschaltet, lauft dieselbe .trim()-Zeile ohne Fehler.
    expect(() => ersterStringParam(doppelterQueryWert)!.trim()).not.toThrow();
  });
});
