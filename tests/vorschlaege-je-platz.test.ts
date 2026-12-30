import { describe, expect, it } from "vitest";

import { vorschlaegeJePlatz } from "@/lib/lineups/vorschlaege-je-platz";

const k = (id: string, wert: number) => ({ id, wert });

describe("vorschlaegeJePlatz", () => {
  it("schlägt jeden Spieler nur einmal vor", () => {
    const v = vorschlaegeJePlatz([
      { key: "a", kandidaten: [k("charity", 68), k("pain", 50)] },
      { key: "b", kandidaten: [k("charity", 61), k("pain", 55)] },
      { key: "c", kandidaten: [k("charity", 63)] },
    ]);
    expect(v.get("a")?.id).toBe("charity");
    expect(v.get("b")?.id).toBe("pain");
    expect(v.has("c")).toBe(false);
  });

  it("nimmt Pausenkandidaten erst zuletzt", () => {
    const v = vorschlaegeJePlatz([{ key: "a", kandidaten: [k("muede", 90), k("fit", 40)] }], (id) => id === "muede");
    expect(v.get("a")?.id).toBe("fit");
  });
});
