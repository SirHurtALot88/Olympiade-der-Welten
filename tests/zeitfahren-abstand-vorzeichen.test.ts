import { describe, expect, it } from "vitest";
import { mitVorzeichen } from "@/app/foundation/battle-arena/ArenaHudZeitfahren";

describe("Zeitfahren-Tabelle: Abstand mit genau einem Vorzeichen", () => {
  it("Rückstand plus, Vorsprung minus, nie beides", () => {
    expect(mitVorzeichen(2.2)).toBe("+2,2");
    expect(mitVorzeichen(-4.3)).toBe("−4,3");
  });
});
