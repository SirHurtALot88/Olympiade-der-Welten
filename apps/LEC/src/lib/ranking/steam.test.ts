import { describe, expect, it } from "vitest";
import { reviewsAusStoreSeite, tagsAusStoreSeite } from "./steam";

describe("Steam-Daten fürs Game Ranking", () => {
  it("liest Tags und Reviews aus der Store-Seite", () => {
    const html = '<a href="#" class="app_tag" style="">\n RPG </a><a class="app_tag">Story Rich</a>' + '<div class="subtitle column all">All Reviews:</div> (83% of 1,618)';
    expect(tagsAusStoreSeite(html)).toEqual(["RPG", "Story Rich"]);
    expect(reviewsAusStoreSeite(html)).toEqual({ positiv: 1343, negativ: 275 });
  });
  it("liefert ohne Review-Block nichts", () => {
    expect(reviewsAusStoreSeite("<html></html>")).toBeNull();
  });
});

import { deckAusKategorie } from "./steam";
describe("deckAusKategorie", () => {
  it("übersetzt die Steam-Kategorien", () => {
    expect([3, 2, 1, 0, undefined].map(deckAusKategorie)).toEqual(["verifiziert", "spielbar", "nicht", "unbekannt", "unbekannt"]);
  });
});
