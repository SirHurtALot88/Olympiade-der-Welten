import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const block = (datei: string, a: string, b: string) => {
  const q = readFileSync(`arena-engine/${datei}`, "utf8");
  return q.slice(q.indexOf(a), q.indexOf(b));
};
type Zeile = { t: number; dauer: number; text: string; sprecher: string };
const { tgPlane } = new Function(
  block("70-06-gespraech-regie.js", "// RG-REIN-ANFANG", "// RG-REIN-ENDE") +
    block("70-07-gespraech-tdm.js", "// TG-REIN-ANFANG", "// TG-REIN-ENDE") +
    "return {tgPlane};",
)() as { tgPlane: (e: unknown) => { zeilen: Zeile[] } };

const namen = ["Ada", "Bo", "Cem", "Dia", "Eli", "Fay"];
const figuren = namen.flatMap((n) => [{ n: `${n} Rot`, seite: 0 }, { n: `${n} Blau`, seite: 1 }]);
// Seite 0 gewinnt: je vier Sekunden eine Ausschaltung, jede vierte fuer Seite 1
const ereignisse = Array.from({ length: 50 }, (_, i) => {
  const sa = i % 4 === 3 ? 1 : 0;
  return { t: 25 + i * 4, art: "aus", a: `${namen[i % 3]} ${sa ? "Blau" : "Rot"}`, b: `${namen[(i + 1) % 6]} ${sa ? "Rot" : "Blau"}`, sa, sb: 1 - sa, liegt: false };
});
const eingabe = {
  drehbuch: { ereignisse, ende: 240, figuren, stand: [38, 12], roh: [38, 12], entscheidung: "zeit" },
  teams: ["Rote Raben", "Blaue Bären"], fakten: [], fehlt: [], bilanz: [null, null], siegPunkte: 3, spielNr: 1, saat: 7,
};

describe("Kommentar-Gespraech TDM", () => {
  const { zeilen } = tgPlane(eingabe);
  it("redet nie durcheinander und wiederholt keinen Satz", () => {
    for (let i = 1; i < zeilen.length; i += 1) expect(zeilen[i]!.t).toBeGreaterThanOrEqual(zeilen[i - 1]!.t + zeilen[i - 1]!.dauer - 0.02);
    expect(new Set(zeilen.map((z) => z.text)).size).toBe(zeilen.length);
    expect(zeilen.every((z) => !/\{\w+\}/.test(z.text))).toBe(true);
  });
  it("ist fuer alle Zuschauer gleich und dreht mit dem naechsten Spiel weiter", () => {
    expect(tgPlane(eingabe).zeilen).toEqual(zeilen);
    expect(tgPlane({ ...eingabe, spielNr: 2 }).zeilen.map((z) => z.text)).not.toEqual(zeilen.map((z) => z.text));
  });
  it("nennt den Sieger erst, wenn das Spiel vorbei ist", () => {
    expect(zeilen.filter((z) => /^(ende_|tschuess)/.test((z as unknown as { art: string }).art)).every((z) => z.t >= 240)).toBe(true);
  });
});
