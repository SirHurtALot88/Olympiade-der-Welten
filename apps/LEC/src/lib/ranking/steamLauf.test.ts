import { describe, expect, it } from "vitest";
import type { SteamDaten } from "./steam";
import { steamZusammen } from "./steamLauf";

const neu = (p: Partial<SteamDaten> = {}): SteamDaten => ({
  appid: 1, name: "X", positiv: 900, negativ: 100, reviewBasis: "all", release: "1. Jan. 2026", earlyAccess: false, preis: "19,99€", rabatt: 0,
  spielerJetzt: null, besitzer: null, metacritic: null, steamTags: ["RPG"], bild: "neu.jpg", stand: "08.12.2026", ...p,
});

describe("Steam-Lauf fürs Ranking", () => {
  it("übernimmt neue Zahlen und behält, was nur der alte Import kannte", () => {
    const alt = { appid: 1, positiv: 10, negativ: 5, spielerJetzt: 4784, besitzer: "5,000,000 .. 10,000,000", bild: "alt.jpg", steamTags: ["Alt"], stand: "05.12.2026" };
    expect(steamZusammen(alt, neu())).toMatchObject({ positiv: 900, negativ: 100, spielerJetzt: 4784, besitzer: "5,000,000 .. 10,000,000", bild: "neu.jpg", steamTags: ["RPG"], stand: "08.12.2026" });
    expect(steamZusammen(alt, neu({ bild: null, steamTags: [] }))).toMatchObject({ bild: "alt.jpg", steamTags: ["Alt"] });
    expect(steamZusammen(null, neu())).toMatchObject({ spielerJetzt: null, positiv: 900 });
  });
});
