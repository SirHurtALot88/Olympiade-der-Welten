import { describe, expect, it } from "vitest";
import { naechsteStufe, vorschlagZurEmpfehlung } from "./marktZeilen";
import { berechneLage, filterSortiere, monatsVerkaeufe, rennerHinweis, START_FILTER, START_SORT, tageLeiste, vkGrund, type MarktZeile } from "./marktZeilen";
import { priceStep } from "../pricing/priceStep";
import type { MorningEntry } from "./morning";

const z = (id: string, o: Partial<MarktZeile> = {}): MarktZeile => ({
  articleId: id, name: `Karte ${id}`, setCode: null, rarity: null, stock: 1, vorher: 5, nachher: 6, diffEur: 1, pct: 0.2, trend: null, gemeldet: false, pruefen: false,
  vk: 5.99, vorschlag: null, ek: null, cm: null, grund: "", renner: false, bild: null, kurve: [], erledigt: false, ...o,
});

describe("Marktliste: Filter und Sortierung", () => {
  const liste = [
    z("a", { diffEur: 1.2, vorschlag: 6.99 }),
    z("b", { diffEur: -3.1, vorschlag: 4.99, vk: 5.99 }),
    z("c", { diffEur: 0.5, stock: 0 }),
    z("p", { diffEur: 12, pct: 9.1, pruefen: true }),
    z("d", { diffEur: -0.4 }),
  ];
  it("Standard: nach |Euro| absteigend, nur mit Bestand, Prüfgruppe getrennt am Ende", () => {
    const r = filterSortiere(liste, START_FILTER, START_SORT);
    expect(r.ok.map((x) => x.articleId)).toEqual(["b", "a", "d"]);
    expect(r.pruefen.map((x) => x.articleId)).toEqual(["p"]);
  });
  it("ohne „nur mit Bestand“ erscheinen leere Karten", () => {
    expect(filterSortiere(liste, { ...START_FILTER, nurBestand: false }, START_SORT).ok.map((x) => x.articleId)).toEqual(["b", "a", "c", "d"]);
  });
  it("Richtung und „nur mit VK-Vorschlag“", () => {
    expect(filterSortiere(liste, { ...START_FILTER, richtung: "runter" }, START_SORT).ok.map((x) => x.articleId)).toEqual(["b", "d"]);
    expect(filterSortiere(liste, { ...START_FILTER, richtung: "hoch" }, START_SORT).ok.map((x) => x.articleId)).toEqual(["a"]);
    expect(filterSortiere(liste, { ...START_FILTER, nurVorschlag: true }, START_SORT)).toMatchObject({ ok: [{ articleId: "b" }, { articleId: "a" }], pruefen: [] });
  });
  it("Spaltenköpfe: Name A bis Z, Bestand, MW neu, umkehrbar", () => {
    const l = [z("x", { name: "Zeta", stock: 1, nachher: 3 }), z("y", { name: "Alpha", stock: 5, nachher: 9 }), z("w", { name: "Mitte", stock: 3, nachher: 1 })];
    const ids = (key: "name" | "stock" | "neu", ab: boolean) => filterSortiere(l, START_FILTER, { key, ab }).ok.map((r) => r.articleId);
    expect(ids("name", true)).toEqual(["y", "w", "x"]);
    expect(ids("name", false)).toEqual(["x", "w", "y"]);
    expect(ids("stock", true)).toEqual(["y", "w", "x"]);
    expect(ids("neu", false)).toEqual(["w", "x", "y"]);
  });
  it("VK-Spalte: Zeilen mit Vorschlag zuerst (größter Schritt), danach nach VK", () => {
    const l = [z("k", { vk: 20 }), z("s", { vk: 5.99, vorschlag: 6.99 }), z("g", { vk: 10, vorschlag: 12 })];
    expect(filterSortiere(l, START_FILTER, { key: "vk", ab: true }).ok.map((r) => r.articleId)).toEqual(["g", "s", "k"]);
  });
});

describe("VK-Begründung", () => {
  it("nennt Schritt und Empfehlung, sonst den Grund fürs Halten", () => {
    const p = (recommended: number | null, ladenhueter = false, price = 5.99) => priceStep({ price, recommended, ladenhueter });
    const g = (price: number | null, rec: number | null, s: ReturnType<typeof p> | null, stock = 1) => vkGrund({ price, recommended: rec, action: s?.action ?? null, reason: s?.reason ?? "", stock });
    expect(g(5.99, 8.49, p(8.49))).toBe("+1 € · Empfehlung 8,49 €");
    expect(g(5.99, 3.49, p(3.49))).toBe("−1 € · Empfehlung 3,49 €");
    expect(g(5.99, 8.49, p(8.49, true))).toBe("Anheben gesperrt (Ladenhüter)");
    expect(g(5.99, 6.2, p(6.2))).toBe("halten: Abstand unter 1 €");
    expect(g(5.99, null, p(null))).toBe("keine Empfehlung (Marktwert oder EK fehlt)");
    expect(g(null, null, null, 0)).toBe("kein Angebot");
  });
});

describe("Renner-Hilfen", () => {
  it("Monatsverkäufe: 12 Werte, laufender Monat zuletzt, ältere fallen weg", () => {
    const now = new Date("2026-12-09T10:00:00Z");
    const m = monatsVerkaeufe([{ soldAt: new Date("2026-12-01T10:00:00Z"), qty: 2 }, { soldAt: new Date("2026-11-30T10:00:00Z"), qty: 1 }, { soldAt: new Date("2026-01-05T10:00:00Z"), qty: 3 }, { soldAt: new Date("2025-12-20T10:00:00Z"), qty: 9 }], now);
    expect(m).toHaveLength(12);
    expect(m[11]).toBe(2);
    expect(m[10]).toBe(1);
    expect(m[0]).toBe(3);
    expect(m.reduce((a, b) => a + b, 0)).toBe(6);
  });
  it("Hinweis zur heutigen Bewegung", () => {
    expect(rennerHinweis(undefined)).toBeNull();
    expect(rennerHinweis({ diffEur: 0.9, vorschlag: null })).toMatchObject({ richtung: "up", text: "MW 14 T +0,90 €: Nachkauf wird teurer" });
    expect(rennerHinweis({ diffEur: -1.1, vorschlag: 4.99 })?.text).toBe("MW 14 T −1,10 €: Nachkauf ist günstiger geworden, steht links mit VK-Vorschlag");
  });
});

describe("Kacheln und 14-Tage-Leiste", () => {
  const e = (o: Partial<MorningEntry>): MorningEntry => ({ kind: "steuer", title: "", detail: "", href: "/steuer", key: "k", ...o });
  it("Lage zählt Renner, Bewegungen, Vorschläge, Rücklage und Frist", () => {
    const heute = [z("a", { diffEur: 1, vorschlag: 6.99, vk: 5.99 }), z("b", { diffEur: -1, vorschlag: 4.99, vk: 5.99 }), z("c", { diffEur: -2, pruefen: true })];
    const l = berechneLage({
      heute,
      renner: [{ stock: 0 }, { stock: 0 }, { stock: 1 }],
      tage: [{ aenderungen: heute }, { aenderungen: [] }],
      entries: [e({ key: "steuer:ruecklage:2026-11", amount: 140 }), e({ key: "steuer:frist:2026-M11", due: "2026-12-10" })],
      today: "2026-12-09",
    });
    expect(l).toMatchObject({ rennerLeer: 2, rennerKnapp: 1, bewegt: 3, hoch: 1, runter: 2, pruefen: 1, vorschlaege: 2, anheben: 1, senken: 1, ruecklage: 140, steuerText: "Voranmeldung fällig morgen", aenderungen14: 3 });
  });
  it("14 Tage bis heute, leere Tage mit Nullen", () => {
    const t = tageLeiste([{ day: "2026-12-09", hoch: 2, runter: 1, aenderungen: [{ gemeldet: true } as never, { gemeldet: false } as never, { gemeldet: false } as never] }], "2026-12-09");
    expect(t).toHaveLength(14);
    expect(t[0].day).toBe("2026-11-26");
    expect(t[13]).toEqual({ day: "2026-12-09", hoch: 2, runter: 1, gemeldet: 1 });
    expect(t[5]).toEqual({ day: "2026-12-01", hoch: 0, runter: 0, gemeldet: 0 });
  });
});

describe("Vorschlag direkt zur Empfehlung (Chris 09.12.2026)", () => {
  it("höchste x,99-Stufe nicht über der Empfehlung", () => {
    expect(naechsteStufe(8.49)).toBe(7.99);
    expect(naechsteStufe(27.99)).toBe(27.99);
    expect(naechsteStufe(6.1)).toBe(5.99);
    expect(naechsteStufe(0.5)).toBe(0.99);
  });
  it("Richtung aus dem Preis-Schritt, Sprung über mehrere Euro; sonst der 1-€-Schritt", () => {
    expect(vorschlagZurEmpfehlung(29.99, 21.4, "-1", 28.99)).toBe(20.99);
    expect(vorschlagZurEmpfehlung(4.99, 9.2, "+1", 5.99)).toBe(8.99);
    // Stufe läge auf dem Preis: 1-€-Schritt
    expect(vorschlagZurEmpfehlung(5.99, 6.3, "+1", 6.99)).toBe(6.99);
    expect(vorschlagZurEmpfehlung(5.99, 9, "halten", 5.99)).toBeNull();
  });
});


describe("Preisprüfung: Abweichung von der VK-Formel (Chris 29.12.2026)", async () => {
  const { abweichungsUrteil, abweichungsGrund } = await import("./marktZeilen");
  it("zu günstig: Empfehlung ≥ 25 % und ≥ 2 € über dem VK, Anheben erlaubt", () => {
    expect(abweichungsUrteil({ price: 8.99, recommended: 14.99, action: "+1", ohneVerkaufTage: 3 })?.art).toBe("zu_guenstig");
    expect(abweichungsUrteil({ price: 8.99, recommended: 10.49, action: "+1", ohneVerkaufTage: 3 })).toBeNull();
    expect(abweichungsUrteil({ price: 8.99, recommended: 14.99, action: "halten", ohneVerkaufTage: 3 })).toBeNull();
  });
  it("zu teuer nur mit 90 Tagen ohne Verkauf", () => {
    expect(abweichungsUrteil({ price: 20.99, recommended: 12.99, action: "-1", ohneVerkaufTage: 120 })?.art).toBe("zu_teuer");
    expect(abweichungsUrteil({ price: 20.99, recommended: 12.99, action: "-1", ohneVerkaufTage: 30 })).toBeNull();
    expect(abweichungsUrteil({ price: 20.99, recommended: 12.99, action: "-1", ohneVerkaufTage: null })).toBeNull();
  });
  it("Grund nennt Abstand, Empfehlung und Tage", () => {
    expect(abweichungsGrund("zu_teuer", 0.6, 12.99, 120)).toBe("überteuert: 60 % über der Empfehlung 12,99 €, 120 Tage ohne Verkauf");
    expect(abweichungsGrund("zu_guenstig", -0.4, 14.99, null)).toBe("zu günstig: 40 % unter der Empfehlung 14,99 €");
  });
});

describe("Filter Preisprüfung (Chris 29.12.2026)", async () => {
  const { filterSortiere, START_SORT } = await import("./marktZeilen");
  const z = (o: object) => ({ articleId: "x", name: "N", stock: 1, diffEur: 0, pct: 0, vorschlag: 1, pruefen: false, ...o }) as never;
  it("Zu günstig / Zu teuer lassen Marktwert-Zeilen weg und sortieren nach Abstand", () => {
    const liste = [z({ articleId: "a", diffEur: 3 }), z({ articleId: "b", abweichung: "zu_guenstig", pct: -0.3 }), z({ articleId: "c", abweichung: "zu_guenstig", pct: -0.6 })];
    const r = filterSortiere(liste.filter((x: { abweichung?: string }) => x.abweichung === "zu_guenstig"), { richtung: "alle", nurBestand: true, nurVorschlag: false }, START_SORT).ok;
    expect(r.map((x) => x.articleId)).toEqual(["c", "b"]);
    expect(filterSortiere(liste, { richtung: "hoch", nurBestand: true, nurVorschlag: false }, START_SORT).ok.map((x) => x.articleId)).toEqual(["a"]);
  });
});
