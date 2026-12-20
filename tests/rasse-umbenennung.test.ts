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

describe("Riley Le Rogue ist Mensch (Chris 20.12.)", () => {
  it("korrigiert Unknown beim Laden auf Human, auch im Baseline-Katalog", () => {
    expect(normalisiereSpielerRasse({ id: "player-0154-riley-le-rouge", race: "Unknown" }).race).toBe("Human");
    expect(normalisiereSpielerRasse({ playerId: "player-0154-riley-le-rouge", race: "Unknown" }).race).toBe("Human");
  });

  it("lässt den anderen Riley (Elf) unverändert", () => {
    expect(normalisiereSpielerRasse({ id: "player-0263-riley", race: "Elf" }).race).toBe("Elf");
  });
});
