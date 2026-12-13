import { describe, expect, it } from "vitest";
import { auswertenNamen, baueVorrat, gefragtFehlt, saubereZeile, seltenheiten, steigtProzent, vorratStatus, type GefragtKarte } from "./gefragt";
import { baueGefragtKarten } from "./gefragtBauen";
import { baueIdKarte, holeTurnierDecks, istAlt, zaehleDecks } from "./gefragtDecks";
import { gefragtKaufLink } from "./gefragtLink";
import { buildCatalogIndex, type CmPrice, type CmProduct, type RarityMap } from "../market/catalog";

const karte = (o: Partial<GefragtKarte> & { ygoId: number; nameEn: string }): GefragtKarte => ({ nameDe: null, decks: 10, kopien: 20, codes: [], drucke: [], ...o });
const druck = (setCode: string, rarity: string, trend: number) => ({ setCode, rarity, trend });

describe("seltenheiten", () => {
  it("zeigt nur 1,00 bis 10,00 € (Grenzen eingeschlossen) und je Seltenheit nur den günstigsten Druck mit Set-Code", () => {
    const s = seltenheiten([
      druck("AAA-EN001", "Super Rare", 3.5),
      druck("BBB-EN002", "Super Rare", 2.2),
      druck("CCC-EN003", "Starlight Rare", 200),
      druck("DDD-EN004", "Common", 0.2),
      druck("EEE-EN005", "Ultra Rare", 1),
      druck("FFF-EN006", "Secret Rare", 10),
      druck("GGG-EN007", "Ghost Rare", 10.01),
    ]);
    expect(s).toEqual([
      { rarity: "Ultra Rare", trend: 1, setCode: "EEE-EN005", steigtProzent: null },
      { rarity: "Super Rare", trend: 2.2, setCode: "BBB-EN002", steigtProzent: null },
      { rarity: "Secret Rare", trend: 10, setCode: "FFF-EN006", steigtProzent: null },
    ]);
  });
  it("keine Spanne: je Seltenheit genau ein Eintrag", () => {
    const s = seltenheiten([druck("A-EN1", "Rare", 1.5), druck("B-EN1", "Rare", 9)]);
    expect(s).toHaveLength(1);
    expect(s[0].trend).toBe(1.5);
  });
});

describe("gefragtFehlt", () => {
  const karten = [
    karte({ ygoId: 1, nameEn: "Alpha", nameDe: "Alfa", decks: 500, codes: ["AAA-EN001"], drucke: [druck("AAA-EN001", "Rare", 2)] }),
    karte({ ygoId: 2, nameEn: "Beta", decks: 400, codes: ["BBB-EN001"], drucke: [druck("BBB-EN001", "Rare", 3)] }),
    karte({ ygoId: 3, nameEn: "Gamma", decks: 900, codes: ["CCC-EN001"], drucke: [] }),
    karte({ ygoId: 4, nameEn: "Delta", decks: 300, codes: ["DDD-EN001", "DDD-EN100"], drucke: [druck("DDD-EN100", "Super Rare", 4)] }),
  ];
  it("Karten ohne Druck in der Spanne erscheinen nie, Sortierung nach Beliebtheit", () => {
    const z = gefragtFehlt(karten, baueVorrat([]));
    expect(z.map((x) => x.name)).toEqual(["Alfa", "Beta", "Delta"]);
  });
  it("blendet eine Karte aus, die in anderer Seltenheit vorrätig ist (Set-Code, deutsch -> englisch)", () => {
    // Chris hat Delta nur in der Ultra Rare aus einem anderen Set (DDD-DE001), die Liste zeigt die Super Rare DDD-EN100
    const v = baueVorrat([{ setCode: "DDD-DE001", nameRaw: "Yu-Gi-Oh! Delta DDD-DE001 Ultra Rare NM 1st", codeNameEn: "Delta", codeNameDe: null }]);
    expect(gefragtFehlt(karten, v).map((x) => x.name)).toEqual(["Alfa", "Beta"]);
  });
  it("blendet auch über den Namen aus, wenn der Code nicht passt", () => {
    const v = baueVorrat([{ setCode: null, nameRaw: "Yu-Gi-Oh! Beta NM", codeNameEn: null, codeNameDe: null }]);
    expect(gefragtFehlt(karten, v).map((x) => x.name)).toEqual(["Alfa", "Delta"]);
  });
  it("Mehrdeutiges bleibt sichtbar und ist als unsicher gekennzeichnet; Top-Grenze gilt", () => {
    const k = [karte({ ygoId: 9, nameEn: "Dark Magician Girl Special", decks: 5, drucke: [druck("X-EN1", "Rare", 2)] })];
    const v = baueVorrat([{ setCode: null, nameRaw: "Yu-Gi-Oh! Dark Magician Girl Special Edition Sammlung", codeNameEn: null, codeNameDe: null }]);
    expect(vorratStatus(k[0], v)).toBe("unsicher");
    expect(gefragtFehlt(k, v)[0].status).toBe("unsicher");
    expect(gefragtFehlt(karten, baueVorrat([]), 2)).toHaveLength(2);
  });
  it("ein Artikel mit zugeordnetem Code (anderer Karte) macht nichts unsicher", () => {
    const k = [karte({ ygoId: 9, nameEn: "Dark Magician Girl", decks: 5, drucke: [druck("X-EN1", "Rare", 2)] })];
    const v = baueVorrat([{ setCode: "ZZZ-DE001", nameRaw: "Yu-Gi-Oh! Dark Magician Girl the Dragon Knight", codeNameEn: "Dark Magician Girl the Dragon Knight", codeNameDe: null }]);
    expect(vorratStatus(k[0], v)).toBe("fehlt");
  });
});

describe("Namensliste", () => {
  const karten = [
    karte({ ygoId: 1, nameEn: "Ash Blossom & Joyous Spring", nameDe: "Aschenblüte & Freudiger Frühling", codes: ["A-EN1"], drucke: [druck("A-EN1", "Super Rare", 1.5), druck("B-EN1", "Ultra Rare", 2.5)] }),
    karte({ ygoId: 2, nameEn: "Infinite Impermanence", nameDe: "Unendliche Unbeständigkeit", codes: ["C-EN1"], drucke: [] }),
  ];
  it("in der eingefügten Reihenfolge, deutsch oder englisch, mit Nichtgefundenen und Vorschlag", () => {
    const v = baueVorrat([{ setCode: "C-DE001", nameRaw: "x", codeNameEn: "Infinite Impermanence", codeNameDe: null }]);
    const e = auswertenNamen("1. Infinite Impermanence\n\n  Aschenblüte & Freudiger Frühling \nGibt es nicht\nAschenbluete & Freudiger Fruehling\nAshh Blossom & Joyous Spring", karten, v);
    expect(e.zeilen.map((z) => [z.name, z.status, z.seltenheiten.length])).toEqual([
      ["Unendliche Unbeständigkeit", "da", 0],
      ["Aschenblüte & Freudiger Frühling", "fehlt", 2],
    ]);
    expect(e.nichtGefunden.map((n) => n.eingabe)).toEqual(["Gibt es nicht", "Ashh Blossom & Joyous Spring"]);
    expect(e.nichtGefunden[0].vorschlag).toBeNull();
    expect(e.nichtGefunden[1].vorschlag).toBe("Aschenblüte & Freudiger Frühling");
  });
  it("säubert Rang und Menge", () => {
    expect(saubereZeile(" 12) Foo Bar ")).toBe("Foo Bar");
    expect(saubereZeile("2x Foo")).toBe("Foo");
  });
});

describe("baueGefragtKarten (Katalog ohne Netz)", () => {
  const prod = (idProduct: number, name: string, idExpansion = 1): CmProduct => ({ idProduct, name, idExpansion });
  const preis = (idProduct: number, trend: number | null, avg7: number | null = null, avg30: number | null = null): CmPrice => ({ idProduct, avg: null, low: null, trend, avg1: null, avg7, avg30 });
  const ygo = [{ id: 7, name: "Testkarte", card_sets: [{ set_code: "TST-EN001", set_rarity: "Common" }, { set_code: "TST-EN002", set_rarity: "Rare" }], misc_info: [{ decks: 1234, viewsweek: 3 }] }];
  const index = buildCatalogIndex(ygo, [prod(1, "Testkarte"), prod(2, "Testkarte")], [preis(1, 2.5, 3, 2), preis(2, 50)]);
  const map: RarityMap = { TST: { "001": { common: 1 }, "002": { rare: 2 } } };
  it("nimmt den Trend, nur in der Spanne, und Aufrufe plus deutschen Namen", () => {
    const { karten, bericht } = baueGefragtKarten(ygo, new Map([[7, "Prüfkarte"]]), { decks: new Map([[7, 12]]), kopien: new Map([[7, 30]]) }, index, map);
    expect(karten[0]).toMatchObject({ ygoId: 7, nameDe: "Prüfkarte", decks: 12, kopien: 30, codes: ["TST-EN001", "TST-EN002"] });
    expect(karten[0].drucke).toEqual([{ setCode: "TST-EN001", rarity: "Common", trend: 2.5, avg7: 3, avg30: 2 }]);
    expect(bericht.mitDruckInSpanne).toBe(1);
  });
  it("Kaufen-Link: Suche nach dem deutschen Set-Code", () => {
    const url = gefragtKaufLink({ nameDe: "Prüfkarte", nameEn: "Testkarte" }, [{ rarity: "Common", trend: 2.5, setCode: "TST-EN001", steigtProzent: null }]);
    expect(url).toContain("cardmarket.com");
    expect(url).toContain("TST-001");
    expect(gefragtKaufLink({ nameDe: null, nameEn: "x" }, [])).toBeNull();
  });
});

describe("Sortierung nach Decks", () => {
  it("Decks absteigend, bei Gleichstand Kopien; Karten ohne Deck erscheinen nie", () => {
    const k = [
      karte({ ygoId: 1, nameEn: "Eins", decks: 5, kopien: 5, drucke: [druck("A-EN1", "Rare", 2)] }),
      karte({ ygoId: 2, nameEn: "Zwei", decks: 50, kopien: 90, drucke: [druck("B-EN1", "Rare", 2)] }),
      karte({ ygoId: 3, nameEn: "Drei", decks: 5, kopien: 15, drucke: [druck("C-EN1", "Rare", 2)] }),
      karte({ ygoId: 4, nameEn: "Vier", decks: 0, kopien: 0, drucke: [druck("D-EN1", "Rare", 2)] }),
    ];
    const z = gefragtFehlt(k, baueVorrat([]));
    expect(z.map((x) => x.name)).toEqual(["Zwei", "Drei", "Eins"]);
    expect(z[0]).toMatchObject({ decks: 50, kopien: 90 });
  });
});

describe("Preis steigt", () => {
  it("ab 15 % (avg7 gegen avg30), Prozent gerundet; sonst nichts", () => {
    expect(steigtProzent(1.15, 1)).toBe(15);
    expect(steigtProzent(1.149, 1)).toBeNull();
    expect(steigtProzent(3, 2)).toBe(50);
    expect(steigtProzent(3, 0)).toBeNull();
    expect(steigtProzent(3, null)).toBeNull();
    expect(steigtProzent(null, 2)).toBeNull();
    expect(steigtProzent(1, 2)).toBeNull();
  });
  it("der Hinweis hängt am günstigsten Druck der Seltenheit", () => {
    const s = seltenheiten([{ setCode: "A-EN1", rarity: "Rare", trend: 2, avg7: 3, avg30: 2 }, { setCode: "B-EN1", rarity: "Rare", trend: 5, avg7: 9, avg30: 5 }]);
    expect(s).toEqual([{ rarity: "Rare", trend: 2, setCode: "A-EN1", steigtProzent: 50 }]);
  });
});

describe("Turnierdecks zählen", () => {
  const j = (a: (string | number)[]) => JSON.stringify(a.map(String));
  const idKarte = baueIdKarte([{ id: 100, card_images: [{ id: 100 }, { id: 101 }] }, { id: 200 }, { id: 300 }]);
  it("Bild-ID wird auf die Haupt-ID abgebildet", () => {
    expect(idKarte.get(101)).toBe(100);
    expect(idKarte.get(999)).toBeUndefined();
  });
  it("je Deck einmal (main+extra+side), Kopien gesamt, unbekannte IDs und alte Decks zählen nicht", () => {
    const z = zaehleDecks(
      [
        { main_deck: j([100, 100, 100, 200]), extra_deck: j([300]), side_deck: j([100, 999]), submit_date: "1 week ago" },
        { main_deck: j([101, 200]), extra_deck: j([]), side_deck: null, submit_date: "4 weeks ago" },
        { main_deck: j([100]), extra_deck: j([]), side_deck: j([]), submit_date: "1 month ago" },
      ],
      idKarte
    );
    expect(z.anzahl).toBe(2);
    expect(z.decks.get(100)).toBe(2);
    expect(z.kopien.get(100)).toBe(5);
    expect(z.decks.get(200)).toBe(2);
    expect(z.decks.get(300)).toBe(1);
    expect(z.decks.has(999)).toBe(false);
  });
  it("istAlt erkennt month/year", () => {
    expect(["1 month ago", "3 months ago", "1 year ago"].every(istAlt)).toBe(true);
    expect(["4 weeks ago", "2 days ago", "3 hours ago", null].some(istAlt)).toBe(false);
  });
  it("Abruf bricht ab, sobald eine Seite überwiegend aus month/year besteht, und pausiert zwischen den Abrufen", async () => {
    const deck = (d: string) => ({ main_deck: j([100]), extra_deck: "[]", side_deck: "[]", submit_date: d });
    const seiten = [Array(20).fill(deck("1 week ago")), [...Array(10).fill(deck("4 weeks ago")), ...Array(10).fill(deck("1 month ago"))], Array(20).fill(deck("2 months ago"))];
    const urls: string[] = [];
    const pausen: number[] = [];
    let n = 0;
    const f = (async (u: string) => {
      urls.push(u);
      return { ok: true, status: 200, json: async () => seiten[n++] ?? [] };
    }) as unknown as typeof fetch;
    const r = await holeTurnierDecks(f, { schlafen: async (ms) => void pausen.push(ms) });
    expect(r.seiten).toBe(2);
    expect(r.decks).toHaveLength(30);
    expect(urls[1]).toContain("offset=20");
    expect(pausen).toEqual([1000]);
  });
  it("Abruf: leere Seite beendet, harte Obergrenze gilt", async () => {
    const mk = (seite: unknown[]) => (async () => ({ ok: true, status: 200, json: async () => seite })) as unknown as typeof fetch;
    expect((await holeTurnierDecks(mk([]), { schlafen: async () => undefined })).seiten).toBe(1);
    const voll = Array(20).fill({ main_deck: "[]", submit_date: "1 day ago" });
    expect((await holeTurnierDecks(mk(voll), { schlafen: async () => undefined, maxSeiten: 3 })).seiten).toBe(3);
  });
});
