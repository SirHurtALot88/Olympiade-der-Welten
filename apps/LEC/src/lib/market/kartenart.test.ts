import { describe, expect, it } from "vitest";
import { kartenartOf, ordnerOf, ORDNER } from "./kartenart";

describe("kartenartOf", () => {
  it("ordnet YGOPRODeck-Typen zu", () => {
    expect(kartenartOf("Synchro Tuner Monster")).toBe("Synchro");
    expect(kartenartOf("XYZ Monster")).toBe("Xyz");
    expect(kartenartOf("Fusion Monster")).toBe("Fusion");
    expect(kartenartOf("Link Monster")).toBe("Link");
    expect(kartenartOf("Ritual Effect Monster")).toBe("Ritual");
    expect(kartenartOf("Pendulum Effect Monster")).toBe("Pendel");
    expect(kartenartOf("Normal Monster")).toBe("Normal");
    expect(kartenartOf("Effect Monster")).toBe("Effekt");
    expect(kartenartOf("Spell Card")).toBe("Zauber");
    expect(kartenartOf("Trap Card")).toBe("Falle");
    expect(kartenartOf(null)).toBeNull();
  });
});

describe("ordnerOf (Chris' Ordnerstruktur)", () => {
  it("hohe Seltenheiten zuerst, egal welche Kartenart", () => {
    expect(ordnerOf("Starlight Rare", "Synchro")).toBe(ORDNER.hoch);
    expect(ordnerOf("Platinum Secret Rare", "Zauber")).toBe(ORDNER.hoch);
    expect(ordnerOf("Collector's Rare", null)).toBe(ORDNER.hoch);
    expect(ordnerOf("Quarter Century Secret Rare", "Synchro")).toBe(ORDNER.hoch);
  });
  it("Secret-Monster, farbige Monster, normale Monster, Zauber/Fallen", () => {
    expect(ordnerOf("Secret Rare", "Effekt")).toBe(ORDNER.secretMonster);
    expect(ordnerOf("Ultra Rare", "Synchro")).toBe(ORDNER.farbig);
    expect(ordnerOf("Secret Rare", "Synchro")).toBe(ORDNER.farbig);
    expect(ordnerOf("Ultra Rare", "Effekt")).toBe(ORDNER.monster);
    expect(ordnerOf("Common", "Normal")).toBe(ORDNER.monster);
    expect(ordnerOf("Secret Rare", "Falle")).toBe(ORDNER.zf);
    expect(ordnerOf("Super Rare", "Zauber")).toBe(ORDNER.zf);
  });
  it("Gold Rare aus MGED/MAGO (Monster) in Ordner 3, Zauber nicht", () => {
    expect(ordnerOf("Gold Rare", "Effekt", "Yu-Gi-Oh! MGED-DE001 X Gold Rare NM")).toBe(ORDNER.farbig);
    expect(ordnerOf("Gold Rare", "Zauber", "Yu-Gi-Oh! MGED-DE146 X Gold Rare NM")).toBe(ORDNER.zf);
    expect(ordnerOf("Gold Rare", "Effekt", "Yu-Gi-Oh! LDK2-DE001 X Gold Rare NM")).toBe(ORDNER.monster);
  });
  it("Full Art (UR v2) liegt in Ordner 1", () => {
    expect(ordnerOf("Ultra Rare", "Effekt", "Yu-Gi-Oh! MAMS-DE005 Cyber Drache UR v2 NM 1st")).toBe(ORDNER.hoch);
    expect(ordnerOf("Ultra Rare", "Effekt", "Yu-Gi-Oh! MAMS-DE005 Cyber Drache UR v1 NM 1st")).toBe(ORDNER.monster);
    expect(ordnerOf("Ultra Rare", "Effekt", "Yu-Gi-Oh! RA02-DE006 Kauz Ultra Rare NM 1st v2")).toBe(ORDNER.monster);
  });
  it("ohne Kartenart und ohne hohe Seltenheit unbekannt", () => {
    expect(ordnerOf("Ultra Rare", null)).toBeNull();
  });
});
