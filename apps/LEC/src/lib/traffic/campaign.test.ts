import { describe, expect, it } from "vitest";
import { campaignDays, campaignImplausible, campaignNumber, isCampaignReport, parseCampaignDate, parseCampaignReport, summarizeCampaign } from "./campaign";

const HEAD = "Startdatum;Enddatum;Name der Kampagne;Kampagnen-ID;Startdatum der Kampagne;Enddatum der Kampagne;Status  ;Artikelnr.;Titel;Angebotsformat;Preis (aktueller oder zuletzt angegebener);Verfügbare Stückzahl;Angebotsstart;Angebotsende;Anzeigen-Impressions (über Platzierungen bei eBay);Anzeigen-Klicks insgesamt;Verkauft mit Anzeigen - Gesamtstückzahl;Organisch verkauft - Stückzahl;Anzeigen-Konversionsrate (Verkauft mit Anzeigen - Stückzahl/Anzeigen-Klicks);Anzeigen-Verteilung (Verkauft mit Anzeigen - Stückzahl/Verkauft - Gesamtstückzahl);Gesamtumsatz mit Anzeigen;Anzeigengebühren (ohne MwSt.);Rentabilität der Anzeigenkosten (Umsatz/Anzeigengebühren (ohne MwSt.));Durchschn. Kosten pro Verkauf;Anzeigen-Klicks (über Platzierungen bei eBay);Anzeigen-Klicks (über externe Platzierungen);Mit Anzeigen verkaufte Stückzahl (über Platzierungen bei eBay);Mit Anzeigen verkaufte Stückzahl (über externe Platzierungen);Anzeigen-Umsatz (über Platzierungen bei eBay);Anzeigen-Umsatz (über externe Platzierungen);Anzeigengebühren ohne MwSt. (über Platzierungen bei eBay);Anzeigengebühren ohne MwSt. (über externe Platzierungen);Anzeigen-Konversionsrate (über Platzierungen bei eBay);Anzeigen-Konversionsrate (über externe Platzierungen);Organische Klicks;Organische Impressions";
const CSV = [
  "Für inaktive Angebote und Kampagnen sind einige Angaben nicht verfügbar.",
  "",
  HEAD,
  "04. Sep 2026;02. Dec 2026;Kampagne für Alle;12711415017;17. Feb 2022;;Aktiv;226616298150;Yu-Gi-Oh!LDS2-EN112 Black Rose Moonlight Dragon Ultra Rare NM 1st;Festpreis;4.99 €;0;24. Feb 2025;24. Dec 2026;898;2;1;0;50.00%;100.00%;4.99 €;0.50 €;9.98;0.50 €;2;0;1;0;4.99 €;0.00 €;0.50 €;;50.00%;0.00%;4;319",
  "04. Sep 2026;02. Dec 2026;Kampagne für Alle;12711415017;17. Feb 2022;;Beendet/Entfernt;227395642310;Yu-Gi-Oh! YF09-EN001 Stardust Chronicle Spark Dragon Ultra Rare NM;Festpreis;16.99 €;0;19. Jun 2026;27. Oct 2026;1184;1;1;0;100.00%;100.00%;23.48 €;2.35 €;9.99;2.35 €;1;0;1;0;23.48 €;0.00 €;2.35 €;;100.00%;0.00%;37;334",
  "04. Sep 2026;02. Dec 2026;Kampagne für Alle;12711415017;17. Feb 2022;;Aktiv;227612377843;Yu-Gi-Oh! YSKR-DE001 Blauäugiger w. Drache Ultimate Rare NM Unlimited;Festpreis;19.99 €;1;13. Nov 2026;13. Dec 2026;11860;11;0;0;0.00%;0.00%;0.00 €;0.00 €;0.00;0.00 €;11;0;0;;0.00 €;;0.00 €;;0.00%;0.00%;8;904",
].join("\n");

describe("Kampagnenbericht", () => {
  it("erkennt das Format an der Kopfzeile", () => {
    expect(isCampaignReport(CSV)).toBe(true);
    expect(isCampaignReport("Angebotstitel;eBay-Artikelnummer;Gesamtanzahl Impressions\nx;1;2")).toBe(false);
  });
  it("liest Zeitraum, Status und Zahlen", () => {
    const r = parseCampaignReport(CSV);
    expect(r.periodEnd?.toISOString().slice(0, 10)).toBe("2026-12-02");
    expect(r.periodStart?.toISOString().slice(0, 10)).toBe("2026-09-04");
    expect(r.rows).toHaveLength(3);
    const a = r.rows[0];
    expect(a).toMatchObject({ itemId: "226616298150", active: true, price: 4.99, stock: 0, adImpressions: 898, adClicks: 2, adSold: 1, organicSold: 0, organicClicks: 4, organicImpressions: 319, adRevenue: 4.99, adFees: 0.5 });
    expect(r.rows[1]).toMatchObject({ itemId: "227395642310", active: false, status: "Beendet/Entfernt", adFees: 2.35 });
    expect(r.rows[2]).toMatchObject({ adImpressions: 11860, adClicks: 11, adSold: 0, organicClicks: 8, organicImpressions: 904 });
  });
  it("Datum und Zahlen einzeln", () => {
    expect(parseCampaignDate("02. Dec 2026")?.toISOString().slice(0, 10)).toBe("2026-12-02");
    expect(parseCampaignDate("29. Okt 2026")?.toISOString().slice(0, 10)).toBe("2026-10-29");
    expect(parseCampaignDate("kaputt")).toBeNull();
    expect(campaignNumber("23.48 €")).toBeCloseTo(23.48);
    expect(campaignNumber("50.00%")).toBe(50);
    expect(campaignNumber("")).toBe(0);
  });
  it("ohne Kopfzeile keine Zeilen", () => {
    expect(parseCampaignReport("irgendwas").rows).toEqual([]);
  });
  it("Dezimalkomma wird erkannt, Tausender bleiben Tausender (T10)", () => {
    expect(campaignNumber("4,99 €")).toBeCloseTo(4.99);
    expect(campaignNumber("1.234,56 €")).toBeCloseTo(1234.56);
    expect(campaignNumber("12,5")).toBeCloseTo(12.5);
    expect(campaignNumber("1,234")).toBe(1234);
    expect(campaignNumber("1,234.56 €")).toBeCloseTo(1234.56);
    expect(campaignNumber("4.99 €")).toBeCloseTo(4.99);
  });
  it("Länge in Tagen: 04. Sep bis 02. Dec sind 90 Tage", () => {
    expect(campaignDays(parseCampaignReport(CSV))).toBe(90);
    expect(campaignDays({ periodStart: null, periodEnd: new Date() })).toBeNull();
  });
  it("Kennzahlen und gemessener Anzeigensatz: Gebühren durch Anzeigenumsatz plus organische Stück mal Preis (T8)", () => {
    const r = parseCampaignReport(CSV);
    const s = summarizeCampaign(r);
    expect(s).toMatchObject({ rows: 3, activeRows: 2, adSold: 2, organicSold: 0, adRevenue: 28.47, adFees: 2.85 });
    expect(s.measuredAdRate).toBeCloseTo(2.85 / 28.47, 3);
    r.rows[0].organicSold = 2; // 2 x 4,99 organisch
    expect(summarizeCampaign(r).measuredAdRate).toBeCloseTo(2.85 / (28.47 + 9.98), 3);
  });
  it("Plausibilität: Gebühren über 50 % des Anzeigenumsatzes brechen ab (T10)", () => {
    expect(campaignImplausible(parseCampaignReport(CSV))).toBeNull();
    const bad = parseCampaignReport(CSV.replace("4.99 €;0.50 €", "4.99 €;499.00 €"));
    expect(campaignImplausible(bad)).toContain("Import abgebrochen");
  });
});
