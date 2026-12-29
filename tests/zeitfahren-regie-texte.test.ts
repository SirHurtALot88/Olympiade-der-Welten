import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Reine Anzeige: Texte und Etikett-Regeln des Zeitfahrens, direkt aus den Engine-Modulen ausgefuehrt.
const lies = (d: string) => readFileSync(path.resolve(__dirname, "../arena-engine/", d), "utf8");
const rf = lies("61-12-zeitfahren-rundfahrt.js");
const teil = (q: string, von: string, bis: string) => q.slice(q.indexOf(von), q.indexOf(bis));
const helfer = teil(rf, "function zfRfVerfolgerText(", "function zfRfR7Regie(");

type L = { pos: number; fertig: number | null; raus?: boolean };
const M = new Function(
  "let zfKoAn=true, rennT=10, zfSupK=null; const zfKoU=new Map();" +
    helfer +
    "return { verfolger: zfRfVerfolgerText, fuehrt: zfRfFuehrtWort, verdraengt: zfEtikVerdraengt, ko: zfKoU, karte: (k) => { zfSupK=k; } };",
)() as {
  verfolger: (u: L, alle: L[], l: number) => string;
  fuehrt: (u: L, alle: L[]) => string;
  verdraengt: (u: unknown) => boolean;
  ko: Map<unknown, { rest: number; art: string }>;
  karte: (k: unknown) => void;
};
const lauf = (pos: number, fertig: number | null = null): L => ({ pos, fertig });

describe("Zeitfahren: Verfolger-Satz", () => {
  const u = lauf(0.5);
  it("sagt „allein“ nur mit Luft nach vorn und hinten (je 8 m)", () => {
    expect(M.verfolger(u, [u, lauf(0.52), lauf(0.48)], 1000)).toBe(" jagt allein hinterher");
    expect(M.verfolger(u, [u, lauf(0.505), lauf(0.48)], 1000)).toBe(" jagt hinterher");
    expect(M.verfolger(u, [u, lauf(0.52), lauf(0.495)], 1000)).toBe(" führt die Verfolger");
  });
});

describe("Zeitfahren: Etikett FÜHRT", () => {
  it("nur für Platz 1 des Rennens", () => {
    const u = lauf(0.5);
    expect(M.fuehrt(u, [u, lauf(0.4)])).toBe("FÜHRT");
    expect(M.fuehrt(u, [u, lauf(0.6)])).toBe("FÜHRT DIE VERFOLGER");
    expect(M.fuehrt(u, [u, lauf(1, 80)])).toBe("FÜHRT DIE VERFOLGER");
  });
});

describe("Zeitfahren: höchstens ein Etikett je Läufer", () => {
  it("Anschieben verdrängt das alte Etikett beider Beteiligter", () => {
    const a = {}, b = {}, c = {};
    expect(M.verdraengt(a)).toBe(false);
    M.karte({ a, b, eintrag: null, warteBis: 11 });
    expect([M.verdraengt(a), M.verdraengt(b), M.verdraengt(c)]).toEqual([true, true, false]);
    M.karte(null);
    M.ko.set(c, { rest: 1, art: "geschoben" });
    expect(M.verdraengt(c)).toBe(true);
  });
});

describe("Zeitfahren: Ruf passt zur Handlung", () => {
  const sw = lies("64-11-zeitfahren-schwaeche.js");
  const S = new Function(
    teil(sw, "const ZF_SW=", "const zfSwRn=") + teil(sw, "function zfSwRufArt(", "// Aus zfBzMelde (61-12)") + "return { art: zfSwRufArt, spruch: ZF_SW_SPRUCH };",
  )() as { art: (art: string, w: number) => string; spruch: Record<string, Record<string, string[]>> };
  it("wer hilft, verweigert nicht, auch unter Rivalen", () => {
    for (const handlung of ["anschieben", "hilfe"])
      for (const w of [-80, 80]) for (const zeile of Object.values(S.spruch[S.art(handlung, w)]).flat()) expect(zeile).not.toMatch(/Vergiss es|Nicht mit mir|Zu langsam|Aus dem Weg|Heute nicht/);
    expect(S.art("anschieben", -80)).toBe("schubRivale");
    expect(S.art("abloesung", -80)).toBe("rivale");
  });
});

describe("Zeitfahren: Sieger-Banner", () => {
  const siegerStandText = new Function(
    teil(lies("71-08-ui-kader-endstand-alternativ.js"), "function siegerStandText(", "function siegerBannerText(") + "return siegerStandText;",
  )() as (sieger: number | null, t: string) => string;
  it("nennt die Zahl des Siegers zuerst", () => {
    expect(siegerStandText(1, "25,1 : 29,9 Punkte")).toBe("29,9 : 25,1 Punkte");
    expect(siegerStandText(0, "29,9 : 25,1 Punkte")).toBe("29,9 : 25,1 Punkte");
    expect(siegerStandText(null, "3 : 3")).toBe("3 : 3");
  });
});
