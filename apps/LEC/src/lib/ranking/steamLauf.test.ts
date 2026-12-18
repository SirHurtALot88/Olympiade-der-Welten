import { describe, expect, it } from "vitest";
import type { SteamDaten } from "./steam";
import { steamZusammen } from "./steamLauf";

const neu = (p: Partial<SteamDaten> = {}): SteamDaten => ({
  appid: 1, name: "X", positiv: 900, negativ: 100, reviewBasis: "all", release: "1. Jan. 2026", earlyAccess: false, preis: "19,99€", rabatt: 0,
  spielerJetzt: null, besitzer: null, metacritic: null, steamTags: ["RPG"], mac: false, deck: "unbekannt", bild: "neu.jpg", stand: "08.12.2026", ...p,
});

describe("Steam-Lauf fürs Ranking", () => {
  it("übernimmt neue Zahlen und behält, was nur der alte Import kannte", () => {
    const alt = { appid: 1, positiv: 10, negativ: 5, spielerJetzt: 4784, besitzer: "5,000,000 .. 10,000,000", bild: "alt.jpg", steamTags: ["Alt"], stand: "05.12.2026" };
    expect(steamZusammen(alt, neu())).toMatchObject({ positiv: 900, negativ: 100, spielerJetzt: 4784, besitzer: "5,000,000 .. 10,000,000", bild: "neu.jpg", steamTags: ["RPG"], stand: "08.12.2026" });
    expect(steamZusammen(alt, neu({ bild: null, steamTags: [] }))).toMatchObject({ bild: "alt.jpg", steamTags: ["Alt"] });
    expect(steamZusammen(null, neu())).toMatchObject({ spielerJetzt: null, positiv: 900 });
  });
});

import { preisInCent, preisVerlaufNeu } from "./steamLauf";
describe("Preisverlauf", () => {
  it("liest Preise in Cent", () => {
    expect([preisInCent("47,99€"), preisInCent("1.299,00 €"), preisInCent("kostenlos"), preisInCent("9,9€"), preisInCent(null)]).toEqual([4799, 129900, 0, 990, null]);
  });
  it("ein Punkt je Tag, ältester fällt weg", () => {
    const t = new Date("2026-12-18T03:00:00Z");
    let v = preisVerlaufNeu([], "20,00€", t);
    v = preisVerlaufNeu(v, "15,00€", t);
    expect(v).toEqual([["2026-12-18", 1500]]);
    v = preisVerlaufNeu(v, "12,00€", new Date("2026-12-19T03:00:00Z"));
    expect(v.length).toBe(2);
    expect(preisVerlaufNeu(v, "kaputt", t)).toEqual(v);
    const lang = Array.from({ length: 150 }, (_, i) => [`2026-01-${i}`, i] as [string, number]);
    expect(preisVerlaufNeu(lang, "1,00€", t).length).toBe(150);
  });
});
