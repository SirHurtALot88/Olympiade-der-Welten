import { describe, expect, it } from "vitest";
import { isTaskKey, matchesTask, reportAgeHint, taskCounts } from "./tasks";

const base = { articleId: "a", active: true, hidden: false, stock: 2, reorderDue: false, market: null, lifecycle: null, delistMarkedAt: null, ebayEndedAt: null, codeName: null } as const;
const none = new Set<string>();

describe("matchesTask", () => {
  it("Nachbestellen: nur faellige", () => {
    expect(matchesTask("nachbestellen", { ...base, reorderDue: true, stock: 0 }, none)).toBe(true);
    expect(matchesTask("nachbestellen", base, none)).toBe(false);
  });
  it("Preis aendern: zu guenstig oder zu teuer mit Urteil und Bestand, nicht im Korridor", () => {
    const m = (status: string, rated = true) => ({ rated, status }) as never;
    expect(matchesTask("preis", { ...base, market: m("zu_guenstig") }, none)).toBe(true);
    expect(matchesTask("preis", { ...base, market: m("zu_teuer") }, none)).toBe(true);
    expect(matchesTask("preis", { ...base, market: m("im_korridor") }, none)).toBe(false);
    expect(matchesTask("preis", { ...base, market: m("zu_teuer", false) }, none)).toBe(false);
    expect(matchesTask("preis", { ...base, stock: 0, market: m("zu_teuer") }, none)).toBe(false);
  });
  it("Auslisten: Massnahme mit Bestand; Markiert; Aufraeumen aus drei Gruenden", () => {
    expect(matchesTask("auslisten", { ...base, lifecycle: "auslisten" as never }, none)).toBe(true);
    expect(matchesTask("auslisten", { ...base, stock: 0, lifecycle: "auslisten" as never }, none)).toBe(false);
    expect(matchesTask("markiert", { ...base, delistMarkedAt: "2026-11-01" }, none)).toBe(true);
    expect(matchesTask("aufraeumen", { ...base, ebayEndedAt: "2026-11-01" }, none)).toBe(true);
    expect(matchesTask("aufraeumen", base, new Set(["a"]))).toBe(true);
    expect(matchesTask("aufraeumen", { ...base, codeName: { mismatch: true } as never }, none)).toBe(true);
    expect(matchesTask("aufraeumen", base, none)).toBe(false);
  });
  it("Ausgeblendete zaehlen nie", () => {
    expect(matchesTask("nachbestellen", { ...base, hidden: true, reorderDue: true }, none)).toBe(false);
  });
});

describe("Daten pruefen", () => {
  const w = (qty: number) => ({ "365": { qty } }) as never;
  it("EK fehlt bei Bestand oder Verkauf; Verlust trotz 3 Verkaeufen; EK ueber 150 % vom Marktwert", () => {
    expect(matchesTask("daten", { ...base, ekMissing: true }, none)).toBe(true);
    expect(matchesTask("daten", { ...base, ekMissing: true, stock: 0 }, none)).toBe(false);
    expect(matchesTask("daten", { ...base, ekMissing: true, stock: 0, windows: w(2) }, none)).toBe(true);
    expect(matchesTask("daten", { ...base, ekMissing: false, windows: w(3), dbIIPercent: -0.1 }, none)).toBe(true);
    expect(matchesTask("daten", { ...base, ekMissing: false, windows: w(2), dbIIPercent: -0.1 }, none)).toBe(false);
    // Kein zirkulaerer EK-ueber-Markt-Vergleich mehr in der Aufgabe: das macht der Filter "VK vs. Markt".
    expect(matchesTask("daten", { ...base, ekMissing: false, ek: 16, market: { value: 10 } as never } as never, none)).toBe(false);
    // neverBought-Regel (01.12.): noch nie eingekauft ist nicht "EK fehlt"; bei einem frueheren Verkauf (nicht in 365 Tagen) schon.
    expect(matchesTask("daten", { ...base, ekMissing: true, neverBought: true, stock: 0 }, none)).toBe(false);
    expect(matchesTask("daten", { ...base, ekMissing: true, neverBought: false, stock: 0 }, none)).toBe(true);
  });
  it("Aufraeumen hat Vorrang vor Daten pruefen", () => {
    expect(matchesTask("daten", { ...base, ekMissing: true, ebayEndedAt: "2026-11-01" }, none)).toBe(false);
    expect(matchesTask("aufraeumen", { ...base, ekMissing: true, ebayEndedAt: "2026-11-01" }, none)).toBe(true);
  });
});

describe("Angebot prüfen", () => {
  const a = (locked: boolean, kinds = 1) => ({ reasons: Array.from({ length: kinds }, () => ({ kind: "nie_geklickt", label: "x", text: "y" })), title: null, erledigt: locked ? { locked: true } : null }) as never;
  it("nur mit Grund, Bestand, aktiv und ohne Sperre", () => {
    expect(matchesTask("angebot", { ...base, angebot: a(false) }, none)).toBe(true);
    expect(matchesTask("angebot", { ...base, angebot: a(true) }, none)).toBe(false);
    expect(matchesTask("angebot", { ...base, angebot: a(false, 0) }, none)).toBe(false);
    expect(matchesTask("angebot", { ...base, stock: 0, angebot: a(false) }, none)).toBe(false);
    expect(matchesTask("angebot", { ...base, hidden: true, angebot: a(false) }, none)).toBe(false);
    expect(matchesTask("angebot", base, none)).toBe(false);
  });
  it("wird gezählt", () => {
    expect(taskCounts([{ ...base, angebot: a(false) }], none).angebot).toBe(1);
  });
});

describe("taskCounts und isTaskKey", () => {
  it("zaehlt je Aufgabe", () => {
    const c = taskCounts([base, { ...base, articleId: "b", reorderDue: true }, { ...base, articleId: "c", hidden: true, reorderDue: true }], none);
    expect(c.alle).toBe(2);
    expect(c.nachbestellen).toBe(1);
  });
  it("kennt die Schluessel", () => {
    expect(isTaskKey("preis")).toBe(true);
    expect(isTaskKey("x")).toBe(false);
    expect(isTaskKey(null)).toBe(false);
  });
  it("eBay-Traffic: angesehen ohne Verkauf kommt in Preis ändern, unsichtbar in Auslisten", () => {
    const t = (kind: string, action = true) => ({ views: 1, impressions: 1, sold: 0, at: "2026-11-29", kind, action, text: "" }) as never;
    expect(matchesTask("preis", { ...base, traffic: t("angesehen") }, none)).toBe(true);
    expect(matchesTask("preis", { ...base, traffic: t("angesehen", false) }, none)).toBe(false);
    expect(matchesTask("auslisten", { ...base, traffic: t("unsichtbar") }, none)).toBe(true);
    expect(matchesTask("auslisten", { ...base, traffic: t("laeuft") }, none)).toBe(false);
  });
});

describe("reportAgeHint (U3)", () => {
  const now = new Date("2026-12-02T10:00:00Z");
  it("kein Hinweis ohne Bericht oder unter 35 Tagen", () => {
    expect(reportAgeHint(null, now)).toBeNull();
    expect(reportAgeHint("2026-11-02", now)).toBeNull(); // 30 Tage
    expect(reportAgeHint("2026-10-29", now)).toBeNull(); // 34 Tage
  });
  it("ab 35 Tagen ein Hinweis mit Datum, Alter und Link zur Karte", () => {
    const h = reportAgeHint("2026-10-28", now)!;
    expect(h.days).toBe(35);
    expect(h.text).toBe("Kampagnenbericht vom 28.10., bitte neu hochladen (35 Tage alt)");
    expect(h.href).toBe("/anzeigen#traffic-bericht");
    expect(reportAgeHint("2026-08-01", now)!.days).toBeGreaterThan(100);
  });
});
