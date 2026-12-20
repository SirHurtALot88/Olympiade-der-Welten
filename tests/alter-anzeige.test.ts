import { describe, expect, it } from "vitest";
import { alterHinweis, alterWorteFuer, KEINE_ALTER_WORTE } from "@/lib/alter/alter-anzeige";

const eintrag = (verlauf: "regel" | "fruehbluether" | "fruehabbau" | "spaetzuender" | "dauerlaeufer", abbauStart: number) => ({ verlauf, abbauStart });

describe("Alter-Woerter (A1)", () => {
  it("fremd und nicht voll gescoutet: keine Woerter (Stufe 0, auch bei 99 %)", () => {
    expect(alterWorteFuer(eintrag("dauerlaeufer", 35), 28, false, 0)).toBe(KEINE_ALTER_WORTE);
    expect(alterWorteFuer(eintrag("dauerlaeufer", 35), 28, false, 99)).toBe(KEINE_ALTER_WORTE);
    expect(alterWorteFuer(eintrag("dauerlaeufer", 35), 28, false, null)).toBe(KEINE_ALTER_WORTE);
  });

  it("voll gescoutet (100 %) und eigener Spieler zeigen Woerter, ohne Lebenslauf nie", () => {
    expect(alterWorteFuer(eintrag("regel", 31), 27, false, 100).stufe).toBe(2);
    expect(alterWorteFuer(eintrag("regel", 31), 27, true, 0).stufe).toBe(3);
    expect(alterWorteFuer(null, 27, true, 100)).toBe(KEINE_ALTER_WORTE);
    expect(alterWorteFuer(eintrag("regel", 31), null, true, 100)).toBe(KEINE_ALTER_WORTE);
  });

  it("Verlaufswort folgt dem Verlaufstyp", () => {
    const wort = (v: Parameters<typeof eintrag>[0]) => alterWorteFuer(eintrag(v, 32), 27, true, 100).verlauf?.wort;
    expect(wort("fruehbluether")).toBe("Frühblüher");
    expect(wort("dauerlaeufer")).toBe("Dauerläufer");
    expect(wort("spaetzuender")).toBe("Spätzünder");
    expect(wort("fruehabbau")).toBe("Früher Abbau");
    expect(wort("regel")).toBe("Klassischer Verlauf");
  });

  it("Risikowort: Wachstum, Hochphase, Abbau erwartet, im Abbau, haelt lange", () => {
    const risiko = (v: Parameters<typeof eintrag>[0], abbau: number, alter: number) => alterWorteFuer(eintrag(v, abbau), alter, true, 100).risiko?.wort;
    expect(risiko("regel", 32, 20)).toBe("Wächst noch");
    expect(risiko("spaetzuender", 34, 26)).toBe("Wächst noch");
    expect(risiko("regel", 32, 26)).toBe("Hochphase");
    expect(risiko("regel", 32, 30)).toBe("Abbau erwartet");
    expect(risiko("regel", 31, 31)).toBe("Im Abbau");
    expect(risiko("regel", 36, 28)).toBe("Hält lange");
    expect(risiko("dauerlaeufer", 35, 29)).toBe("Hält lange");
  });

  it("verraet keine Zahl aus dem verdeckten Lebenslauf (Abbaustart) in Wort oder Hover", () => {
    for (const v of ["regel", "fruehbluether", "fruehabbau", "spaetzuender", "dauerlaeufer"] as const) {
      for (let alter = 18; alter <= 39; alter += 1) {
        const w = alterWorteFuer(eintrag(v, 33), alter, true, 100);
        for (const wort of [w.verlauf, w.risiko]) {
          expect(wort?.wort).not.toMatch(/33|\d{2}/);
          // nur die oeffentliche Regel (23/29) darf vorkommen, nie der gezogene Abbaustart
          expect(wort?.hover).not.toMatch(/33|34|35|36|37|38/);
        }
      }
    }
  });

  it("Hinweis am Alter: ohne Wissen nur die Zahl und der Verweis aufs Scouten", () => {
    expect(alterHinweis(27, KEINE_ALTER_WORTE)).toMatch(/^27 Jahre\./);
    expect(alterHinweis(27, alterWorteFuer(eintrag("regel", 31), 27, true, 100))).toBe("27 Jahre · Klassischer Verlauf · Hochphase");
  });
});
