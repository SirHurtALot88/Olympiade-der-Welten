import { describe, expect, it } from "vitest";
import { applyReportToState, buildMorningReport, catchUpDays, cleanCalendar, cleanDone, cleanSettings, cleanState, DEFAULT_CALENDAR, EMPTY_STATE, isDone, PFLICHT_TERMIN, rennerEntries, rennerFuerSeite, sortCalendar, type MorningInput, type RennerArticle } from "./morning";
import { pickPriceMoves, type PriceMoveRow } from "../market/priceAlert";
import { taxReminders } from "../tax/reminders";

const TODAY = "2026-12-07";
const art = (o: Partial<RennerArticle> = {}): RennerArticle => ({ id: "a1", name: "Blauäugiger weißer Drache", active: true, hidden: false, stock: 0, units365: 6, lastSoldAt: "2026-11-28", snoozeUntil: null, reorderedAt: null, ...o });
const input = (o: Partial<MorningInput> = {}): MorningInput => ({ articles: [], priceMoves: [], tax: [], calendar: [], reportAt: null, state: EMPTY_STATE, ...o });

describe("Renner ausverkauft", () => {
  it("meldet ab 4 Stück in 365 Tagen, nicht bei 3", () => {
    expect(rennerEntries([art({ units365: 4 })], {}, TODAY)).toHaveLength(1);
    expect(rennerEntries([art({ units365: 3 })], {}, TODAY)).toHaveLength(0);
  });
  it("meldet bei Bestand 0 und 1, nicht bei 2", () => {
    expect(rennerEntries([art({ stock: 0 })], {}, TODAY)).toHaveLength(1);
    expect(rennerEntries([art({ stock: 1 })], {}, TODAY)).toHaveLength(1);
    expect(rennerEntries([art({ stock: 2 })], {}, TODAY)).toHaveLength(0);
  });
  it("lässt inaktive, ausgeblendete, zurückgestellte und gerade nachbestellte Artikel weg", () => {
    expect(rennerEntries([art({ active: false })], {}, TODAY)).toHaveLength(0);
    expect(rennerEntries([art({ hidden: true })], {}, TODAY)).toHaveLength(0);
    expect(rennerEntries([art({ snoozeUntil: "2027-01-15T00:00:00.000Z" })], {}, TODAY)).toHaveLength(0);
    expect(rennerEntries([art({ snoozeUntil: "2026-11-01T00:00:00.000Z" })], {}, TODAY)).toHaveLength(1);
    expect(rennerEntries([art({ reorderedAt: "2026-12-01T00:00:00.000Z" })], {}, TODAY)).toHaveLength(0);
  });
  it("Bestand 0 zuerst, dann nach Verkäufen in 365 Tagen (Chris, 09.12.2026)", () => {
    const l = [art({ id: "k1", name: "Knapp viel", stock: 1, units365: 20 }), art({ id: "l1", name: "Leer wenig", stock: 0, units365: 4 }), art({ id: "l2", name: "Leer viel", stock: 0, units365: 9 })];
    expect(rennerEntries(l, {}, TODAY).map((e) => e.key)).toEqual(["renner:l2", "renner:l1", "renner:k1"]);
    expect(rennerFuerSeite(l, Date.parse("2026-12-07T10:00:00Z")).map((a) => a.id)).toEqual(["l2", "l1", "k1"]);
  });
  it("Seite: ohne 7-Tage-Pause, aber nicht zurückgestellt oder nachbestellt", () => {
    const now = Date.parse("2026-12-07T10:00:00Z");
    const l = [art({ id: "a" }), art({ id: "b", snoozeUntil: "2027-01-01T00:00:00.000Z" }), art({ id: "c", reorderedAt: "2026-12-01T00:00:00.000Z" }), art({ id: "d", stock: 2 }), art({ id: "e", units365: 3 })];
    expect(rennerFuerSeite(l, now).map((a) => a.id)).toEqual(["a"]);
  });
  it("derselbe Artikel höchstens alle 7 Tage", () => {
    expect(rennerEntries([art()], { a1: "2026-12-01" }, TODAY)).toHaveLength(0); // 6 Tage
    expect(rennerEntries([art()], { a1: "2026-11-30" }, TODAY)).toHaveLength(1); // 7 Tage
  });
  it("nennt Bestand, Stückzahl und letzten Verkauf", () => {
    const [e] = rennerEntries([art({ stock: 1, units365: 6 })], {}, TODAY);
    expect(e.detail).toBe("Bestand 1, 6 Stück in 365 Tagen, letzter Verkauf 28.11.2026");
    expect(e.href).toBe("/sortiment?artikel=a1");
  });
});

describe("Marktwert bewegt (gleiche Erkennung wie die Handy-Meldung)", () => {
  const NOW = new Date("2026-12-07T07:00:00Z");
  const row = (id: string, trend: number, avg30: number, priceAlertAt: Date | null = null): PriceMoveRow => ({ articleId: id, priceFrom: 1, priceTrend: trend, priceAvg30: avg30, priceAvg7: avg30, priceAvg1: avg30, available: 5, fetchedAt: NOW, matchQuality: "eindeutig", article: { id, nameRaw: `Yu-Gi-Oh! Karte ${id}`, packQty: 1, priceAlertAt } });
  it("Schwelle 25 %", () => {
    const hits = pickPriceMoves([row("a", 6.5, 5), row("b", 6.2, 5)], NOW);
    expect(hits.map((h) => h.id)).toEqual(["a"]);
    expect(hits[0].name).toBe("Karte a");
  });
  it("7 Tage Sperre je Artikel", () => {
    const day = 86_400_000;
    expect(pickPriceMoves([row("a", 6.5, 5, new Date(NOW.getTime() - 6 * day))], NOW)).toHaveLength(0);
    expect(pickPriceMoves([row("a", 6.5, 5, new Date(NOW.getTime() - 8 * day))], NOW)).toHaveLength(1);
  });
  it("landet als Eintrag im Bericht", () => {
    const hits = pickPriceMoves([row("a", 6.5, 5)], NOW);
    const r = buildMorningReport(input({ priceMoves: hits }), TODAY);
    expect(r.entries).toHaveLength(1);
    expect(r.entries[0]).toMatchObject({ kind: "markt", detail: "Trend +30 % gegen Ø 30 Tage" });
    expect(r.summary).toBe("1 Marktwert mit auffälligem Trend");
  });
});

describe("Kalender, Kampagnenbericht, Steuer", () => {
  it("Termin erscheint nur an seinem Tag; Voreinstellung 17.03.2027", () => {
    expect(cleanCalendar(undefined)).toEqual(DEFAULT_CALENDAR);
    const cal = [{ day: "2027-03-17", text: "Gebührenaktion endet am 31.03. – Preise für April prüfen" }];
    expect(buildMorningReport(input({ calendar: cal }), "2027-03-17").entries.map((e) => e.kind)).toEqual(["kalender"]);
    expect(buildMorningReport(input({ calendar: cal }), "2027-03-18").entries).toHaveLength(0);
  });
  it("ungültige Termine werden verworfen", () => {
    expect(cleanCalendar([{ day: "morgen", text: "x" }, { day: "2027-01-01", text: " " }, { day: "2027-01-02", text: "ok" }])).toEqual([{ day: "2027-01-02", text: "ok" }]);
  });
  it("Kampagnenbericht: ab 35 Tage, höchstens einmal je Woche", () => {
    expect(buildMorningReport(input({ reportAt: "2026-11-03" }), TODAY).entries).toHaveLength(0); // 34 Tage
    const r = buildMorningReport(input({ reportAt: "2026-11-02" }), TODAY); // 35 Tage
    expect(r.entries[0]).toMatchObject({ kind: "kampagne", title: "Kampagnenbericht neu hochladen", href: "/anzeigen#traffic-bericht" });
    expect(buildMorningReport(input({ reportAt: "2026-11-02", state: { ...EMPTY_STATE, kampagneShown: "2026-12-02" } }), TODAY).entries).toHaveLength(0);
    expect(buildMorningReport(input({ reportAt: "2026-11-02", state: { ...EMPTY_STATE, kampagneShown: "2026-11-30" } }), TODAY).entries).toHaveLength(1);
  });
  it("Steuer-Erinnerungen und Zusammenfassung mit Rücklage", () => {
    const tax = taxReminders("2027-02-01", { monthZahllast: { "2027-01": { zahllast: 140, gross: 1750 } } });
    const r = buildMorningReport(input({ tax, articles: [art(), art({ id: "a2", units365: 5 })] }), "2027-02-01");
    expect(r.summary).toBe("2 Renner ausverkauft · Rücklage 140 €");
    expect(r.entries.find((e) => e.kind === "steuer")?.href).toBe("/steuer");
  });
  it("Frist in der Zusammenfassung", () => {
    const tax = taxReminders("2027-03-27", { plan: [{ key: "2027-Q1", label: "Voranmeldung 1. Quartal 2027", due: "2027-04-12", betrag: 900 }] });
    expect(tax).toHaveLength(0); // 16 Tage
    const t2 = taxReminders("2027-03-29", { plan: [{ key: "2027-Q1", label: "Voranmeldung 1. Quartal 2027", due: "2027-04-12", betrag: 900 }] });
    expect(buildMorningReport(input({ tax: t2 }), "2027-03-29").summary).toBe("Voranmeldung in 14 Tagen (etwa 900 €)");
  });
});

describe("Einkauf (Renner leer) im Bericht", () => {
  it("Eintrag mit Anzahl und Wochengewinn; ohne leere Renner kein Eintrag", () => {
    expect(buildMorningReport(input(), TODAY).entries).toHaveLength(0);
    expect(buildMorningReport(input({ einkauf: { rennerLeer: 0, entgehtWoche: 0 } }), TODAY).entries).toHaveLength(0);
    const r = buildMorningReport(input({ einkauf: { rennerLeer: 3, entgehtWoche: 8.6 } }), TODAY);
    expect(r.entries[0]).toMatchObject({ kind: "einkauf", title: "Renner leer: 3", detail: "entgeht ca. 9 € je Woche", href: "/einkauf" });
    expect(r.summary).toBe("Renner leer: 3");
  });
  it("Renner im Einkauf-Eintrag wird nicht noch einmal gemeldet, solange der Eintrag im Bericht steht", () => {
    const einkauf = { rennerLeer: 1, entgehtWoche: 5 };
    const mit = buildMorningReport(input({ articles: [art()], einkauf, einkaufArtikelIds: ["a1"] }), TODAY);
    expect(mit.entries.map((e) => e.kind)).toEqual(["einkauf"]);
    const ohne = buildMorningReport(input({ articles: [art()], einkauf: null, einkaufArtikelIds: ["a1"] }), TODAY);
    expect(ohne.entries.map((e) => e.kind)).toEqual(["renner"]);
  });
  it("abgehakt: 3 Tage Ruhe, dann wieder", () => {
    const e = { key: "einkauf:renner-leer", kind: "einkauf" as const };
    expect(isDone(e, { "einkauf:renner-leer": { day: "2026-12-05", title: "x", kind: "einkauf" } }, "2026-12-07")).toBe(true);
    expect(isDone(e, { "einkauf:renner-leer": { day: "2026-12-04", title: "x", kind: "einkauf" } }, "2026-12-07")).toBe(false);
  });
});

describe("leerer Bericht, Merker, Einstellungen", () => {
  it("ohne Einträge: leere Liste", () => {
    const r = buildMorningReport(input(), TODAY);
    expect(r.entries).toEqual([]);
    expect(r.summary).toBe("Heute nichts Neues");
  });
  it("Merker nach dem Versand: Renner und Hinweis, Tag des Laufs", () => {
    const rep = buildMorningReport(input({ articles: [art()], reportAt: "2026-10-01" }), TODAY);
    const s = applyReportToState(EMPTY_STATE, rep, TODAY);
    expect(s).toEqual({ hinweisShown: {}, lastRunDay: TODAY, rennerShown: { a1: TODAY }, kampagneShown: TODAY, offen: {} });
    expect(buildMorningReport(input({ articles: [art()], reportAt: "2026-10-01", state: s }), "2026-12-08").entries).toHaveLength(0);
    expect(buildMorningReport(input({ articles: [art()], reportAt: "2026-10-01", state: s }), "2026-12-14").entries.map((e) => e.kind).sort()).toEqual(["kampagne", "renner"]);
  });
  it("Einstellungen: Voreinstellung 8 Uhr und Marktwert im Bericht", () => {
    expect(cleanSettings(undefined)).toMatchObject({ hour: 8, marketAlertsInReport: true });
    expect(cleanSettings({ hour: 6, marketAlertsInReport: false })).toMatchObject({ hour: 6, marketAlertsInReport: false });
    expect(cleanSettings({ hour: 25 })).toMatchObject({ hour: 8 });
    expect(cleanSettings({ hour: 0 })).toMatchObject({ hour: 0 });
  });
});

describe("Häkchen, Nachholen, offen bis abgehakt", () => {
  const plan = [{ key: "2027-Q1", label: "Voranmeldung 1. Quartal 2027", due: "2027-04-12", betrag: 900 }];
  const testEnde = { id: "t1", name: "Kleinpreis", kind: "kleinpreis", status: "laufend", endDay: "2027-02-01" };

  it("Nachholtage: seit dem letzten Lauf, höchstens 7", () => {
    expect(catchUpDays(null, "2027-02-03")).toEqual(["2027-02-03"]);
    expect(catchUpDays("2027-02-03", "2027-02-03")).toEqual(["2027-02-03"]);
    expect(catchUpDays("2027-02-01", "2027-02-03")).toEqual(["2027-02-02", "2027-02-03"]);
    expect(catchUpDays("2027-01-01", "2027-02-03")).toHaveLength(7);
  });
  it("fiel der Bericht am Tag nach dem Testende aus, kommt der Test am Tag darauf", () => {
    expect(buildMorningReport(input({ tests: [testEnde] }), "2027-02-03").entries).toHaveLength(0);
    const r = buildMorningReport(input({ tests: [testEnde], days: catchUpDays("2027-02-01", "2027-02-03") }), "2027-02-03");
    expect(r.entries.map((e) => e.key)).toEqual(["test:t1"]);
  });
  it("Termin und Frist an einem ausgefallenen Tag werden nachgeholt", () => {
    const days = catchUpDays("2027-03-28", "2027-03-30");
    const tax = days.flatMap((d) => taxReminders(d, { plan }));
    const r = buildMorningReport(input({ tax, days, calendar: [{ day: "2027-03-29", text: "Messe" }] }), "2027-03-30");
    expect(r.entries.map((e) => e.title)).toEqual(["Voranmeldung fällig", "Termin am 29.03.2027"]);
    expect(r.summary).toBe("Voranmeldung in 13 Tagen (etwa 900 €) · 1 Termin");
  });
  it("einmalige Einträge bleiben offen, bis sie abgehakt sind", () => {
    const r1 = buildMorningReport(input({ tests: [testEnde] }), "2027-02-02");
    const s1 = applyReportToState(EMPTY_STATE, r1, "2027-02-02");
    expect(Object.keys(s1.offen)).toEqual(["test:t1"]);
    const r2 = buildMorningReport(input({ tests: [testEnde], state: s1 }), "2027-02-05");
    expect(r2.entries[0]).toMatchObject({ key: "test:t1", since: "2027-02-02" });
    const r3 = buildMorningReport(input({ tests: [testEnde], state: s1, done: { "test:t1": { day: "2027-02-05", title: "Kleinpreis", kind: "test" } } }), "2027-02-05");
    expect(r3.entries).toHaveLength(0);
    expect(applyReportToState(s1, r3, "2027-02-05").offen).toEqual({});
    // nach Ablauf (14 Tage nach Ende) fällt er auch ungehakt weg
    expect(buildMorningReport(input({ state: s1 }), "2027-02-17").entries).toHaveLength(0);
  });
  it("Frist: 14 und 3 Tage vorher derselbe Eintrag; abgehakt = beide weg", () => {
    const t14 = buildMorningReport(input({ tax: taxReminders("2027-03-29", { plan }) }), "2027-03-29");
    const s = applyReportToState(EMPTY_STATE, t14, "2027-03-29");
    const t3 = buildMorningReport(input({ tax: taxReminders("2027-04-09", { plan }), state: s }), "2027-04-09");
    expect(t3.entries).toHaveLength(1);
    expect(t3.entries[0]).toMatchObject({ key: "steuer:frist:2027-Q1", since: "2027-03-29" });
    expect(t3.summary).toBe("Voranmeldung in 3 Tagen (etwa 900 €)");
    const done = { "steuer:frist:2027-Q1": { day: "2027-04-01", title: "x", kind: "steuer" as const } };
    expect(buildMorningReport(input({ tax: taxReminders("2027-04-09", { plan }), state: s, done }), "2027-04-09").entries).toHaveLength(0);
  });
  it("wiederkehrende Einträge: Renner 30 Tage Ruhe nach dem Abhaken", () => {
    const done = { "renner:a1": { day: TODAY, title: "x", kind: "renner" as const } };
    expect(buildMorningReport(input({ articles: [art()], done }), "2027-01-05").entries).toHaveLength(0); // 29 Tage
    expect(buildMorningReport(input({ articles: [art()], done }), "2027-01-06").entries).toHaveLength(1); // 30 Tage
    expect(isDone({ key: "kampagne-abruf", kind: "kampagne" }, { "kampagne-abruf": { day: TODAY, title: "", kind: "kampagne" } }, "2026-12-10")).toBe(false);
  });
  it("Zurückstellen gilt bis zur Uhrzeit, nicht bis zum UTC-Tag", () => {
    const a = art({ snoozeUntil: "2026-12-07T20:00:00.000Z" });
    expect(rennerEntries([a], {}, TODAY, "2026-12-07T07:00:00.000Z")).toHaveLength(0);
    expect(rennerEntries([a], {}, "2026-12-08", "2026-12-08T07:00:00.000Z")).toHaveLength(1);
  });
  it("eine Quelle fällt aus: Hinweis statt leerem Bericht", () => {
    const r = buildMorningReport(input({ articles: [art()], fehler: ["Marktwerte"] }), TODAY);
    expect(r.entries.map((e) => e.kind)).toEqual(["renner", "fehler"]);
    expect(r.summary).toBe("1 Renner ausverkauft · Daten teils nicht geladen");
  });
  it("gespeicherte Merker und Häkchen werden sauber gelesen", () => {
    expect(cleanState({ offen: { "test:t1": { kind: "test", title: "T", detail: "d", href: "/tests", until: "2027-02-15", since: "2027-02-02" }, kaputt: { kind: "renner" } } }).offen).toEqual({
      "test:t1": { kind: "test", key: "test:t1", title: "T", detail: "d", href: "/tests", until: "2027-02-15", since: "2027-02-02", due: undefined, amount: undefined },
    });
    expect(cleanDone({ a: { day: "2026-08-01", title: "alt", kind: "test" }, b: { day: "2026-12-01", title: "neu", kind: "test" } }, TODAY)).toEqual({ b: { day: "2026-12-01", title: "neu", kind: "test" } });
  });
});

describe("Termine", () => {
  it("Vorgabe enthält den Halbjahres-Check § 25a am 14.06.2027", () => {
    expect(DEFAULT_CALENDAR).toContainEqual(expect.objectContaining({ day: "2027-06-14", text: expect.stringContaining("Halbjahres-Check § 25a") }));
    expect(PFLICHT_TERMIN.day).toBe("2027-06-14");
    expect(DEFAULT_CALENDAR.some((t) => t.text.includes("Steuerberater"))).toBe(false);
  });
  it("ersetzt den überholten gespeicherten Juni-Termin, lässt eigene Termine stehen", () => {
    const alt = [
      { day: "2027-06-14", text: "Wiedervorlage Differenzbesteuerung (§ 25a) – Entscheidung mit Steuerberater" },
      { day: "2027-06-14", text: "Eigener Termin" },
    ];
    expect(cleanCalendar(alt)).toEqual([PFLICHT_TERMIN, { day: "2027-06-14", text: "Eigener Termin" }]);
  });
  it("sortiert nach Datum", () => {
    expect(sortCalendar([{ day: "2027-02-01", text: "b" }, { day: "2026-12-01", text: "a" }]).map((t) => t.text)).toEqual(["a", "b"]);
  });
});

describe("Pflicht: Topf beim Wareneingang und Monatsabschluss (13.12.2026)", () => {
  it("offene Zugänge und offener Monatsabschluss stehen als Steuer-Einträge da, ohne Nachhalten im Merker", () => {
    const r = buildMorningReport(input({ zugaenge: { anzahl: 2, neuestesId: "lot9" }, abschluss: [{ month: "2027-01", label: "Januar 2027", offen: 3, gesamt: 7, bis: "2027-02-05" }] }), "2027-02-06");
    const zg = r.entries.find((e) => e.key === "steuer:zugaenge:lot9");
    const ab = r.entries.find((e) => e.key === "steuer:abschluss:2027-01");
    expect(zg).toMatchObject({ kind: "steuer", title: "Wareneingang ohne Einkaufspreis: 2 Eingänge", href: "/steuer#zugaenge" });
    expect(ab).toMatchObject({ title: "Monatsabschluss Januar 2027: 3 von 7 offen", detail: "vorgesehen bis 05.02.2027, überfällig" });
    expect(zg?.until).toBeUndefined();
    expect(r.summary).toMatch(/Wareneingang ohne EK · Monatsabschluss offen/);
    expect(buildMorningReport(input({ zugaenge: { anzahl: 0, neuestesId: null }, abschluss: [] }), "2027-02-06").entries).toEqual([]);
  });
});
