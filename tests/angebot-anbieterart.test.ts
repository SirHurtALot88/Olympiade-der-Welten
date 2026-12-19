import { describe, expect, it } from "vitest";
import { ANBIETERARTEN, anbieterartAusDaten, anbieterartFuerTeam, istAnbieterart } from "@/lib/market/angebot-anbieterart";

describe("Anbieterart (Transfer-Neubau V0)", () => {
  it("kennt genau drei Arten", () => {
    expect([...ANBIETERARTEN]).toEqual(["mensch", "ki-team", "schatten-klub"]);
    expect(istAnbieterart("mensch")).toBe(true);
    expect(istAnbieterart("bot")).toBe(false);
  });

  it("Alt-Daten und Unbekanntes lesen sich als ki-team", () => {
    expect(anbieterartAusDaten(undefined)).toBe("ki-team");
    expect(anbieterartAusDaten("x")).toBe("ki-team");
    expect(anbieterartAusDaten("schatten-klub")).toBe("schatten-klub");
  });

  it("Zuordnung nach Besitzer und Schatten-Kennzeichen", () => {
    expect(anbieterartFuerTeam({ ownerId: "ramona_local" })).toBe("mensch");
    expect(anbieterartFuerTeam({ ownerId: null })).toBe("ki-team");
    expect(anbieterartFuerTeam(undefined)).toBe("ki-team");
    expect(anbieterartFuerTeam({ ownerId: null, istSchattenKlub: true })).toBe("schatten-klub");
  });
});
