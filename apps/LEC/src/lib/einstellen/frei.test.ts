import { describe, expect, it } from "vitest";
import { buildAddItem, merkmaleFuerFrei, type AngebotsDaten, type Vorlage } from "../ebay/einstellenEbay";
import { istFrei, textZuHtml } from "./entwuerfe";
import { buildReviseFrei } from "./korrigiereGesendet";

const vorlage = {
  merkmale: [
    { name: "Spiel", werte: ["Yu-Gi-Oh! TCG"] },
    { name: "Hersteller", werte: ["Konami"] },
    { name: "Ursprungsland", werte: ["Belgien"] },
    { name: "Sprache", werte: ["Deutsch"] },
    { name: "Kartenname", werte: [] },
    { name: "Kartenzustand", werte: [] },
    { name: "Material", werte: ["Karton"] },
    { name: "Attribut", werte: ["Licht"] },
  ],
} as unknown as Vorlage;

describe("freie Entwürfe (Konvolut)", () => {
  it("setzt nur die eigenen Merkmale und übernimmt nichts Yu-Gi-Oh!-Typisches", () => {
    const { gesetzt, ohneWert } = merkmaleFuerFrei(vorlage, { Spiel: "Weiß Schwarz", Hersteller: "Bushiroad", sprache: "Englisch" }, "Near Mint oder besser");
    const m = Object.fromEntries(gesetzt.map((x) => [x.name, x.wert]));
    expect(m).toMatchObject({ Spiel: "Weiß Schwarz", Hersteller: "Bushiroad", Sprache: "Englisch", Material: "Karton", Kartenzustand: "Nahezu neuwertig oder besser (Near Mint or Better)" });
    expect(Object.values(m).flat().join(" ")).not.toMatch(/Konami|Belgien|Yu-Gi-Oh|Licht|Deutsch/);
    expect(ohneWert).toEqual(expect.arrayContaining(["Ursprungsland", "Kartenname", "Attribut"]));
  });

  it("erkennt freie Entwürfe am Code und macht aus Text HTML", () => {
    expect(istFrei({ code: "FREI-ABC" })).toBe(true);
    expect(istFrei({ code: "RA03-DE052" })).toBe(false);
    expect(textZuHtml("A & B\nzweite Zeile\n\nAbsatz <2>")).toBe('<font face="Arial"><p>A &amp; B<br>zweite Zeile</p><p>Absatz &lt;2&gt;</p></font>');
  });

  it("schaltet den Preisvorschlag nur bei freien Angeboten ein", () => {
    const v = { kategorieId: "183454", versandProfil: { id: "1" }, rueckgabeProfil: { id: "2" }, zahlungsProfil: { id: "3" }, beschreibung: "", conditionDescriptors: [], merkmale: [] } as unknown as Vorlage;
    const d: AngebotsDaten = { titel: "T", preis: 29.99, menge: 1, kartenzustand: "Near Mint oder besser", beschreibung: "x", bildUrl: "u", steuersatz: "19", shopKategorieId: null, merkmale: [], uuid: "a".repeat(32) };
    expect(buildAddItem(v, { ...d, preisvorschlag: true }, true)).toContain("<BestOfferEnabled>true</BestOfferEnabled>");
    expect(buildAddItem(v, d, true)).toContain("<BestOfferEnabled>false</BestOfferEnabled>");
  });

  it("setzt alle Bilder und die Shop-Kategorie, nichts sonst", () => {
    const x = buildReviseFrei("123", ["https://a/1.jpg", "https://a/2.jpg"], "99");
    expect(x.match(/<PictureURL>/g)).toHaveLength(2);
    expect(x).toContain("<StoreCategoryID>99</StoreCategoryID>");
    expect(x).not.toMatch(/<Title>|<StartPrice>|<ItemSpecifics>/);
    const v = { kategorieId: "183454", versandProfil: { id: "1" }, rueckgabeProfil: { id: "2" }, zahlungsProfil: { id: "3" }, beschreibung: "", conditionDescriptors: [], merkmale: [] } as unknown as Vorlage;
    const d: AngebotsDaten = { titel: "T", preis: 29.99, menge: 1, kartenzustand: "Near Mint oder besser", beschreibung: "x", bildUrl: "https://a/1.jpg", weitereBildUrls: ["https://a/2.jpg"], steuersatz: "19", shopKategorieId: null, merkmale: [], uuid: "a".repeat(32) };
    expect(buildAddItem(v, d, true).match(/<PictureURL>/g)).toHaveLength(2);
  });
});
