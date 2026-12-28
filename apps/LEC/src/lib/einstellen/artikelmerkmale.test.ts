import { describe, expect, it } from "vitest";
import { artikelmerkmale, baueKartenDetails, spracheVonCode, steuertopfHinweis } from "./artikelmerkmale";

describe("Artikelmerkmale für eBay", () => {
  it("Sprache aus dem Set-Code, auch alte Codes", () => {
    expect(spracheVonCode("RA03-DE052")).toBe("Deutsch");
    expect(spracheVonCode("LOB-G001")).toBe("Deutsch");
    expect(spracheVonCode("RA03-EN052")).toBe("Englisch");
    expect(spracheVonCode("MP24-FR001")).toBe("Französisch");
    expect(spracheVonCode("Quatsch")).toBeNull();
    expect(spracheVonCode("LEDD-DEA21")).toBe("Deutsch");
    expect(spracheVonCode("SHVI-DESE3")).toBe("Deutsch");
    expect(spracheVonCode("IOC-SE1")).toBeNull();
  });

  it("Set-Name und Monsterdaten aus YGOPRODeck, Zauber ohne ATK/DEF", () => {
    const d = baueKartenDetails([
      { name: "Dark Magician", type: "Normal Monster", attribute: "DARK", race: "Spellcaster", level: 7, atk: 2500, def: 2100, card_sets: [{ set_code: "ra03-en001", set_name: "Rarity Collection 3" }] },
      { name: "Monster Reborn", type: "Spell Card", race: "Normal", card_sets: [{ set_code: "RA03-EN052", set_name: "Rarity Collection 3" }] },
    ]);
    expect(d.get("RA03-EN001")).toEqual({ set: "Rarity Collection 3", kartentyp: "Normal Monster", attribut: "DARK", monstertyp: "Spellcaster", stufe: 7, atk: 2500, def: 2100 });
    expect(d.get("RA03-EN052")?.atk).toBeNull();
    expect(d.get("RA03-EN052")?.stufe).toBeNull();
  });

  it("eBay-Zustand nicht graduiert, Auflage als Merkmal", () => {
    const m = artikelmerkmale({ code: "ra03-de052", name: "Wiedergeburt", seltenheit: "Secret Rare", zustand: "EX", auflage: "1st", details: null });
    expect(m.kartennummer).toBe("RA03-DE052");
    expect(m.sprache).toBe("Deutsch");
    expect(m.auflage).toBe("1. Auflage");
    expect(m.ebayZustand).toEqual({ zustand: "Nicht graduiert", kartenzustand: "Leicht bespielt (Excellent)" });
    expect(m.set).toBeNull();
  });

  it("Steuertopf: mit EK § 25a, ohne EK 19 %", () => {
    expect(steuertopfHinweis(4.5).topf).toBe("§ 25a");
    expect(steuertopfHinweis(null).topf).toBe("19 %");
    expect(steuertopfHinweis(0).topf).toBe("19 %");
  });
});
