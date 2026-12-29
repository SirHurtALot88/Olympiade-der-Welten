import { describe, expect, it } from "vitest";
import { nameGesperrt, preisPruefen, pruefStandAlt, pruefStandGilt, pruefStandVon, uuidFuer, verknuepfbar } from "./entwuerfe";
import { aktiveGleicherPack, verknuepfbar as verknuepfbarPack } from "./verknuepfen";

const e = { titel: "T", preis: 4.99, menge: 1, zustand: "NM", steuersatz: "19", shopKategorie: null, beschreibung: null, code: "RA03-DE052", name: "N", seltenheit: "Secret Rare", auflage: "1st", ebayBildUrl: null };

describe("Entwürfe", () => {
  it("verlangt Preise auf ,99", () => {
    expect(preisPruefen(4.99)).toBeNull();
    expect(preisPruefen(27.99)).toBeNull();
    expect(preisPruefen(5)).toMatch(/,99/);
    expect(preisPruefen(0)).toMatch(/fehlt/);
  });
  it("Prüfstand ändert sich mit jeder Angabe, die ins Angebot geht", () => {
    const a = pruefStandVon(e);
    expect(pruefStandVon({ ...e })).toBe(a);
    expect(pruefStandVon({ ...e, preis: 5.99 })).toBe(a);
    expect(pruefStandVon({ ...e, menge: 2 })).toBe(a);
    expect(pruefStandVon({ ...e, titel: "U" })).not.toBe(a);
    expect(pruefStandVon({ ...e, steuersatz: "keine" })).not.toBe(a);
  });
  it("alte Prüfsumme (mit Preis/Menge) gilt weiter, solange nichts verändert wurde", () => {
    expect(pruefStandGilt({ ...e, pruefStand: pruefStandAlt(e) })).toBe(true);
    expect(pruefStandGilt({ ...e, pruefStand: pruefStandVon(e) })).toBe(true);
    expect(pruefStandGilt({ ...e, preis: 9.99, pruefStand: pruefStandAlt(e) })).toBe(false);
    expect(pruefStandGilt({ ...e, pruefStand: null })).toBe(false);
  });
  it("UUID ist stabil, 32 Hexzeichen und je Entwurf verschieden", () => {
    expect(uuidFuer("a")).toMatch(/^[0-9a-f]{32}$/);
    expect(uuidFuer("a")).toBe(uuidFuer("a"));
    expect(uuidFuer("a")).not.toBe(uuidFuer("b"));
  });
  it("verknüpft nur mit Artikeln, die bei eBay aktiv sind (Chris 28.12.: inaktive nie verknüpfen)", () => {
    const schonDa = JSON.stringify([
      { id: "aktiv", ebayAktiv: true },
      { id: "inaktiv", ebayAktiv: false },
      { id: "alt" },
    ]);
    expect(verknuepfbar(schonDa, "aktiv")).toBe(true);
    expect(verknuepfbar(schonDa, "inaktiv")).toBe(false);
    expect(verknuepfbar(schonDa, "alt")).toBe(false);
    expect(verknuepfbar(schonDa, "fremd")).toBe(false);
    expect(verknuepfbar(schonDa, null)).toBe(false);
    expect(verknuepfbar(null, "aktiv")).toBe(false);
  });
  it("3er-Pack-Artikel ist für eine Einzelkarte weder „schon da“ noch Verknüpfungsziel (Fall RA03-DE052)", () => {
    const schon = JSON.stringify([{ id: "a1", titel: "3x Yu-Gi-Oh! RA03-DE052 Wiedergeburt Ultra Rare NM", ebayAktiv: true }]);
    expect(aktiveGleicherPack(schon, 1)).toHaveLength(0);
    expect(aktiveGleicherPack(schon, 3)).toHaveLength(1);
    expect(verknuepfbarPack(schon, "a1", 1)).toBe(false);
    expect(verknuepfbarPack(schon, "a1", 3)).toBe(true);
  });
});

describe("Namenssperre", () => {
  const hEn = ["Kein deutscher Name im Katalog (nur „Azamina Moa Regina“): bitte den deutschen Namen vom Foto eintragen."];
  const mk = (name: string, unsicher: string[], hinweise: string[], merkmale: unknown = null) => ({ name, unsicher: JSON.stringify(unsicher), hinweise: JSON.stringify(hinweise), merkmale: merkmale ? JSON.stringify(merkmale) : null });
  it("abweichender Name vom Foto sperrt nicht", () => {
    expect(nameGesperrt(mk("Sternenstaubdrache", ["name"], ["Kein deutscher Name im Katalog (nur „Stardust Dragon“): bitte …"]))).toBe(false);
  });
  it("Name gleich englischem Katalognamen oder leer sperrt", () => {
    expect(nameGesperrt(mk("Azamina Moa Regina", ["name"], hEn))).toBe(true);
    expect(nameGesperrt(mk("", ["name"], hEn))).toBe(true);
  });
  it("Bestätigung hebt die Sperre auf, nur für diesen Namen", () => {
    expect(nameGesperrt(mk("Azamina Moa Regina", ["name"], hEn, { nameBestaetigt: "Azamina Moa Regina" }))).toBe(false);
    expect(nameGesperrt(mk("Azamina Moa Regina", ["name"], hEn, { nameBestaetigt: "Anderer" }))).toBe(true);
  });
  it("ohne „name“ in unsicher nie gesperrt", () => {
    expect(nameGesperrt(mk("Azamina Moa Regina", [], hEn))).toBe(false);
  });
});

describe("aktiveGleicherPack: nur dieselbe Karte sperrt", () => {
  const schonDa = JSON.stringify([
    { id: "1", titel: "Yu-Gi-Oh! LDK2-DES02 Obelisk der Peiniger Ultra Rare NM", ebayAktiv: true },
    { id: "2", titel: "Yu-Gi-Oh! RA03-DE056 Einer für einen Secret Rare NM 1st v2", ebayAktiv: true },
    { id: "3", titel: "Yu-Gi-Oh! RA03-DE056 Einer für einen Ultra Rare NM 1st", ebayAktiv: true },
  ]);
  it("anderer Code oder andere Seltenheit sperrt nicht", () => {
    expect(aktiveGleicherPack(schonDa, 1, { code: "RA05-DE129", seltenheit: "Ultra Rare" })).toHaveLength(0);
    expect(aktiveGleicherPack(schonDa, 1, { code: "RA03-DE056", seltenheit: "Ultimate Rare" })).toHaveLength(0);
  });
  it("echte Dublette (gleicher Code, gleiche Seltenheit, gleiche Packgröße) sperrt", () => {
    expect(aktiveGleicherPack(schonDa, 1, { code: "RA03-DE056", seltenheit: "Ultra Rare" }).map((a) => a.id)).toEqual(["3"]);
  });
});
