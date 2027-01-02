import { describe, expect, it } from "vitest";
import { BELEG_DATEI_MAX, pruefeBelegDatei, steuerAusBrutto } from "./belegDatei";

const pdf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]);

describe("Rechnungsdatei am Beleg", () => {
  it("nimmt PDF und Bilder, prüft den Dateianfang, lehnt anderes ab", () => {
    expect(pruefeBelegDatei("application/pdf", pdf)).toBeNull();
    expect(pruefeBelegDatei("image/png", pdf)).toMatch(/passt nicht/);
    expect(pruefeBelegDatei("text/html", pdf)).toMatch(/Nur PDF/);
    expect(pruefeBelegDatei("application/pdf", new Uint8Array(0))).toMatch(/leer/);
    expect(pruefeBelegDatei("application/pdf", new Uint8Array(BELEG_DATEI_MAX + 1))).toMatch(/10 MB/);
  });
  it("Steuer aus Brutto", () => {
    expect(steuerAusBrutto(119, 19)).toEqual({ steuer: 19, netto: 100 });
    expect(steuerAusBrutto(50, 0)).toEqual({ steuer: 0, netto: 50 });
  });
});
