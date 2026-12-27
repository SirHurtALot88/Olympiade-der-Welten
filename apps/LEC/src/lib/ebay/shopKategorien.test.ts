import { describe, expect, it } from "vitest";
import { kategoriePfadFuerTitel, parseStoreKategorienBaum } from "./shopKategorien";

describe("kategoriePfadFuerTitel", () => {
  it("ordnet eigene Sets, Sammelkategorien und Sonderfälle zu", () => {
    expect(kategoriePfadFuerTitel("Yu-Gi-Oh! MAMO-DE023 Regenbogenbrücke Bifröst Secret Rare NM 1st")).toEqual(["Yu-Gi-Oh!", "Booster", "MAMO - Magnificent Monsters"]);
    expect(kategoriePfadFuerTitel("3x Yu-Gi-Oh! RA03-DE056 Einer für Einen 25th QCSR NM 1st")).toEqual(["Yu-Gi-Oh!", "Rarity Collection", "RA03 - Quarter Century Bonanza"]);
    expect(kategoriePfadFuerTitel("Yu-Gi-Oh! MP16-DE010 Foo Ultra Rare NM")).toEqual(["Yu-Gi-Oh!", "Mega Packs", "Weitere Mega Packs"]);
    expect(kategoriePfadFuerTitel("Yu-Gi-Oh! SD1-DE004 Foo Common NM")).toEqual(["Yu-Gi-Oh!", "Decks & Legendary", "Weitere Decks"]);
    expect(kategoriePfadFuerTitel("Yu-Gi-Oh! TOCH-DE001 Foo Common NM")).toEqual(["Yu-Gi-Oh!", "Booster", "Weitere Booster N–Z"]);
    expect(kategoriePfadFuerTitel("Yu-Gi-Oh! GEIM-DE001 Foo Common NM")).toEqual(["Yu-Gi-Oh!", "Booster", "Weitere Booster A–M"]);
    expect(kategoriePfadFuerTitel("Yu-Gi-Oh! MVP1-DEG04 Blauäugiger Chaos-MAX-Drache Gold Rare")).toEqual(["Yu-Gi-Oh!", "Booster", "MVP1 - Dark Side Movie Pack"]);
    expect(kategoriePfadFuerTitel("Yu-Gi-Oh! D.D. Krähe Platinum Secret Rare NM 1st")).toEqual(["Yu-Gi-Oh!", "YGO Sonstiges"]);
    expect(kategoriePfadFuerTitel("Pokemon 086/189 Guardevoir ex Holo NM DE")).toEqual(["Pokemon", "Alle Karten"]);
    expect(kategoriePfadFuerTitel("Space Hulk Todesengel Kartenspiel")).toBeNull();
  });
  it("hält Kategorienamen ein (höchstens 30 Zeichen)", async () => {
    const { EIGENE_SETS } = await import("./shopKategorien");
    for (const s of Object.values(EIGENE_SETS)) expect(s.name.length).toBeLessThanOrEqual(30);
  });
});

describe("parseStoreKategorienBaum", () => {
  it("baut Pfade über drei Ebenen", () => {
    const xml = `<Store><CustomCategories>
      <CustomCategory><CategoryID>1</CategoryID><Name>Yu-Gi-Oh!</Name><Order>0</Order>
        <ChildCategory><CategoryID>2</CategoryID><Name>Booster</Name><Order>0</Order>
          <ChildCategory><CategoryID>3</CategoryID><Name>MAMO - Magnificent Monsters</Name></ChildCategory>
        </ChildCategory>
        <ChildCategory><CategoryID>4</CategoryID><Name>Mega Packs</Name></ChildCategory>
      </CustomCategory>
      <CustomCategory><CategoryID>5</CategoryID><Name>Pokemon</Name></CustomCategory>
    </CustomCategories></Store>`;
    const m = parseStoreKategorienBaum(xml);
    expect(m.get("Yu-Gi-Oh! > Booster > MAMO - Magnificent Monsters")).toBe("3");
    expect(m.get("Yu-Gi-Oh! > Mega Packs")).toBe("4");
    expect(m.get("Pokemon")).toBe("5");
  });
});
