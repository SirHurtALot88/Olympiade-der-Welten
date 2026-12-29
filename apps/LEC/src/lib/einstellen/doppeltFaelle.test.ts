import { describe, expect, it } from "vitest";
import { findeAktiveDoppelte } from "./doppelt";

const L = (itemId: string, title: string) => ({ itemId, title }) as never;

describe("Doppelt-Sperre: echte Fälle vom 29.12.", () => {
  it("RA05-DE128 Slifer: aktiv sind nur andere Drucke (MVP1-DESV6, LDK2-DES01), keine Sperre", () => {
    const l = [L("1", "Yu-Gi-Oh! MVP1-DESV6 Slifer der Himmelsdrache Ultra Rare NM 1st Ed"), L("2", "Yu-Gi-Oh! LDK2-DES01 Slifer der Himmelsdrache Ultra Rare NM")];
    expect(findeAktiveDoppelte(l, { code: "RA05-DE128", name: "Slifer der Himmelsdrache", seltenheit: "Ultra Rare", pack: 1 })).toEqual([]);
  });
  it("RA05-DE129 Obelisk: nur LDK2-DES02 aktiv, keine Sperre", () => {
    expect(findeAktiveDoppelte([L("1", "Yu-Gi-Oh! LDK2-DES02 Obelisk der Peiniger Ultra Rare NM")], { code: "RA05-DE129", name: "Obelisk der Peiniger", seltenheit: "Ultra Rare", pack: 1 })).toEqual([]);
  });
  it("RA05-DE084 Dunkles Magier Mädchen: nur YGLD-DEB03 aktiv, keine Sperre", () => {
    expect(findeAktiveDoppelte([L("1", "Yu-Gi-Oh! YGLD-DEB03 Dunkles Magier Mädchen Ultra Rare NM")], { code: "RA05-DE084", name: "Dunkles Magier Mädchen", seltenheit: "Ultra Rare", pack: 1 })).toEqual([]);
  });
  it("echte Dublette (gleicher Code, gleiche Seltenheit, Einzelkarte) sperrt weiter", () => {
    const t = findeAktiveDoppelte([L("9", "Yu-Gi-Oh! RA05-DE129 Obelisk der Peiniger Ultra Rare NM 1st")], { code: "RA05-DE129", name: "Obelisk der Peiniger", seltenheit: "Ultra Rare", pack: 1 });
    expect(t).toHaveLength(1);
    expect(t[0].grund).toBe("code");
  });
  it("gleicher Code, andere Seltenheit oder anderes Pack sperrt nicht", () => {
    const e = { code: "RA03-DE056", name: "Einer für einen", seltenheit: "Ultimate Rare", pack: 1 };
    expect(findeAktiveDoppelte([L("1", "Yu-Gi-Oh! RA03-DE056 Einer für einen Secret Rare NM 1st v2")], e)).toEqual([]);
    expect(findeAktiveDoppelte([L("2", "3x Yu-Gi-Oh! RA03-DE056 Einer für einen Ultimate Rare NM 1st")], e)).toEqual([]);
  });
});
