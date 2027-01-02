/** Rechnungsdateien zu Belegen: erlaubte Arten und Größe (Chris 02.01.2027). */
export const BELEG_DATEI_MAX = 10 * 1024 * 1024;
export const BELEG_DATEI_ARTEN: Record<string, string> = { "application/pdf": "pdf", "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };

/** Prüft Art und Größe; liefert den Fehlertext oder null. Die Art wird zusätzlich am Dateianfang geprüft (nicht nur am Namen). */
export function pruefeBelegDatei(mime: string, bytes: Uint8Array): string | null {
  if (!BELEG_DATEI_ARTEN[mime]) return "Nur PDF, PNG, JPEG oder WebP.";
  if (bytes.length === 0) return "Die Datei ist leer.";
  if (bytes.length > BELEG_DATEI_MAX) return "Die Datei ist größer als 10 MB.";
  const h = (i: number) => bytes[i];
  const ok =
    (mime === "application/pdf" && h(0) === 0x25 && h(1) === 0x50 && h(2) === 0x44 && h(3) === 0x46) ||
    (mime === "image/png" && h(0) === 0x89 && h(1) === 0x50 && h(2) === 0x4e && h(3) === 0x47) ||
    (mime === "image/jpeg" && h(0) === 0xff && h(1) === 0xd8) ||
    (mime === "image/webp" && h(0) === 0x52 && h(1) === 0x49 && h(2) === 0x46 && h(3) === 0x46);
  return ok ? null : "Der Inhalt passt nicht zur Dateiart.";
}

/** Steuer und Netto aus Brutto und Satz (Prozent), auf Cent. */
export function steuerAusBrutto(brutto: number, satz: number): { steuer: number; netto: number } {
  const steuer = Math.round(((brutto * (satz / 100)) / (1 + satz / 100)) * 100) / 100;
  return { steuer, netto: Math.round((brutto - steuer) * 100) / 100 };
}
