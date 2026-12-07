import { describe, expect, it } from "vitest";
import { angebotAus, angebotKandidaten, steamNormalpreis } from "./angebote";
import type { ForecastSpiel } from "./forecast";
import type { KeyPreis } from "./keypreis";

function spiel(p: Partial<ForecastSpiel> & { appid: number }): ForecastSpiel {
  return {
    name: `Spiel ${p.appid}`, release: 1, genauigkeit: "date_full", kommend: false, earlyAccess: false, positiv: 900, negativ: 100,
    preis: "20,00€", rabatt: 0, bild: null, tags: [], kurz: "", koop: null, quellen: ["neu"], hype: 70, hypeText: "", erwachsen: false,
    wunschPrio: null, wunschSeit: null,
    ...p,
  } as ForecastSpiel;
}

const key = (preis: number, unsicher = false): KeyPreis => ({
  gefunden: true, name: "x", unsicher, link: "https://www.keyforsteam.de/x", bester: { preis, haendler: "Loaded", gutschein: null, ersparnis: null },
  tiefst: { preis: preis - 1, haendler: "Gamivo", datum: "2026-11-01" }, loaded: null, steam: null, instantGaming: null, angebote: 3, stand: "x",
});

describe("Game-Ranking-Angebote", () => {
  it("rechnet den Steam-Normalpreis aus dem Rabatt zurück", () => {
    expect(steamNormalpreis(15, 50)).toBe(30);
    expect(steamNormalpreis(20, 0)).toBe(20);
  });

  it("nimmt den günstigeren Weg und rechnet den Rabatt gegen den Normalpreis", () => {
    const k = angebotAus(spiel({ appid: 1, preis: "20,00€" }), "wunsch", key(5));
    expect(k).toMatchObject({ key: 5, bester: 5, besterBei: "key", rabatt: 0.75, ersparnis: 0.75, tiefst: 4, steamNormal: 20 });
    const st = angebotAus(spiel({ appid: 2, preis: "6,00€", rabatt: 80 }), "hype", key(8));
    expect(st).toMatchObject({ bester: 6, besterBei: "steam", steamNormal: 30, rabatt: 0.8, ersparnis: -0.33 });
    expect(angebotAus(spiel({ appid: 3 }), "hype", key(5, true))).toMatchObject({ key: null, haendler: null, rabatt: 0 });
    expect(angebotAus(spiel({ appid: 4, preis: "Kostenlos" }), "hype", null)).toBeNull();
    expect(angebotAus(spiel({ appid: 5, preis: null }), "hype", null)).toBeNull();
  });

  it("wählt Wishlist und Hype-Spiele, ohne Besitz, Abgelehntes, Kommendes und Schwaches", () => {
    const fc = [
      spiel({ appid: 1, quellen: ["wunsch"], hype: 10 }),
      spiel({ appid: 2, quellen: ["wunsch"], kommend: true }),
      spiel({ appid: 3, quellen: ["neu", "wunsch"] }),
      spiel({ appid: 4 }),
      spiel({ appid: 5, hype: 40 }),
      spiel({ appid: 6, positiv: 500, negativ: 500 }),
      spiel({ appid: 7, positiv: 90, negativ: 10 }),
      spiel({ appid: 8 }),
      spiel({ appid: 9 }),
    ];
    const top = [spiel({ appid: 10, quellen: [], hype: 90 }), spiel({ appid: 4, quellen: [], hype: 95 })];
    const l = angebotKandidaten(fc, top, new Set([8]), new Set([9]));
    expect(l.map((x) => `${x.quelle}:${x.s.appid}`)).toEqual(["wunsch:1", "wunsch:3", "hype:4", "hype:10"]);
    expect(l.find((x) => x.s.appid === 4)!.s.hype).toBe(95);
  });
});
