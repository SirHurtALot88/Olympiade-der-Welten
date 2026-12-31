import { describe, expect, it } from "vitest";
import { pruefeRechnungen, rechnungOffen, type RechnungsBestellung } from "./pruefung";
import { lexwareStand, rechnungsNummer } from "../billbee/map";

const karte = [{ title: "Yu-Gi-Oh! Dunkler Magier RA03-DE001 1. Auflage", articleIsCard: true }];
const bestellung = (p: Partial<RechnungsBestellung>): RechnungsBestellung => ({
  ref: "A1", shippedAt: new Date("2026-12-20T10:00:00Z"), excluded: false, invoiceNo: "2026-100", invoiceDate: new Date("2026-12-20T10:00:00Z"),
  lexware: "ja", invoiceChecked: new Date("2026-12-31T08:00:00Z"), items: karte, ...p,
});

describe("Rechnungs-Abgleich", () => {
  it("meldet nichts, wenn alles stimmt", () => {
    expect(rechnungOffen(pruefeRechnungen([bestellung({})]))).toBe(0);
  });
  it("meldet verschickt ohne Rechnung, aber nicht Stornos, nicht Unversandte, nicht nie Geprüfte", () => {
    const s = pruefeRechnungen([
      bestellung({ ref: "X1", invoiceNo: null, lexware: "nein" }),
      bestellung({ ref: "X2-GS", invoiceNo: null }),
      bestellung({ ref: "X3", invoiceNo: null, shippedAt: null }),
      bestellung({ ref: "X4", invoiceNo: null, invoiceChecked: null }),
      bestellung({ ref: "X5", invoiceNo: null, excluded: true }),
    ]);
    expect(s.ohneRechnung).toEqual(["X1"]);
  });
  it("Lexoffice: nur bis Ende 2026, Tag „beides“ gilt als übertragen, nur Fehler nicht", () => {
    const s = pruefeRechnungen([
      bestellung({ ref: "L1", lexware: "nein" }),
      bestellung({ ref: "L2", lexware: "fehler" }),
      bestellung({ ref: "L3", lexware: "beides" }),
      bestellung({ ref: "L4", lexware: "nein", shippedAt: new Date("2027-01-02T10:00:00Z") }),
    ]);
    expect(s.nichtInLexoffice).toEqual(["L1", "L2"]);
    expect(pruefeRechnungen([bestellung({ ref: "L5", lexware: "nein", shippedAt: new Date("2027-01-02T10:00:00Z") })], { lexofficeBis: "2027-12-31" }).nichtInLexoffice).toEqual(["L5"]);
    expect(pruefeRechnungen([bestellung({ ref: "L6", lexware: "nein" })], { lexofficeBis: null }).nichtInLexoffice).toEqual([]);
  });
  it("Privatverkauf braucht keine Rechnung; mit Rechnung erst ab 2027 gemeldet", () => {
    const privat = [{ title: "Thomas Sabo Armband Silber", articleIsCard: false }];
    const s = pruefeRechnungen([
      bestellung({ ref: "P1", items: privat, invoiceNo: null }),
      bestellung({ ref: "P2", items: privat }),
      bestellung({ ref: "P3", items: privat, shippedAt: new Date("2027-01-05T10:00:00Z"), invoiceDate: new Date("2027-01-05T10:00:00Z") }),
    ]);
    expect(s.ohneRechnung).toEqual([]);
    expect(s.privatMitRechnung).toEqual(["P3"]);
  });
});

describe("Billbee-Felder", () => {
  it("liest Lexoffice-Tags", () => {
    expect(lexwareStand(["Lexware Office"])).toBe("ja");
    expect(lexwareStand(["Lexware Office", "Lexware Office_ERROR"])).toBe("beides");
    expect(lexwareStand(["Lexware Office_ERROR"])).toBe("fehler");
    expect(lexwareStand([])).toBe("nein");
  });
  it("liest die Rechnungsnummer", () => {
    expect(rechnungsNummer({ InvoiceNumber: 3574, InvoiceNumberPrefix: "2026-" })).toBe("2026-3574");
    expect(rechnungsNummer({ InvoiceNumber: null })).toBeNull();
    expect(rechnungsNummer({})).toBeNull();
  });
});

import { buildMorningReport } from "../report/morning";
describe("Hinweis auf Heute", () => {
  it("erscheint bei offenen Rechnungen und fehlt sonst", () => {
    const base = { articles: [], priceMoves: [], tax: [], calendar: [], reportAt: null, autoAds: null, adsWoche: null, state: { lastRunDay: null, rennerShown: {}, offen: {} }, tests: [], days: ["2026-12-31"], now: "2026-12-31T12:00:00Z" } as never;
    const mit = buildMorningReport({ ...(base as object), rechnungen: { ohneRechnung: ["A1"], nichtInLexoffice: [], privatMitRechnung: [] } } as never, "2026-12-31");
    expect(mit.entries.some((e) => e.key.startsWith("steuer:rechnung:fehlt:"))).toBe(true);
    expect(mit.summary).toContain("Rechnungen prüfen");
    expect(buildMorningReport({ ...(base as object), rechnungen: null } as never, "2026-12-31").entries.some((e) => e.key.startsWith("steuer:rechnung:"))).toBe(false);
  });
});
