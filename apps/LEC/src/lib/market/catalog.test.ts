import { describe, expect, it } from "vitest";
import { buildCatalogIndex, cardmarketPfadFuerProdukt, resolveMarket, type CmPrice, type RarityMap } from "./catalog";

const price = (idProduct: number, avg7: number | null, extra: Partial<CmPrice> = {}): CmPrice => ({
  idProduct, avg: null, low: null, trend: null, avg1: null, avg7, avg30: null, ...extra,
});

const ygo = [
  { name: "Mystical Space Typhoon", card_sets: [{ set_code: "RA02-EN048" }, { set_code: "LOB-EN119" }] },
  { name: "Red-Eyes Fusion", card_sets: [{ set_code: "BROL-EN067" }] },
  { name: "Dark Magician", card_sets: [{ set_code: "RA02-EN001" }] },
];
const products = [
  // RA02 = Expansion 50: MST in drei Varianten, Dark Magician einmal
  { idProduct: 1, name: "Mystical Space Typhoon", idExpansion: 50 },
  { idProduct: 2, name: "Mystical Space Typhoon", idExpansion: 50 },
  { idProduct: 6, name: "Mystical Space Typhoon", idExpansion: 50 },
  { idProduct: 3, name: "Dark Magician", idExpansion: 50 },
  // dieselben Namen in anderen Expansionen duerfen die Abstimmung nicht kippen
  { idProduct: 4, name: "Mystical Space Typhoon", idExpansion: 10 },
  { idProduct: 5, name: "Red-Eyes Fusion", idExpansion: 70 },
];
const prices = [price(1, 0.5), price(2, 40), price(6, 40.5), price(3, 1.2), price(4, 0.1), price(5, 2.5)];
const index = buildCatalogIndex(ygo, products, prices);

const rarityMap: RarityMap = {
  RA02: { "048": { "super rare": 1, "ultra rare": 2, "secret rare": [2, 6], "ultimate rare": [1, 2] } },
};

describe("resolveMarket", () => {
  it("deutscher Set-Code, einzige Variante im Set", () => {
    expect(resolveMarket(index, "RA02-DE001", "Yu-Gi-Oh! RA02-DE001 Dunkler Magier Ultra Rare NM", rarityMap)).toMatchObject({
      quality: "eindeutig", idProduct: 3, how: "einzige_variante",
    });
    expect(resolveMarket(index, "BROL-DE067", null, rarityMap)).toMatchObject({ quality: "eindeutig", idProduct: 5 });
  });

  it("mehrere Varianten: Seltenheit aus dem Titel waehlt das Produkt", () => {
    const t = (r: string) => `Yu-Gi-Oh! RA02-DE048 Mystischer Raum-Taifun ${r} NM 1st`;
    expect(resolveMarket(index, "RA02-DE048", t("SR"), rarityMap)).toMatchObject({ quality: "eindeutig", idProduct: 1, how: "seltenheit" });
    expect(resolveMarket(index, "RA02-DE048", t("Ultra Rare"), rarityMap)).toMatchObject({ quality: "eindeutig", idProduct: 2 });
  });

  it("gleichpreisige Varianten: eine Zahl, solange die Preise heute beieinanderliegen", () => {
    // Secret Rare = [2 (40,00), 6 (40,50)] -> gleicher Preis, eindeutig; erstes Produkt
    expect(resolveMarket(index, "RA02-DE048", "X Secret Rare NM", rarityMap)).toMatchObject({ quality: "eindeutig", idProduct: 2 });
  });

  it("gleichpreisige Varianten, die inzwischen auseinanderlaufen: Spanne statt Raten", () => {
    // Ultimate Rare = [1 (0,50), 2 (40,00)]
    expect(resolveMarket(index, "RA02-DE048", "X Ultimate Rare NM", rarityMap)).toEqual({
      quality: "mehrdeutig", variants: 2, trendMin: 0.5, trendMax: 40, why: "preise_weichen_ab",
    });
  });

  it("ohne Seltenheit im Titel oder ohne Eintrag: Spanne ueber alle Varianten", () => {
    expect(resolveMarket(index, "RA02-DE048", "X ohne Angabe NM", rarityMap)).toEqual({
      quality: "mehrdeutig", variants: 3, trendMin: 0.5, trendMax: 40.5, why: "keine_seltenheit_im_titel",
    });
    expect(resolveMarket(index, "RA02-DE048", "X Starlight Rare NM", rarityMap)).toMatchObject({
      quality: "mehrdeutig", why: "nicht_in_zuordnung",
    });
  });

  it("Rarity-Collection: Chris' \"Ultimate Rare\" ist bei Cardcluster die Prismatic Ultimate Rare", () => {
    const m: RarityMap = { RA02: { "048": { "prismatic ultimate rare": 2 } } };
    expect(resolveMarket(index, "RA02-DE048", "X Ultimate Rare NM", m)).toMatchObject({ quality: "eindeutig", idProduct: 2 });
  });

  it("Expansion per Abstimmung ueber das Set", () => {
    expect(index.expansionsByPrefix.get("RA02")).toEqual([50]);
  });

  it("ohne oder mit unbekanntem Set-Code: kein Marktwert", () => {
    expect(resolveMarket(index, null, null, rarityMap)).toEqual({ quality: "keiner", reason: "kein_set_code" });
    expect(resolveMarket(index, "AC11-DE012", "x", rarityMap)).toEqual({ quality: "keiner", reason: "set_code_unbekannt" });
  });
});

describe("25th-Anniversary-Neuauflage gegen Original (LOB, MRD ...)", () => {
  const cards = Array.from({ length: 45 }, (_, i) => ({ name: `Karte ${i + 1}`, card_sets: [{ set_code: `LOB-EN${String(i + 1).padStart(3, "0")}` }] }));
  const prods = [
    ...cards.map((c, i) => ({ idProduct: 1000 + i, name: c.name, idExpansion: 1064, dateAdded: "2007-01-01 00:00:00" })),
    ...cards.map((c, i) => ({ idProduct: 2000 + i, name: c.name, idExpansion: 5339, dateAdded: "2023-04-14 10:00:00" })),
  ];
  const prs = prods.map((p) => price(p.idProduct, p.idProduct < 2000 ? 4.33 : 1.0));
  const idx = buildCatalogIndex(cards, prods, prs);

  it("erkennt die Neuauflage aus Expansion, Anlagedatum und Vollstaendigkeit", () => {
    expect(idx.reprint25ByPrefix.get("LOB")).toEqual([5339]);
  });
  it("-DE im Set-Code = Neuauflage", () => {
    expect(resolveMarket(idx, "LOB-DE008", "Yu-Gi-Oh! LOB-DE008 Karte 8 Super Rare NM", {})).toMatchObject({ quality: "eindeutig", idProduct: 2007, edition: "25th" });
  });
  it("alter Code mit G oder E (auch ohne erkannten Set-Code im Artikel): 25th ist der Benchmark (Chris 16.12.)", () => {
    expect(resolveMarket(idx, null, "Yu-Gi-Oh! LOB-G008 Karte 8 Super Rare NM", {})).toMatchObject({ quality: "eindeutig", idProduct: 2007, edition: "25th" });
    expect(resolveMarket(idx, null, "Yu-Gi-Oh! LOB-E008 Card 8 Super Rare NM", {})).toMatchObject({ idProduct: 2007 });
  });
  it("auch -EN im Set-Code nimmt die 25th-Version", () => {
    expect(resolveMarket(idx, "LOB-EN008", "Yu-Gi-Oh! LOB-EN008 Karte 8 Super Rare NM", {})).toMatchObject({ idProduct: 2007, edition: "25th" });
  });
});

describe("Set-Zuordnung ueber die Kartenliste (Jaccard)", () => {
  // Set SETA hat 3 Karten (A, B, C). Expansion 1 = genau diese 3 Karten; Expansion 2 = Sammelset mit 3 + 6 weiteren Karten.
  const mk = (name: string, code: string) => ({ name, card_sets: [{ set_code: code }] });
  const cards = [mk("Alpha", "SETA-EN001"), mk("Beta", "SETA-EN002"), mk("Gamma", "SETA-EN003"), mk("D", "SAMM-EN001"), mk("E", "SAMM-EN002"), mk("F", "SAMM-EN003"), mk("G", "SAMM-EN004"), mk("H", "SAMM-EN005"), mk("I", "SAMM-EN006")];
  const prod = (idProduct: number, idExpansion: number, name: string) => ({ idProduct, idExpansion, name, idCategory: 5, categoryName: "Yugioh Single", idMetacard: 1, dateAdded: "2020-01-01 00:00:00" });
  const products = [
    ...["Alpha", "Beta", "Gamma"].map((n, i) => prod(10 + i, 1, n)),
    ...["Alpha", "Beta", "Gamma", "D", "E", "F", "G", "H", "I"].map((n, i) => prod(20 + i, 2, n)),
  ];
  it("waehlt die Expansion, deren Kartenliste dem Set gleicht, nicht das Sammelset", () => {
    const idx = buildCatalogIndex(cards as never, products as never, []);
    expect(idx.expansionsByPrefix.get("SETA")).toEqual([1]);
  });
});

describe("resolveMarket: Rang-Rueckfall fuer Sets ohne rarityMap", () => {
  const ygoNeu = [
    {
      name: "Neue Karte A",
      card_sets: [
        { set_code: "NEUS-EN008", set_rarity: "Ultra Rare" },
        { set_code: "NEUS-EN008", set_rarity: "Starlight Rare" },
        { set_code: "NEUS-EN008", set_rarity: "Grand Master Rare" },
        { set_code: "NEUS-EN008", set_rarity: "New" },
      ],
    },
    {
      name: "Neue Karte B",
      card_sets: [
        { set_code: "NEUS-EN043", set_rarity: "Secret Rare" },
        { set_code: "NEUS-EN043", set_rarity: "Starlight Rare" },
        { set_code: "NEUS-EN043", set_rarity: "Ultra Rare" },
      ],
    },
  ];
  const prods = [
    ...[10, 11, 12, 13].map((id) => ({ idProduct: id, name: "Neue Karte A", idExpansion: 900 })),
    ...[20, 21, 22].map((id) => ({ idProduct: id, name: "Neue Karte B", idExpansion: 900 })),
  ];
  const prs = [price(10, 0.4), price(11, 30), price(12, 200), price(13, null), price(20, 0.8), price(21, 1.3), price(22, 28)];
  const idx = buildCatalogIndex(ygoNeu, prods, prs);

  it("waehlt die niedrigste Stufe eindeutig", () => {
    expect(resolveMarket(idx, "NEUS-DE008", "X Ultra Rare NM", {})).toMatchObject({ quality: "eindeutig", idProduct: 10, how: "seltenheit", rang: true });
  });
  it("ordnet drei verschiedene Stufen nach Preis zu", () => {
    expect(resolveMarket(idx, "NEUS-DE043", "X Secret Rare NM", {})).toMatchObject({ quality: "eindeutig", idProduct: 21, rang: true });
    expect(resolveMarket(idx, "NEUS-DE043", "X Starlight Rare NM", {})).toMatchObject({ quality: "eindeutig", idProduct: 22 });
  });
  it("gleiche Stufe: nur die Spanne der betroffenen Produkte", () => {
    expect(resolveMarket(idx, "NEUS-DE008", "X Starlight Rare NM", {})).toMatchObject({ quality: "mehrdeutig", why: "rang_mehrdeutig", variants: 2, trendMin: 30, trendMax: 200 });
  });
  it("Seltenheit nicht im Set: weiter die Spanne ueber alle", () => {
    expect(resolveMarket(idx, "NEUS-DE043", "X Super Rare NM", {})).toMatchObject({ quality: "mehrdeutig", why: "nicht_in_zuordnung", variants: 3 });
  });
});


describe("resolveMarket: v2 im Titel ohne rarityMap (Full Art)", () => {
  const ygoMams = [{ name: "Cyber Karte", card_sets: [{ set_code: "MAMS-EN005", set_rarity: "Ultra Rare" }] }];
  const prods = [
    { idProduct: 30, name: "Cyber Karte", idExpansion: 901, dateAdded: "2026-01-01" },
    { idProduct: 31, name: "Cyber Karte", idExpansion: 901, dateAdded: "2026-01-01" },
  ];
  const idx = buildCatalogIndex(ygoMams, prods, [price(30, 1.2), price(31, 29)]);
  it("v1 behaelt den Rang-Rueckfall (billigstes Produkt)", () => {
    expect(resolveMarket(idx, "MAMS-DE005", "X Cyber Karte UR v1 NM", {})).toMatchObject({ quality: "eindeutig", idProduct: 30 });
  });
  it("v2 bekommt nie den Preis der billigsten Version", () => {
    const r = resolveMarket(idx, "MAMS-DE005", "X Cyber Karte UR v2 NM", {});
    expect(r).toMatchObject({ quality: "mehrdeutig", why: "rang_mehrdeutig", trendMin: 1.2, trendMax: 29 });
  });
});

describe("cardmarketPfadFuerProdukt", () => {
  const y = [{ name: "Karte Z", card_sets: [{ set_code: "RA03-EN001", set_name: "Quarter Century Bonanza", set_rarity: "Ultra Rare" }, { set_code: "RA03-EN001", set_name: "Quarter Century Bonanza", set_rarity: "Secret Rare" }] }];
  const pr = [{ idProduct: 5, name: "Karte Z", idExpansion: 1 }, { idProduct: 9, name: "Karte Z", idExpansion: 1 }];
  const i = buildCatalogIndex(y, pr, [price(5, 1), price(9, 5)]);
  it("baut Expansion/Name-V<n>-Seltenheit nach idProduct-Rang (nur bestaetigte Expansionen)", () => {
    expect(cardmarketPfadFuerProdukt(i, 9, "RA03", "Secret Rare")).toBe("Quarter-Century-Bonanza/Karte-Z-V2-Secret-Rare");
  });
  it("unbestaetigte Expansion (z. B. MVP1, CRMS): kein Pfad, es bleibt bei der Suche", () => {
    expect(cardmarketPfadFuerProdukt(i, 9, "MVP1", "Secret Rare")).toBeNull();
  });
});

describe("resolveMarket: mehrere Drucke derselben Seltenheit", () => {
  const y = [{ name: "Doppelkarte", card_sets: [{ set_code: "DOPP-EN001", set_rarity: "Secret Rare" }, { set_code: "DOPP-EN001", set_rarity: "Ultra Rare" }] }];
  const pr = [1, 2, 3].map((id) => ({ idProduct: 100 + id, name: "Doppelkarte", idExpansion: 7 }));
  const idx = buildCatalogIndex(y, pr, [price(101, 1.0), price(102, 2.0), price(103, 0.2)]);
  const map: RarityMap = { DOPP: { "001": { "secret rare": [101, 102], "ultra rare": 103 } } };
  it("v-Nummer im Titel waehlt den n-ten Druck nach idProduct", () => {
    expect(resolveMarket(idx, "DOPP-DE001", "X Secret Rare NM v2", map)).toMatchObject({ quality: "eindeutig", idProduct: 102, mehrere: "v-nummer" });
  });
  it("ohne v-Nummer gilt der Mittelwert", () => {
    const r = resolveMarket(idx, "DOPP-DE001", "X Secret Rare NM", map);
    expect(r).toMatchObject({ quality: "eindeutig", mehrere: "mittel" });
    expect((r as { price: CmPrice }).price.avg7).toBe(1.5);
  });
});

describe("resolveMarket: Kandidaten mit fast gleichem Preis", () => {
  it("gibt den Mittelwert statt der Spanne", () => {
    const y = [{ name: "Zwilling", card_sets: [{ set_code: "ZWIL-EN001", set_rarity: "Secret Rare" }] }];
    const pr = [{ idProduct: 11, name: "Zwilling", idExpansion: 3 }, { idProduct: 12, name: "Zwilling", idExpansion: 3 }];
    const idx = buildCatalogIndex(y, pr, [price(11, 0.23), price(12, 0.27)]);
    expect(resolveMarket(idx, "ZWIL-DE001", "X NM", {})).toMatchObject({ quality: "eindeutig", mehrere: "mittel" });
  });
});

describe("alter Code in 25th-Set (29.12.2026)", () => {
  const ygo25 = [{ name: "Judgment of Anubis", card_sets: [{ set_code: "DCR-EN105", set_rarity: "Secret Rare" }, { set_code: "DCR-EN105", set_rarity: "Common" }] }];
  const prods = [
    { idProduct: 10, name: "Judgment of Anubis", idExpansion: 100, dateAdded: "2007-01-01 00:00:00" },
    { idProduct: 11, name: "Judgment of Anubis", idExpansion: 101, dateAdded: "2023-04-15 10:00:00" },
  ];
  const idx25 = buildCatalogIndex(ygo25, prods, [price(10, 30), price(11, 4.7)]);
  // Neuauflage-Erkennung braucht ≥ 40 Karten; hier wird sie über den Index gesetzt
  idx25.reprint25ByPrefix.set("DCR", [101]);
  it("1st im Titel: Originalausgabe, nicht die Neuauflage", () => {
    const r = resolveMarket(idx25, null, "Yu-Gi-Oh! DCR-105 Judgment of Anubis Secret Rare NM 1st", {});
    expect(r.quality === "eindeutig" ? r.idProduct : null).not.toBe(11);
  });
  it("ohne Hinweis bleibt die 25th-Neuauflage der Maßstab", () => {
    const r = resolveMarket(idx25, null, "Yu-Gi-Oh! DCR-105 Judgment of Anubis Secret Rare NM", {});
    expect(r.quality === "eindeutig" ? r.idProduct : null).toBe(11);
  });
});

describe("Rang-Rückfall und Sonderdrucke (30.12.2026)", () => {
  const ygoR = [{ name: "Sondercard", card_sets: [{ set_code: "NEWX-EN002", set_rarity: "Ultra Rare" }, { set_code: "NEWX-EN002", set_rarity: "Secret Rare" }] }];
  const prodsR = [
    { idProduct: 21, name: "Sondercard", idExpansion: 300, dateAdded: "2026-06-01 00:00:00" },
    { idProduct: 22, name: "Sondercard", idExpansion: 300, dateAdded: "2026-06-01 00:00:00" },
  ];
  const idxR = buildCatalogIndex(ygoR, prodsR, [price(21, 1), price(22, 60)]);
  it("v2 oder Full Art im Titel: nie eindeutig", () => {
    expect(resolveMarket(idxR, "NEWX-DE002", "Yu-Gi-Oh! NEWX-DE002 Sondercard UR v2 NM", {}).quality).toBe("mehrdeutig");
    expect(resolveMarket(idxR, "NEWX-DE002", "Yu-Gi-Oh! NEWX-DE002 Sondercard Ultra Rare Full Art NM", {}).quality).toBe("mehrdeutig");
  });
  it("ohne Sonderdruck bleibt der Rang-Rückfall eindeutig", () => {
    expect(resolveMarket(idxR, "NEWX-DE002", "Yu-Gi-Oh! NEWX-DE002 Sondercard Ultra Rare NM", {}).quality).toBe("eindeutig");
  });
});
