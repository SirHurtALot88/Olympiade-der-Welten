import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "../pipeline/testDb";
import { baueWidget, euroText, prozentMitVorzeichen, prozentText, standText, widgetAlsText, type WidgetInput } from "./widget";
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
    renner: { leer: 5, entgehtWoche: 80, baldLeer: 7, top: [{ name: "A", entgehtWoche: 10 }, { name: "B", entgehtWoche: 40 }, { name: "C", entgehtWoche: 25 }, { name: "D", entgehtWoche: 5 }] },
    ...over,
  };
}

describe("Formatierung", () => {
  it("Euro ganz, Tausenderpunkt, echtes Minus", () => {
    expect(euroText(58.4)).toBe("58 €");
    expect(euroText(1234.5)).toBe("1.235 €");
    expect(euroText(-12)).toBe("−12 €");
    expect(prozentText(28.6)).toBe("29 %");
    expect(prozentMitVorzeichen(16.2)).toBe("+16 %");
    expect(prozentMitVorzeichen(-4.4)).toBe("−4 %");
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
    expect(w.zeitraum.woche).toContain("Mo 30.11. bis 06.12.");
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
    expect(unter.abweichungText).toBe("−70 %");
    expect(unter.quelle).toBe("budget");
  });
  it("kein Plan: Teil ist null", () => {
    expect(baueWidget(eingabe({ plan: null })).monatGegenPlan).toBeNull();
    expect(baueWidget(eingabe({ plan: { revenue: 0, share: 0.2, day: 1, daysInMonth: 31, source: "forecast" } })).monatGegenPlan).toBeNull();
  });
  it("Renner: Top 3 nach Entgang sortiert", () => {
    const r = baueWidget(eingabe()).renner!;
    expect(r.leer).toBe(5);
    expect(r.baldLeer).toBe(7);
    expect(r.entgehtWocheText).toBe("80 €");
    expect(r.top.map((z) => z.name)).toEqual(["B", "C", "A"]);
    expect(r.top[0].entgehtWocheText).toBe("40 €");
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
    expect(w.standText).toBe("06.12. 08:14");
  });
});
