import { describe, expect, it } from "vitest";
import { normalisiereRassenName, normalisiereSpielerRasse } from "@/lib/players/rasse-umbenennung";

describe("Rasse Fish heißt Aqua (Chris 20.12.)", () => {
  it("schreibt den alten Namen Fish beim Laden in Aqua um", () => {
    expect(normalisiereRassenName("Fish")).toBe("Aqua");
  });

  it("lässt alle anderen Rassen unverändert", () => {
    expect(normalisiereRassenName("Aqua")).toBe("Aqua");
    expect(normalisiereRassenName("Human")).toBe("Human");
  });

  it("ist idempotent und ändert das Originalobjekt nicht", () => {
    const original = { id: "player-2984-vip-wal", race: "Fish" };
    const einmal = normalisiereSpielerRasse(original);
    expect(einmal.race).toBe("Aqua");
    expect(original.race).toBe("Fish");
    expect(normalisiereSpielerRasse(einmal)).toBe(einmal);
  });

  it("gibt Objekte ohne Rasse unverändert zurück", () => {
    const ohne = { id: "x" };
    expect(normalisiereSpielerRasse(ohne)).toBe(ohne);
  });
});
