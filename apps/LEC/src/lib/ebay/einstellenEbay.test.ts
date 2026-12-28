import { describe, expect, it } from "vitest";
import { artikelmerkmale } from "../einstellen/artikelmerkmale";
import { buildAddItem, merkmaleFuerAngebot, parseGebuehren, parseVorlage, pruefeAntwort, stelleEin, type AngebotsDaten } from "./einstellenEbay";

const ITEM = `<GetItemResponse><Ack>Success</Ack><Item>
<ItemID>123456789012</ItemID><Title>Yu-Gi-Oh! RA03-DE052 Wiedergeburt Secret Rare NM 1st</Title>
<Description>&lt;p&gt;Beschreibung &amp;amp; mehr&lt;/p&gt;</Description>
<PrimaryCategory><CategoryID>183454</CategoryID><CategoryName>CCG Einzelkarten</CategoryName></PrimaryCategory>
<ConditionID>4000</ConditionID><Country>DE</Country><Currency>EUR</Currency><Location>Musterstadt</Location><PostalCode>12345</PostalCode><DispatchTimeMax>1</DispatchTimeMax>
<ConditionDescriptors><ConditionDescriptor><Name>40001</Name><Value>400010</Value></ConditionDescriptor></ConditionDescriptors>
<ItemSpecifics><NameValueList><Name>Spiel</Name><Value>Yu-Gi-Oh! TCG</Value></NameValueList><NameValueList><Name>Kartenname</Name><Value>X</Value></NameValueList><NameValueList><Name>Seltenheit</Name><Value>Secret Rare</Value></NameValueList><NameValueList><Name>Unbekanntes Feld</Name><Value>Y</Value></NameValueList></ItemSpecifics>
<SellerProfiles><SellerShippingProfile><ShippingProfileID>11</ShippingProfileID><ShippingProfileName>Brief</ShippingProfileName></SellerShippingProfile><SellerReturnProfile><ReturnProfileID>22</ReturnProfileID></SellerReturnProfile><SellerPaymentProfile><PaymentProfileID>33</PaymentProfileID></SellerPaymentProfile></SellerProfiles>
<Storefront><StoreCategoryID>999</StoreCategoryID></Storefront>
</Item></GetItemResponse>`;

describe("parseVorlage", () => {
  it("liest Kategorie, Richtlinien, Beschreibung und Merkmale", () => {
    const v = parseVorlage(ITEM);
    expect(v.kategorieId).toBe("183454");
    expect(v.versandProfil?.id).toBe("11");
    expect(v.rueckgabeProfil?.id).toBe("22");
    expect(v.zahlungsProfil?.id).toBe("33");
    expect(v.beschreibung).toBe("<p>Beschreibung &amp; mehr</p>");
    expect(v.merkmale.map((m) => m.name)).toEqual(["Spiel", "Kartenname", "Seltenheit", "Unbekanntes Feld"]);
    expect(v.conditionDescriptors).toEqual([{ name: "40001", wert: "400010" }]);
  });
  it("wirft ohne Geschäftsrichtlinien", () => {
    expect(() => parseVorlage(ITEM.replace(/<SellerProfiles>[\s\S]*<\/SellerProfiles>/, ""))).toThrow(/Geschäftsrichtlinien/);
  });
});

const m = artikelmerkmale({ code: "RA03-DE052", name: "Wiedergeburt", seltenheit: "Secret Rare", zustand: "EX", auflage: "1st", details: null });
const daten = (o: Partial<AngebotsDaten> = {}): AngebotsDaten => ({
  titel: "Yu-Gi-Oh! RA03-DE052 Wiedergeburt <Secret> & Co",
  preis: 4.99,
  menge: 2,
  kartenzustand: m.ebayZustand.kartenzustand,
  beschreibung: null,
  bildUrl: "https://i.ebayimg.com/x.jpg",
  steuersatz: "19",
  shopKategorieId: "555",
  merkmale: [{ name: "Spiel", wert: "Yu-Gi-Oh! TCG" }],
  uuid: "a".repeat(32),
  ...o,
});

describe("merkmaleFuerAngebot", () => {
  it("setzt eigene Werte, übernimmt Konstante, lässt Unbekanntes weg", () => {
    const r = merkmaleFuerAngebot(parseVorlage(ITEM), m);
    expect(r.gesetzt).toEqual([
      { name: "Spiel", wert: "Yu-Gi-Oh! TCG" },
      { name: "Kartenname", wert: "Wiedergeburt" },
      { name: "Seltenheit", wert: "Secret Rare" },
    ]);
    expect(r.ohneWert).toEqual(["Unbekanntes Feld"]);
  });
  it("kennt Chris' echte Merkmalnamen", () => {
    const vorlage = { merkmale: [
      { name: "Besonderheiten", werte: ["1. Auflage", "1st Edition"] },
      { name: "Kartenzustand", werte: ["x"] },
      { name: "Kreaturen-/Monstertyp", werte: ["Drache"] },
      { name: "Bewertung", werte: ["10"] },
      { name: "Bewertet", werte: ["Nein"] },
      { name: "Edition", werte: ["- Yugi -"] },
    ] };
    const mm = artikelmerkmale({ code: "RA03-DE052", name: "X", seltenheit: "Secret Rare", zustand: "NM", auflage: "1st", details: { set: "S", kartentyp: "Effect Monster", attribut: "DARK", monstertyp: "Dragon", stufe: 4, atk: 1000, def: 500 } });
    const r = merkmaleFuerAngebot(vorlage, mm);
    expect(r.gesetzt).toEqual([
      { name: "Besonderheiten", wert: ["1. Auflage", "1st Edition"] },
      { name: "Kartenzustand", wert: "Nahezu neuwertig oder besser (Near Mint or Better)" },
      { name: "Kreaturen-/Monstertyp", wert: "Drache" },
      { name: "Bewertet", wert: "Nein" },
    ]);
    expect(r.ohneWert).toEqual(["Bewertung", "Edition"]);
  });
});

describe("pruefeAntwort", () => {
  it("nennt Schritt, Status und den echten eBay-Text", () => {
    const xml = "<Ack>Failure</Ack><Errors><SeverityCode>Error</SeverityCode><ErrorCode>37</ErrorCode><LongMessage>Bild zu klein</LongMessage></Errors>";
    expect(() => pruefeAntwort("UploadSiteHostedPictures", 200, xml)).toThrow(/UploadSiteHostedPictures \(HTTP 200\).*37: Bild zu klein/);
  });
  it("zeigt bei fehlender Fehlerliste einen Auszug der Antwort", () => {
    expect(() => pruefeAntwort("GetItem", 502, "<html>Bad Gateway</html>")).toThrow(/Bad Gateway/);
  });
});

describe("parseGebuehren ListingFee", () => {
  it("zählt ListingFee (Gesamtsumme) nicht zusätzlich zu InsertionFee", () => {
    const xml = '<Fees><Fee><Name>InsertionFee</Name><Fee currencyID="EUR">0.06</Fee></Fee><Fee><Name>ListingFee</Name><Fee currencyID="EUR">0.06</Fee></Fee></Fees>';
    expect(parseGebuehren(xml)).toEqual({ posten: [{ name: "InsertionFee", betrag: 0.06 }], summe: 0.06 });
  });
});

describe("buildAddItem", () => {
  const v = parseVorlage(ITEM);
  it("baut den Prüfaufruf mit Escaping, Richtlinien, Zustand, UUID", () => {
    const x = buildAddItem(v, daten(), true, new Date("2027-01-02T10:00:00Z"));
    expect(x).toContain("<VerifyAddFixedPriceItemRequest");
    expect(x).toContain("&lt;Secret&gt; &amp; Co");
    expect(x).toContain("<ShippingProfileID>11</ShippingProfileID>");
    expect(x).toContain("<Value>400015</Value>");
    expect(x).toContain("<StartPrice>4.99</StartPrice>");
    expect(x).toContain("<Quantity>2</Quantity>");
    expect(x).toContain(`<UUID>${"a".repeat(32)}</UUID>`);
    expect(x).toContain("<VATPercent>19</VATPercent>");
    expect(x).toContain("<StoreCategoryID>555</StoreCategoryID>");
    expect(x).toContain("<BestOfferEnabled>false</BestOfferEnabled>");
  });
  it("sendet vor dem 1.1.2027 (deutsche Zeit) nie eine USt-Angabe, weder beim Prüfen noch beim Einstellen", () => {
    for (const verify of [true, false]) {
      expect(buildAddItem(v, daten(), verify, new Date("2026-12-28T10:00:00Z"))).not.toContain("VAT");
      expect(buildAddItem(v, daten(), verify, new Date("2026-12-31T22:59:59Z"))).not.toContain("VAT");
    }
    expect(buildAddItem(v, daten(), false, new Date("2026-12-31T23:00:00Z"))).toContain("<VATPercent>19</VATPercent>");
  });
  it("lässt ohne Steuer und Shop-Kategorie die Blöcke weg und nutzt AddFixedPriceItem", () => {
    const x = buildAddItem(v, daten({ steuersatz: "keine", shopKategorieId: null }), false);
    expect(x).toContain("<AddFixedPriceItemRequest");
    expect(x).not.toContain("VATDetails");
    expect(x).not.toContain("Storefront");
  });
});

describe("Gebühren und Einstellen", () => {
  it("summiert nur Posten über 0", () => {
    const xml = `<Fees><Fee><Name>InsertionFee</Name><Fee currencyID="EUR">0.0</Fee></Fee><Fee><Name>FinalValueFee</Name><Fee currencyID="EUR">0.35</Fee></Fee></Fees>`;
    expect(parseGebuehren(xml)).toEqual({ posten: [{ name: "FinalValueFee", betrag: 0.35 }], summe: 0.35 });
  });
  it("liefert die Angebotsnummer, erkennt doppelten UUID und wirft bei Fehler", async () => {
    const v = parseVorlage(ITEM);
    const f = (body: string) => (async () => new Response(body, { status: 200 })) as unknown as typeof fetch;
    expect((await stelleEin("t", v, daten(), f("<Ack>Success</Ack><ItemID>111222333444</ItemID>"))).itemId).toBe("111222333444");
    const dup = await stelleEin("t", v, daten(), f('<Ack>Failure</Ack><Errors><SeverityCode>Error</SeverityCode><ErrorCode>1</ErrorCode><LongMessage>UUID bereits benutzt</LongMessage></Errors><ItemID>999888777666</ItemID>'));
    expect(dup).toMatchObject({ itemId: "999888777666", schonAngelegt: true });
    await expect(stelleEin("t", v, daten(), f('<Ack>Failure</Ack><Errors><SeverityCode>Error</SeverityCode><ErrorCode>5</ErrorCode><LongMessage>Kaputt</LongMessage></Errors>'))).rejects.toThrow(/Kaputt/);
  });
});
