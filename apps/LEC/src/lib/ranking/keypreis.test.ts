import { describe, expect, it } from "vitest";
import { angeboteAusSeite, normName, suchVariante, waehleProdukt } from "./keypreis";

describe("Key-Preise", () => {
  it("vergleicht Namen ohne Satz- und Markenzeichen", () => {
    expect(normName("Warhammer 40,000: Rogue Trader™")).toBe("warhammer 40k rogue trader");
    expect(normName("Warhammer 40 000 Dawn of War IV")).toBe(normName("Warhammer 40K: Dawn of War IV"));
    expect(normName("Baldur's Gate 3")).toBe("baldur s gate 3");
  });

  it("behandelt römische Ziffern wie Zahlen", () => {
    expect(normName("Total War: WARHAMMER III")).toBe(normName("Total War Warhammer 3"));
    expect(normName("Kingdom Come: Deliverance II")).toBe("kingdom come deliverance 2");
    expect(suchVariante("Total War: WARHAMMER III")).toBe("Total War WARHAMMER 3");
  });

  it("wählt das PC-Spiel, nicht Konsole, Account oder Upgrade", () => {
    const p = [
      { name: "Baldur's Gate 3 Xbox Series", type: "game", operating_system: { id: "xbox-series-x" }, link: "x" },
      { name: "Baldur's Gate 3 Steam Account", type: "account", operating_system: { id: "pc" }, link: "a" },
      { name: "Baldur's Gate 3 Digital Deluxe Edition Upgrade", type: "dlc", operating_system: { id: "pc" }, link: "u" },
      { name: "Baldur's Gate 3", type: "game", operating_system: { id: "pc" }, link: "pc" },
    ];
    expect(waehleProdukt(p, "Baldur's Gate 3")).toEqual({ p: p[3], unsicher: false });
    const nah = waehleProdukt([{ name: "Clair Obscur Expedition 33", type: "game", operating_system: { id: "pc" }, link: "c" }], "Clair Obscur: Expedition 33");
    expect(nah?.unsicher).toBe(false);
    expect(waehleProdukt([{ name: "Fable", type: "game", operating_system: { id: "pc" }, link: "f" }], "Fable Anniversary")?.unsicher).toBe(true);
    expect(waehleProdukt([{ name: "Something Else", type: "game", operating_system: { id: "pc" }, link: "s" }], "Fable")).toBeNull();
  });

  it("liest Angebote aus dem schema.org-Block", () => {
    const html = `<script type="application/ld+json">{"@type":"BreadcrumbList"}</script><script type="application/ld+json">{"@type":"Product","offers":{"offers":[{"price":"25.90","seller":{"name":"GAMIVO"}},{"price":"52.39","seller":{"name":"Loaded"}},{"price":"x","seller":{"name":"Bad"}}]}}</script>`;
    expect(angeboteAusSeite(html)).toEqual([
      { preis: 25.9, haendler: "GAMIVO" },
      { preis: 52.39, haendler: "Loaded" },
    ]);
  });
});
