import { describe, expect, it } from "vitest";
import { buildCardmarketSearchUrl, buildCardmarketUrl, classifyAgainstRange } from "./marketPrice";

describe("buildCardmarketUrl", () => {
  it("haengt die harten DE/DE-Parameter + Pack-Menge an (KONZEPT §7.1)", () => {
    const url = buildCardmarketUrl("https://www.cardmarket.com/de/YuGiOh/Products/Singles/Brothers-of-Legend/Red-Eyes-Fusion", 2);
    expect(url).toBe(
      "https://www.cardmarket.com/de/YuGiOh/Products/Singles/Brothers-of-Legend/Red-Eyes-Fusion?sellerCountry=7&language=3&minCondition=2&amount=2"
    );
  });

  it("rundet die Menge auf mindestens 1", () => {
    const url = buildCardmarketUrl("https://example.com/karte", 0);
    expect(url).toContain("amount=1");
  });
});

describe("buildCardmarketSearchUrl", () => {
  it("verlinkt die Cardmarket-Suche mit Set-Code und den harten Parametern", () => {
    expect(buildCardmarketSearchUrl("BROL-DE067", 3)).toBe(
      "https://www.cardmarket.com/de/YuGiOh/Products/Search?searchString=BROL-DE067&sellerCountry=7&language=3&minCondition=2&amount=3"
    );
  });
});

describe("classifyAgainstRange", () => {
  const range = { min: 10, opt: 14 };
  it("unter min (mit 3 % Toleranz) zu günstig, über opt zu teuer, dazwischen im Korridor", () => {
    expect(classifyAgainstRange(9, range)).toBe("zu_guenstig");
    expect(classifyAgainstRange(9.8, range)).toBe("im_korridor");
    expect(classifyAgainstRange(14.4, range)).toBe("im_korridor");
    expect(classifyAgainstRange(15, range)).toBe("zu_teuer");
    expect(classifyAgainstRange(0, range)).toBe("im_korridor");
  });
});
