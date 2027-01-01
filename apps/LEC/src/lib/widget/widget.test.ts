import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "../pipeline/testDb";
import { baueWidget, euroText, kleinEuroText, prozentMitVorzeichen, prozentText, standText, widgetAlsText, type WidgetInput } from "./widget";
import { erzeugeWidgetSchluessel, pruefeWidgetSchluessel, widerrufeWidgetSchluessel, widgetSchluesselStatus } from "./schluessel";
import { loadWidget } from "./load";

const now = new Date("2026-12-06T07:14:00Z"); // 08:14 Berlin, Sonntag
const per = (revenue: number, profit: number | null, margin: number | null, count = 3) => ({ revenue, profit, margin, count, estimated: false });

function eingabe(over: Partial<WidgetInput> = {}): WidgetInput {
  return {
    now,
    heute: per(58.4, 17, 0.29),
    woche: per(612.34, 300, 0.49, 20),
    monat: per(1160, 540, 0.465, 40),
    plan: { revenue: 2000, share: 6 / 31, day: 6, daysInMonth: 31, source: "forecast" },
    tageUmsatz: { "2026-12-01": 100, "2026-12-02": 0, "2026-12-03": 150, "2026-12-05": 40, "2026-12-06": 58.4, "2026-12-20": 999 },
    versand: { offen: 4, aeltestePlacedAt: "2026-12-04T22:30:00Z" },
    topSeller: [{ name: "Marshmallon", stueck: 5, umsatz: 86.4, id: "art-1" }, { name: "Ash Blossom", stueck: 3, umsatz: 1234.5 }],
    renner: { leer: 5, entgehtWoche: 80, baldLeer: 7, top: [{ name: "A", entgehtWoche: 10 }, { name: "B", entgehtWoche: 40, id: "art-b", cardmarketUrl: "https://www.cardmarket.com/x" }, { name: "C", entgehtWoche: 25 }, { name: "D", entgehtWoche: 5 }, { name: "E", entgehtWoche: 4 }, { name: "F", entgehtWoche: 3 }, { name: "G", entgehtWoche: 1 }] },
    ...over,
  };
}

describe("Formatierung", () => {
  it("Euro ganz, Tausenderpunkt, ASCII-Minus", () => {
    expect(euroText(58.4)).toBe("58 €");
    expect(euroText(1234.5)).toBe("1.235 €");
    expect(euroText(-12)).toBe("-12 €");
    expect(kleinEuroText(0.149)).toBe("0,15 €");
    expect(kleinEuroText(5.25)).toBe("5,25 €");
    expect(kleinEuroText(-0.5)).toBe("-0,50 €");
    expect(kleinEuroText(12.4)).toBe("12 €");
    expect(prozentText(28.6)).toBe("29 %");
    expect(prozentMitVorzeichen(16.2)).toBe("+16 %");
    expect(prozentMitVorzeichen(-4.4)).toBe("-4 %");
    expect(prozentMitVorzeichen(0.2)).toBe("±0 %");
  });
  it("Stand in Berliner Zeit", () => {
    expect(standText(now)).toBe("06.12. 08:14");
    expect(standText(new Date("2026-07-01T22:30:00Z"))).toBe("02.07. 00:30");
  });
});

describe("baueWidget", () => {
  it("Zeiträume, Beträge und Texte", () => {
    const w = baueWidget(eingabe());
    expect(w.stand).toBe(now.toISOString());
    expect(w.standText).toBe("06.12. 08:14");
    expect(w.zeitraum.heute).toBe("06.12.");
    expect(w.zeitraum.woche).toContain("Letzte 7 Tage, 30.11. bis 06.12.");
    expect(w.zeitraum.monat).toBe("01.12. bis 06.12.");
    expect(w.heute).toMatchObject({ umsatz: 58.4, umsatzText: "58 €", db2: 17, db2Text: "17 €", quote: 29, quoteText: "29 %" });
    expect(w.woche?.umsatz).toBe(612.34);
    expect(w.monat?.quoteText).toBe("47 %");
  });
  it("Quote bei Umsatz 0 oder ohne EK ist null und „–“", () => {
    const w = baueWidget(eingabe({ heute: per(0, null, null, 0) }));
    expect(w.heute).toMatchObject({ umsatz: 0, db2: null, db2Text: "–", quote: null, quoteText: "–" });
  });
  it("Monat gegen Plan: Abweichung, Plan bis heute, Anteil erreicht", () => {
    const w = baueWidget(eingabe());
    const p = w.monatGegenPlan!;
    expect(p.planBisHeute).toBe(387.1);
    expect(p.abweichungProzent).toBe(199.7);
    expect(p.abweichungText).toBe("+200 %");
    expect(p.planMonatText).toBe("2.000 €");
    expect(p.anteilErreichtText).toBe("58 %");
    const unter = baueWidget(eingabe({ monat: per(300, 100, 0.3), plan: { revenue: 2000, share: 0.5, day: 15, daysInMonth: 30, source: "budget" } })).monatGegenPlan!;
    expect(unter.abweichungText).toBe("-70 %");
    expect(unter.quelle).toBe("budget");
  });
  it("kein Plan: Teil ist null", () => {
    expect(baueWidget(eingabe({ plan: null })).monatGegenPlan).toBeNull();
    expect(baueWidget(eingabe({ plan: { revenue: 0, share: 0.2, day: 1, daysInMonth: 31, source: "forecast" } })).monatGegenPlan).toBeNull();
  });
  it("Renner: Top 5 nach Entgang sortiert, die ersten drei wie bisher", () => {
    const r = baueWidget(eingabe()).renner!;
    expect(r.top.map((z) => z.name)).toEqual(["B", "C", "A", "D", "E"]);
    expect(r.leer).toBe(5);
    expect(r.baldLeer).toBe(7);
    expect(r.entgehtWocheText).toBe("80 €");
        expect(r.top[0].entgehtWocheText).toBe("40 €");
  });
  it("Tagesreihe: Zukunft, Skalierung, Balken in Prozent, Plan je Tag", () => {
    const t = baueWidget(eingabe()).tage!;
    expect(t.werte).toHaveLength(31);
    expect(t.planJeTag).toBe(64.52);
    expect(t.max).toBe(150);
    expect(t.werte[0]).toEqual({ tag: 1, umsatz: 100, zukunft: false });
    expect(t.werte[5]).toEqual({ tag: 6, umsatz: 58.4, zukunft: false });
    expect(t.werte[6]).toEqual({ tag: 7, umsatz: 0, zukunft: true });
    expect(t.werte[19]).toEqual({ tag: 20, umsatz: 0, zukunft: true });
    expect(t.balken).toHaveLength(31);
    expect(t.balken.slice(0, 6)).toEqual([67, 0, 100, 0, 27, 39]);
    expect(t.balken[19]).toBe(0);
    expect(t.planProzent).toBe(43);
    const ohnePlan = baueWidget(eingabe({ plan: null })).tage!;
    expect(ohnePlan.planJeTag).toBeNull();
    expect(ohnePlan.planProzent).toBeNull();
    const planGroesser = baueWidget(eingabe({ plan: { revenue: 31 * 300, share: 0.2, day: 6, daysInMonth: 31, source: "budget" } })).tage!;
    expect(planGroesser.max).toBe(300);
    expect(planGroesser.planProzent).toBe(100);
    expect(planGroesser.balken[2]).toBe(50);
    const leer = baueWidget(eingabe({ tageUmsatz: {}, plan: null })).tage!;
    expect(leer.max).toBe(0);
    expect(leer.balken.every((b) => b === 0)).toBe(true);
    expect(baueWidget(eingabe({ tageUmsatz: null })).tage).toBeNull();
  });
  it("Versand: Anzahl und Alter der ältesten offenen als Text", () => {
    const v = (placed: string | null, offen = 2) => baueWidget(eingabe({ versand: { offen, aeltestePlacedAt: placed } })).versand!;
    expect(v("2026-12-05T10:00:00Z")).toEqual({ offen: 2, aeltesteSeitTagen: 1, aeltesteText: "seit gestern" });
    expect(v("2026-12-05T23:30:00Z")).toMatchObject({ aeltesteSeitTagen: 0, aeltesteText: "heute" }); // 06.12. 00:30 Berlin
    expect(v("2026-12-06T05:00:00Z")).toMatchObject({ aeltesteSeitTagen: 0, aeltesteText: "heute" });
    expect(v("2026-12-03T10:00:00Z")).toMatchObject({ aeltesteSeitTagen: 3, aeltesteText: "seit 3 Tagen" });
    expect(v(null, 0)).toEqual({ offen: 0, aeltesteSeitTagen: null, aeltesteText: "–" });
    expect(baueWidget(eingabe({ versand: null })).versand).toBeNull();
    expect(widgetAlsText(baueWidget(eingabe({ versand: { offen: 4, aeltestePlacedAt: "2026-12-05T10:00:00Z" } })))).toContain("Zu verschicken: 4 (seit gestern)");
  });
  it("Top-Seller nach Umsatz im Monat (07.12.), Euro auch in stueckText für die App bis 1.2, Links und ASCII", () => {
    const w = baueWidget(eingabe());
    expect(w.topSeller).toEqual([
      { name: "Marshmallon", stueck: 5, umsatz: 86.4, wertText: "86 €", stueckText: "86 €", link: "/sortiment?artikel=art-1" },
      { name: "Ash Blossom", stueck: 3, umsatz: 1234.5, wertText: "1.235 €", stueckText: "1.235 €", link: null },
    ]);
    expect(w.topSellerTitel).toMatch(/^Top-Seller (Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember) · Umsatz$/);
    expect(w.renner?.top[0]).toMatchObject({ name: "B", link: "/sortiment?artikel=art-b", cardmarketUrl: "https://www.cardmarket.com/x" });
    expect(w.renner?.top[1]).toMatchObject({ name: "C", link: null, cardmarketUrl: null });
    expect(w.links).toEqual({ lec: "/", bestellungen: "/bestellungen", einkauf: "/einkauf", forecast: "/forecast" });
    expect(widgetAlsText(w)).toContain("1. Marshmallon 86 €");
    expect(widgetAlsText(w)).toContain("Top-Seller Dezember · Umsatz:");
    const s = JSON.stringify(baueWidget(eingabe({ monat: per(300, -50, -0.2), plan: { revenue: 2000, share: 0.5, day: 15, daysInMonth: 30, source: "budget" } })));
    expect(s).not.toContain("\u2212");
    expect(s).not.toContain("−");
    expect(s).toContain("-70 %");
  });
  it("leer-Fall: alles null, nichts bricht", () => {
    const w = baueWidget({ now, heute: null, woche: null, monat: null, plan: null, renner: null, fehler: ["renner"] });
    expect(w).toMatchObject({ heute: null, woche: null, monat: null, monatGegenPlan: null, renner: null, fehlerTeile: ["renner"] });
    expect(widgetAlsText(w)).toContain("Heute: –");
  });
  it("Textfassung mehrzeilig und ohne Käuferdaten", () => {
    const t = widgetAlsText(baueWidget(eingabe()));
    expect(t.split("\n").length).toBeGreaterThan(6);
    expect(t).toContain("Heute: 58 € · DB II 17 € (29 %)");
    expect(t).toContain("1. B 40 €/Wo");
    expect(t).toContain("Stand 06.12. 08:14");
  });
  it("Antwort enthält keine Steuer-/Käuferfelder", () => {
    const s = JSON.stringify(baueWidget(eingabe())).toLowerCase();
    for (const w of ["steuer", "finanzamt", "ref", "adresse", "kunde"]) expect(s).not.toContain(w);
  });
});

describe("Widget-Schlüssel und Laden", () => {
  let db: TestDb;
  beforeEach(async () => {
    db = await createTestDb();
  });
  afterEach(async () => {
    await db.cleanup();
  });

  it("Schlüssel: nur Hash gespeichert, Prüfung, Ersetzen, Widerruf", async () => {
    expect(await widgetSchluesselStatus(db.prisma)).toEqual({ vorhanden: false, seit: null });
    expect(await pruefeWidgetSchluessel(db.prisma, "irgendwas")).toBe(false);
    const a = await erzeugeWidgetSchluessel(db.prisma, now);
    expect(a.schluessel.length).toBeGreaterThanOrEqual(43);
    const row = await db.prisma.appSetting.findUniqueOrThrow({ where: { key: "widgetKey" } });
    expect(row.value).not.toContain(a.schluessel);
    expect(await pruefeWidgetSchluessel(db.prisma, a.schluessel)).toBe(true);
    expect(await pruefeWidgetSchluessel(db.prisma, a.schluessel + "x")).toBe(false);
    expect(await pruefeWidgetSchluessel(db.prisma, "")).toBe(false);
    const b = await erzeugeWidgetSchluessel(db.prisma, now);
    expect(await pruefeWidgetSchluessel(db.prisma, a.schluessel)).toBe(false);
    expect(await pruefeWidgetSchluessel(db.prisma, b.schluessel)).toBe(true);
    await widerrufeWidgetSchluessel(db.prisma);
    expect(await pruefeWidgetSchluessel(db.prisma, b.schluessel)).toBe(false);
    expect((await widgetSchluesselStatus(db.prisma)).vorhanden).toBe(false);
  });

  it("loadWidget liefert auf leerer Datenbank eine vollständige Antwort", async () => {
    const w = await loadWidget(db.prisma, now);
    expect(w.heute).toMatchObject({ umsatz: 0, quote: null });
    expect(w.renner).toMatchObject({ leer: 0, baldLeer: 0, top: [] });
    expect(w.versand).toEqual({ offen: 0, aeltesteSeitTagen: null, aeltesteText: "–" });
    expect(w.topSeller).toEqual([]);
    expect(w.tage?.werte).toHaveLength(31);
    expect(w.standText).toBe("06.12. 08:14");
  });
});

describe("Versand offen (Datenbank)", () => {
  let db: TestDb;
  beforeEach(async () => {
    db = await createTestDb();
  });
  afterEach(async () => {
    await db.cleanup();
  });
  it("zählt nur Bestellungen ohne Versanddatum und ohne Status versendet/archiviert, im 30-Tage-Fenster", async () => {
    const mk = (ref: string, placedAt: string, extra: { shippedAt?: Date; state?: number; billbeeId?: string } = {}) =>
      db.prisma.shopOrder.create({ data: { ref, placedAt: new Date(placedAt), ...extra, items: { create: [{ title: "Yu-Gi-Oh! AAAA-DE001 Alpha Rare NM", qty: 1, unitPrice: 5 }] } } });
    await mk("A", "2026-12-03T10:00:00Z", { state: 3, billbeeId: "1" });
    await mk("B", "2026-12-05T10:00:00Z", { billbeeId: "2" });
    // Nur von eBay, nie in Billbee (Privatverkauf oder zusammengeführt): kein Versandstatus, zählt nicht als offen.
    await mk("F", "2026-12-03T10:00:00Z");
    await mk("C", "2026-12-02T10:00:00Z", { shippedAt: new Date("2026-12-03T10:00:00Z") });
    await mk("D", "2026-12-01T10:00:00Z", { state: 4 });
    await mk("E", "2026-10-01T10:00:00Z");
    const w = await loadWidget(db.prisma, now);
    expect(w.versand).toEqual({ offen: 2, aeltesteSeitTagen: 3, aeltesteText: "seit 3 Tagen" });
    expect(w.topSeller?.[0]).toMatchObject({ name: "Alpha" });
    expect(w.tage?.werte).toHaveLength(31);
  });
});
