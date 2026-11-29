import { describe, expect, it } from "vitest";
import { parsePeriodEnd, parseTrafficReport, trafficNumber } from "./parse";

const CSV = [
  "﻿-",
  "Bericht vom 31. Aug 2026 bis 29. Nov 2026 im Vergleich zu 1. Jun 2026 - 30. Aug 2026",
  "Angebotstitel;eBay-Artikelnummer;Startdatum des Angebots;Kategorie;Aktueller Anzeigenstatus;Verfügbare Stückzahl;Gesamtanzahl Impressions;Klickrate;Verkaufte Stückzahl;x;Konversionsrate;y;z;a;b;c;d;e;f;g;h;i;j;k;Gesamtzahl Seitenaufrufe;l",
  '3x Yu-Gi-Oh! Robe;="226616295771";2025-02-24;TCG;Beworben;16;"2,560";0.3%;2;27.2%;18.2%;1;1;1;1;1;1;1;1;1;1;1;1;1;11;6',
  "Anderes;=\"226616295772\";2025-02-24;TCG;Beworben;1;100;0.3%;0;0%;0%;1;1;1;1;1;1;1;1;1;1;1;1;1;0;0",
].join("\n");

describe("parseTrafficReport", () => {
  it("liest Artikelnummer, Impressions, Aufrufe und Verkäufe", () => {
    const r = parseTrafficReport(CSV);
    expect(r.rows).toHaveLength(2);
    expect(r.rows[0]).toEqual({ itemId: "226616295771", title: "3x Yu-Gi-Oh! Robe", impressions: 2560, views: 11, sold: 2 });
    expect(r.rows[1].views).toBe(0);
    expect(r.periodEnd?.toISOString().slice(0, 10)).toBe("2026-11-29");
  });
  it("gibt bei fremden Dateien nichts zurück", () => {
    expect(parseTrafficReport("a;b\n1;2").rows).toEqual([]);
  });
  it("Zahlen und Zeitraum", () => {
    expect(trafficNumber('"1,234"')).toBe(1234);
    expect(trafficNumber("")).toBe(0);
    expect(parsePeriodEnd("bis 5. Mär 2026")?.getUTCMonth()).toBe(2);
  });
});
