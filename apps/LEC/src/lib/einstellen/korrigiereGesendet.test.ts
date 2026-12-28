import { describe, expect, it } from "vitest";
import { buildReviseBildTitel, leseStand, titelMitName } from "./korrigiereGesendet";

describe("korrigiereGesendet", () => {
  it("setzt den deutschen Namen in den Titel, nur wenn er drinsteht und es passt", () => {
    expect(titelMitName("3x Morgana the Chaos Rare NM", "Morgana the Chaos", "Morgana, die Chaos")).toBe("3x Morgana, die Chaos Rare NM");
    expect(titelMitName("Titel ohne Namen", "Morgana", "Anders")).toBe("Titel ohne Namen");
    expect(titelMitName("A".repeat(78) + " X", "X", "XXXXX")).toBe("A".repeat(78) + " X");
  });
  it("ReviseItem enthält nur Titel und Bild", () => {
    const x = buildReviseBildTitel("123", "T & Co", "https://i.ebayimg.com/a.jpg");
    expect(x).toContain("<Title>T &amp; Co</Title>");
    expect(x).toContain("<PictureURL>https://i.ebayimg.com/a.jpg</PictureURL>");
    expect(x).not.toMatch(/StartPrice|Quantity|ItemSpecifics/);
    expect(buildReviseBildTitel("123", null, "u")).not.toContain("<Title>");
  });
  it("liest Stand", () => {
    expect(leseStand("<Title>A</Title><StartPrice>6.99</StartPrice><Quantity>1</Quantity><PictureURL>x</PictureURL><NameValueList></NameValueList>")).toEqual({ titel: "A", preis: "6.99", menge: "1", bilder: 1, merkmale: 1 });
  });
});

import { deutscherNameAusLec } from "./entwuerfe";
describe("deutscherNameAusLec", () => {
  it("nimmt den deutschen Namen aus LEC-Titeln, wenn der Katalog nur Englisch kennt", () => {
    const da = [
      { titel: "Yu-Gi-Oh! MP24-DE092 Großflügliger Berfomet Secret Rare NM 1st", letzterVerkauf: { am: "2026-07-11" } },
      { titel: "Yu-Gi-Oh! MP24-DE092 Großflügeliger Berfomet Secret Rare NM 1st" },
    ];
    expect(deutscherNameAusLec("Big-Winged Berfomet", "MP24-DE092", "Secret Rare", da)).toBe("Großflügliger Berfomet");
    expect(deutscherNameAusLec("Großflügliger Berfomet", "MP24-DE092", "Secret Rare", da)).toBeNull();
  });
});

describe("ReviseItem mit Merkmalen", () => {
  it("sendet die Merkmalsliste nur, wenn sie übergeben wird", () => {
    const x = buildReviseBildTitel("1", null, null, [{ name: "Kartenname", werte: ["Tessera der Urknappe"] }]);
    expect(x).toContain("<Name>Kartenname</Name><Value>Tessera der Urknappe</Value>");
    expect(buildReviseBildTitel("1", null, null)).not.toContain("ItemSpecifics");
  });
});
