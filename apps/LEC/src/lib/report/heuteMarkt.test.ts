import { describe, expect, it } from "vitest";
import { einEuroSchrittErlaubt, baueAbweichungsZeile, baueMarktZeile, baueRennerKarte, type HeuteRow, type ZeilenKontext } from "./heuteMarkt";
import type { MwAenderung } from "../market/history";
import { liegezeitText } from "./marktZeilen";
import type { RennerArticle } from "./morning";

const row = (o: Partial<HeuteRow> = {}): HeuteRow =>
  ({
    articleId: "a", nameRaw: "Yu-Gi-Oh! RA03-DE012 Geistungeheuer Ultra Rare", codeName: null, setCode: "RA03-DE012", rarity: "Ultra Rare", active: true, hidden: false, stock: 2, listingVk: 5.99, currentEk: 2, perMonth: 0.5, stockMonthsCover: 4, lifecycle: null,
    market: { value: 8.4, dynamicVk: 8.49, targetMin: 6, targetOpt: 8.49, range: null, capped: false, marginReachable: true, margin: 0.3, status: "zu_guenstig", rated: true } as never,
    sortiment: null, lastSoldAt: null, windows: {}, listedDays: 10, ...o,
  }) as HeuteRow;

const aend = (o: Partial<MwAenderung> = {}): MwAenderung => ({ articleId: "a", name: "Testkarte", stock: 2, vorher: 3.4, nachher: 7.2, pct: 1.12, gemeldet: true, diffEur: 3.8, trend: 0.31, pruefen: false, ...o });
const ctx = (rows: HeuteRow[], extra: Partial<ZeilenKontext> = {}): ZeilenKontext => ({ rows: new Map(rows.map((r) => [r.articleId, r])), bilder: { a: "v1" }, kurven: new Map([["a", [3.4, 7.2]]]), rennerIds: new Set(), done: undefined, today: "2026-12-09", ...extra });

describe("Zeile „Marktwert bewegt“", () => {
  it("übernimmt MW alt/neu, Differenz, Bild und Kurve und schlägt die Empfehlung auf x,99 vor (mehr als 1 € möglich)", () => {
    const z = baueMarktZeile(aend(), ctx([row()]));
    expect(z).toMatchObject({ articleId: "a", vorher: 3.4, nachher: 7.2, diffEur: 3.8, trend: 0.31, setCode: "RA03-DE012", rarity: "Ultra Rare", bild: "v1", kurve: [3.4, 7.2], vk: 5.99, vorschlag: 7.99, pruefen: false, erledigt: false });
    expect(z.grund).toBe("+2 € · Empfehlung 8,49 €");
    expect(z.cm).toMatch(/^https:\/\/www\.cardmarket\.com\//);
  });
  it("Prüfgruppe (≥ 80 %): kein VK-Vorschlag, Grund nennt die Zuordnung", () => {
    const z = baueMarktZeile(aend({ pct: 9.1, vorher: 0.45, nachher: 12.8, diffEur: 12.35, pruefen: true }), ctx([row()]));
    expect(z.vorschlag).toBeNull();
    expect(z.pruefen).toBe(true);
    expect(z.grund).toBe("erst Zuordnung prüfen");
  });
  it("unsichere Zuordnung (Rang-Rückfall, Mittelwert): kein Vorschlag, erst Zuordnung prüfen", () => {
    const z = baueMarktZeile(aend(), ctx([row({ market: { ...row().market!, unsicher: true } })]));
    expect(z.vorschlag).toBeNull();
    expect(z.pruefen).toBe(true);
    expect(z.grund).toBe("erst Zuordnung prüfen");
  });
  it("Ladenhüter: Anheben gesperrt, kein Vorschlag", () => {
    const z = baueMarktZeile(aend(), ctx([row({ lifecycle: "preis_senken" as never })]));
    expect(z.vorschlag).toBeNull();
    expect(z.grund).toBe("Anheben gesperrt (Ladenhüter)");
  });
  it("leere Karte: kein Vorschlag, „kein Angebot“; Renner-Kennzeichen aus der Rennerliste", () => {
    const z = baueMarktZeile(aend({ stock: 0 }), ctx([row({ stock: 0, listingVk: null })], { rennerIds: new Set(["a"]) }));
    expect(z).toMatchObject({ stock: 0, vk: null, vorschlag: null, grund: "kein Angebot", renner: true });
  });
  it("Häkchen aus der Erledigt-Liste (7 Tage Ruhe)", () => {
    const done = { "markt:a": { day: "2026-12-05", title: "x", kind: "markt" as const } };
    expect(baueMarktZeile(aend(), ctx([row()], { done })).erledigt).toBe(true);
    expect(baueMarktZeile(aend(), ctx([row()], { done: { "markt:a": { ...done["markt:a"], day: "2026-11-30" } } })).erledigt).toBe(false);
  });
});

describe("Renner-Karte", () => {
  const art = (o: Partial<RennerArticle> = {}): RennerArticle => ({ id: "a", name: "Renner", active: true, hidden: false, stock: 0, units365: 9, lastSoldAt: "2026-12-03", snoozeUntil: null, reorderedAt: null, monate: [0, 1, 2, 0, 0, 0, 0, 0, 0, 0, 0, 3], ...o });
  it("MW, EK, VK aus dem Sortiment, leer seit Tagen, Hinweis aus der heutigen Zeile", () => {
    const heute = baueMarktZeile(aend({ diffEur: -1.1 }), ctx([row()]));
    const k = baueRennerKarte(art(), row(), heute, { a: "v1" }, "2026-12-09");
    expect(k).toMatchObject({ id: "a", stock: 0, units365: 9, leerSeitTage: 6, mw: 8.4, ek: 2, vk: 5.99, bild: "v1" });
    expect(k.monate).toHaveLength(12);
    expect(k.hinweis?.richtung).toBe("down");
    expect(k.cm).toMatch(/^https:\/\/www\.cardmarket\.com\//);
  });
  it("mit Bestand: nicht „leer seit“", () => {
    expect(baueRennerKarte(art({ stock: 1 }), undefined, undefined, {}, "2026-12-09")).toMatchObject({ leerSeitTage: null, mw: null, ek: null, vk: null, hinweis: null, cm: null });
  });
});

describe("letzter EK als Vergleich (Chris 09.12.: „sehe keinen letzten EK“)", () => {
  it("Billbee-EK vor dem jüngsten Einkauf vor dem EK aus den Verkäufen", async () => {
    const { letzterEk } = await import("./heuteMarkt");
    const r = (currentEk: number | null, lastEk: number | null) => ({ currentEk, market: { lastEk } }) as never;
    expect(letzterEk(r(9.95, 5), 7)).toBe(9.95);
    expect(letzterEk(r(null, 5), 7)).toBe(7);
    expect(letzterEk(r(0, 5), undefined)).toBe(5);
    expect(letzterEk(r(null, null), undefined)).toBeNull();
    expect(letzterEk(undefined, 3.5)).toBe(3.5);
    // nichts im Stamm, kein Einkauf, kein Verkauf im Jahr: EK der letzten Bestellposition
    expect(letzterEk(r(null, null), undefined, 6.2)).toBe(6.2);
  });
});

describe("Preisprüfung (Chris 29.12.2026)", () => {
  const jetzt = new Date("2026-12-29T12:00:00Z");
  it("zu günstig: VK 5,99 gegen Empfehlung 8,49 → Zeile mit Vorschlag 7,99", () => {
    const z = baueAbweichungsZeile(row({ listingVk: 5.99 }), ctx([row()]), jetzt);
    expect(z).toMatchObject({ abweichung: "zu_guenstig", vk: 5.99, vorschlag: 7.99, diffEur: 0 });
    expect(z?.grund).toMatch(/^zu günstig/);
  });
  it("Ladenhüter-Sperre (nicht anheben): keine Zeile", () => {
    expect(baueAbweichungsZeile(row({ listingVk: 5.99, lifecycle: "preis_senken" as never }), ctx([row()]), jetzt)).toBeNull();
  });
  it("zu teuer: nur mit 90 Tagen ohne Verkauf", () => {
    const teuer = row({ listingVk: 19.99, market: { value: 8.4, dynamicVk: 8.49, targetMin: 6, targetOpt: 8.49 } as never });
    expect(baueAbweichungsZeile({ ...teuer, lastSoldAt: "2026-12-01", windows: { "365": { qty: 1 } } as never }, ctx([teuer]), jetzt)).toBeNull();
    const z = baueAbweichungsZeile({ ...teuer, lastSoldAt: "2026-06-01", windows: { "365": { qty: 1 } } as never }, ctx([teuer]), jetzt);
    expect(z).toMatchObject({ abweichung: "zu_teuer", vorschlag: 7.99 });
    expect(z?.ohneVerkaufTage).toBeGreaterThan(90);
  });
  it("Marktwert 0 oder nicht bewertet: keine Zeile", () => {
    const m = (o: object) => row({ listingVk: 4.99, market: { value: 0, dynamicVk: 13.99, targetMin: 10, targetOpt: 14.5, rated: true, ...o } as never });
    expect(baueAbweichungsZeile(m({}), ctx([row()]), jetzt)).toBeNull();
    expect(baueAbweichungsZeile(m({ value: 4, rated: false }), ctx([row()]), jetzt)).toBeNull();
  });
  it("ohne Bestand oder ohne VK: keine Zeile", () => {
    expect(baueAbweichungsZeile(row({ stock: 0 }), ctx([row()]), jetzt)).toBeNull();
    expect(baueAbweichungsZeile(row({ listingVk: null }), ctx([row()]), jetzt)).toBeNull();
  });
});

describe("1-€-Schritte (Chris 30.12.2026)", () => {
  it("nur bei VK 4,99, 5,99, 6,99; größere Schritte immer", () => {
    expect(einEuroSchrittErlaubt(5.99, 6.99)).toBe(true);
    expect(einEuroSchrittErlaubt(6.99, 5.99)).toBe(true);
    expect(einEuroSchrittErlaubt(7.99, 8.99)).toBe(false);
    expect(einEuroSchrittErlaubt(17.99, 18.99)).toBe(false);
    expect(einEuroSchrittErlaubt(17.99, 19.99)).toBe(true);
  });
  it("Zeile: 7,99 → 8,99 bekommt keinen Vorschlag, 5,99 → 6,99 schon", () => {
    const m = { value: 8.4, dynamicVk: 8.99, targetMin: 6, targetOpt: 9, rated: true } as never;
    const a = baueMarktZeile(aend(), ctx([row({ listingVk: 7.99, market: m })]));
    expect(a.vorschlag).toBeNull();
    expect(a.grund).toBe("1-€-Schritt nur bei VK 4,99 bis 6,99 €");
    expect(baueMarktZeile(aend(), ctx([row({ listingVk: 5.99, market: { ...(m as object), dynamicVk: 6.99, targetOpt: 7 } as never })])).vorschlag).toBe(6.99);
  });
});

describe("Liegezeit und Senk-Grund (Chris 31.12.2026)", () => {
  const teuer = (o: Partial<HeuteRow> = {}, abschlag = 0) => row({ listingVk: 11.99, market: { ...row().market!, dynamicVk: 7.99, targetMin: 6, targetOpt: 8.49, staleDiscount: abschlag } as never, ...o });
  it("nennt den Ladenhüter-Abschlag und die Tage seit dem letzten Verkauf", () => {
    const z = baueMarktZeile(aend(), ctx([teuer({ lastSoldAt: "2025-10-23T10:00:00Z" }, 0.3)]));
    expect(z.senkGrund).toBe("Ladenhüter-Abschlag −30 % eingerechnet");
    expect(z.liegt).toEqual({ tage: 412, nie: false });
    expect(liegezeitText(z.liegt!)).toBe("412 Tage ohne Verkauf · über 1 Jahr");
  });
  it("nie verkauft: Tage seit dem Einstellen; ohne Abschlag zählt die Zielspanne", () => {
    const z = baueMarktZeile(aend(), ctx([teuer({ listedDays: 40 })]));
    expect(z.senkGrund).toBe("VK über der Zielspanne zum Marktwert");
    expect(liegezeitText(z.liegt!)).toBe("nie verkauft, seit 40 Tagen eingestellt");
  });
  it("Verkäufe ohne Datum: keine geschätzte Zahl; beim Anheben kein Senk-Grund", () => {
    const z = baueMarktZeile(aend(), ctx([row({ windows: { all: { qty: 3 } } as never })]));
    expect(z.liegt).toBeNull();
    expect(z.senkGrund).toBeNull();
  });
});
