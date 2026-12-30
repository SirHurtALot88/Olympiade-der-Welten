import { describe, expect, it } from "vitest";
import { isCardArticleName, parseSpielParam, spielVonName } from "./cardFilter";

describe("isCardArticleName", () => {
  it("erkennt Yu-Gi-Oh-Singles ueber den Set-Code", () => {
    expect(isCardArticleName("Yu-Gi-Oh! RA04-DE050 Mulreizendes Fuwalos Ultra Rare NM 1st")).toBe(
      true
    );
  });

  it("erkennt Bundles ohne Set-Code ueber den Yu-Gi-Oh-Marker", () => {
    expect(
      isCardArticleName("250 YuGiOh! Karten Sammlung Deutsch 30 Holos Ultra Secret Ghost Rare")
    ).toBe(true);
    expect(isCardArticleName("100 YuGiOh Karten Sammlung 15 Seltene")).toBe(true);
  });

  it("erkennt Pokemon (mit und ohne Akzent), sonst keine anderen Spiele", () => {
    expect(isCardArticleName("Pokémon Glurak EX 199/165 Deutsch NM")).toBe(true);
    expect(isCardArticleName("Pokemon Booster Display 36er")).toBe(true);
    expect(isCardArticleName("Magic: The Gathering Commander Deck")).toBe(true);
    expect(isCardArticleName("Dragon Ball Super Card Game Booster")).toBe(false);
  });

  it("filtert Privatverkaeufe (Schmuck/Elektronik) heraus", () => {
    expect(
      isCardArticleName("Schmuck Konvolut Pandora 925 Silber, CEM Ring 925, Konplott Statement Ring")
    ).toBe(false);
    expect(isCardArticleName("Apple iPhone Ladekabel original 1m")).toBe(false);
    expect(isCardArticleName("2 Euro Muenze Gedenkmuenze Sammlermuenze")).toBe(false);
  });
});

describe("spielVonName", () => {
  it("ordnet Titel dem Spiel zu, Standard ist Yu-Gi-Oh", () => {
    expect(spielVonName("Yu-Gi-Oh! RA04-DE050 Mulreizendes Fuwalos NM")).toBe("yugioh");
    expect(spielVonName("Pokémon Glurak EX 199/165 NM")).toBe("pokemon");
    expect(spielVonName("Pokemon 078/162 Flutter Mane")).toBe("pokemon");
    expect(spielVonName("Magic: The Gathering Commander Deck")).toBe("magic");
    expect(spielVonName("MTG Lightning Bolt NM")).toBe("magic");
    expect(spielVonName("Sonstiges Zubehör")).toBe("yugioh");
  });
  it("liest den Filterwert aus der URL", () => {
    expect(parseSpielParam("pokemon")).toBe("pokemon");
    expect(parseSpielParam(["magic"])).toBe("magic");
    expect(parseSpielParam("alle")).toBeNull();
    expect(parseSpielParam(undefined)).toBeNull();
  });
});
