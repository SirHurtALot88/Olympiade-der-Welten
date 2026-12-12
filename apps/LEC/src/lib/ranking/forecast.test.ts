import { describe, expect, it } from "vitest";
import { appidsAusSuche, hypeWert, itemZuForecast, steamIdAus } from "./forecast";

describe("Game Forecast", () => {
  it("liest App-IDs aus der Steam-Suche, ohne Doppelte", () => {
    const html = '<a data-ds-appid="3734220" x><a data-ds-appid="2916700"><a data-ds-packageid="9" data-ds-appid="1,2"><a data-ds-appid="3734220">';
    expect(appidsAusSuche(html)).toEqual([3734220, 2916700]);
  });

  it("erkennt Steam-Profile", () => {
    expect(steamIdAus("https://steamcommunity.com/profiles/76561197960287930/")).toEqual({ id64: "76561197960287930" });
    expect(steamIdAus("76561197960287930")).toEqual({ id64: "76561197960287930" });
    expect(steamIdAus("https://steamcommunity.com/id/entenprinz")).toEqual({ vanity: "entenprinz" });
    expect(steamIdAus("entenprinz")).toEqual({ vanity: "entenprinz" });
    expect(steamIdAus("")).toBeNull();
    expect(steamIdAus("https://example.com/x y")).toBeNull();
  });

  it("macht aus einem Store-Eintrag die schlanke Form", () => {
    const tags = new Map([[19, "Action"], [1685, "Co-op"]]);
    const f = itemZuForecast(
      {
        appid: 5,
        name: "Test",
        type: 0,
        success: 1,
        visible: true,
        release: { steam_release_date: 1796742000, is_coming_soon: true, coming_soon_display: "date_full" },
        reviews: { summary_filtered: { review_count: 200, percent_positive: 90 } },
        best_purchase_option: { formatted_final_price: "19,99€", discount_pct: 10 },
        assets: { asset_url_format: "steam/apps/5/${FILENAME}?t=1", header: "abc/header.jpg" },
        tags: [{ tagid: 19 }, { tagid: 1685 }, { tagid: 999 }],
        categories: { supported_player_categoryids: [2, 38], controller_categoryids: [28] },
        basic_info: { short_description: "Kurz" },
      },
      tags
    );
    expect(f).toMatchObject({ appid: 5, kommend: true, positiv: 180, negativ: 20, preis: "19,99€", rabatt: 10, tags: ["Action", "Co-op"], koop: "online", controller: "voll" });
    expect(f?.bild).toBe("https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/5/abc/header.jpg?t=1");
    expect(itemZuForecast({ appid: 6, name: "DLC", type: 4, success: 1 }, tags)).toBeNull();
    expect(itemZuForecast({ appid: 7, name: "X", type: 0, success: 1, content_descriptorids: [1, 3] }, tags)?.erwachsen).toBe(true);
    expect(f?.erwachsen).toBe(false);
  });
});

describe("Hype im Forecast", () => {
  it("nimmt das stärkste Signal", () => {
    expect(hypeWert({ wunschRang: 0, baldRang: -1, neuRang: -1, reviews: 0 })).toEqual({ hype: 100, text: "Platz 1 der meistgewünschten Spiele auf Steam" });
    expect(hypeWert({ wunschRang: 199, baldRang: -1, neuRang: -1, reviews: 0 }).hype).toBe(50);
    expect(hypeWert({ wunschRang: -1, baldRang: 0, neuRang: -1, reviews: 0 }).hype).toBe(90);
    expect(hypeWert({ wunschRang: -1, baldRang: -1, neuRang: -1, reviews: 9999 }).hype).toBe(80);
    expect(hypeWert({ wunschRang: -1, baldRang: -1, neuRang: -1, reviews: 99 }).hype).toBe(40);
    expect(hypeWert({ wunschRang: -1, baldRang: -1, neuRang: 0, reviews: 99999 }).text).toBe("99.999 Steam-Reviews");
    expect(hypeWert({ wunschRang: -1, baldRang: -1, neuRang: -1, reviews: 0 })).toEqual({ hype: 0, text: "Kaum Aufmerksamkeit auf Steam" });
    expect(hypeWert({ wunschRang: -1, baldRang: -1, neuRang: -1, reviews: 500, topRang: 0 })).toEqual({ hype: 95, text: "Platz 1 der Steam-Topseller" });
    expect(hypeWert({ wunschRang: -1, baldRang: -1, neuRang: -1, reviews: 500, topRang: 99 }).hype).toBe(65);
  });
});
