import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Zeitfahr-Best-of (arena-engine/64-12): Szenenwahl und Lage-Saetze sind reine Funktionen und werden hier aus dem Modul gelesen.
const quelle = fs.readFileSync(path.resolve(__dirname, "../arena-engine/64-12-zeitfahren-bestof.js"), "utf8");
const schnitt = (von: string, bis: string) => quelle.slice(quelle.indexOf(von), quelle.indexOf(bis));
const { fenster, satz, zeile } = new Function(
  [
    schnitt("  const ZF_BO=", "  let zfBo=null"),
    schnitt("  function zfBoFenster", "  // Ein Rennen stumm im Voraus"),
    schnitt("  function zfBoZeile", "  // ---- KARTE NACH DEM SPRUNG"),
    schnitt("  function zfBoSatz", "  function zfBoLage"),
    "return {fenster:zfBoFenster,satz:zfBoSatz,zeile:zfBoZeile};",
  ].join("\n"),
)() as {
  fenster: (m: unknown[], e: unknown[], s: number) => { e: number; von: number; bis: number; teile: { art: string; von: number; bis: number; t?: number }[] }[];
  satz: (r: unknown[]) => string;
  zeile: (art: string, a: string, b: string | null, passiert: boolean) => string;
};

const feld = { start: 1, erster: 100, letzter: 108, besterZiel: 100, feld: true };
const fahrer = (n: string, m: number, x: Partial<{ leer: boolean; muede: boolean; holt: boolean }> = {}) => ({ n, m, leer: false, muede: false, holt: false, ...x });

describe("Zeitfahren Best-of: Szenenwahl", () => {
  const momente = Array.from({ length: 40 }, (_, i) => ({ e: 0, t: 10 + i * 2, art: ["sturz", "angriff", "einbruch", "duell"][i % 4], id: i % 6, duell: null }));
  const aus = fenster(momente, [feld], 1);

  it("zeigt Start und Zieleinlauf, Szenen ueberschneiden sich nicht und bleiben im Budget", () => {
    const teile = aus.flatMap((f) => f.teile);
    expect(teile[0].art).toBe("start");
    expect(teile.at(-1)?.art).toBe("ziel");
    for (let i = 1; i < aus.length; i++) expect(aus[i].von).toBeGreaterThan(aus[i - 1].bis);
    expect(teile.reduce((a, t) => a + t.bis - t.von, 0)).toBeLessThanOrEqual(45);
  });
  it("mischt die Arten statt nur die schwerste zu zeigen", () => {
    expect(new Set(aus.flatMap((f) => f.teile.map((t) => t.art))).size).toBeGreaterThanOrEqual(4);
  });
  it("schneidet keine Szene an: jede gewaehlte liegt ganz in ihrem Fenster", () => {
    for (const f of aus) for (const t of f.teile) expect(t.von >= f.von && t.bis <= f.bis).toBe(true);
  });
});

describe("Zeitfahren Best-of: Saetze", () => {
  it("sagt die Lage in einem Satz", () => {
    expect(satz([fahrer("A", 0, { leer: true }), fahrer("Lys", 1, { muede: true, holt: true }), fahrer("C", 2, { leer: true })])).toBe("Alle vorn sind am Ende, Lys erholt sich zuerst");
    expect(satz([fahrer("A", 0), fahrer("B", 14)])).toBe("A ist vorn allein weg");
    expect(satz([fahrer("A", 0), fahrer("B", 2), fahrer("C", 4)])).toBe("3 Fahrer dicht beisammen, nichts ist entschieden");
  });
  it("nimmt vor der Aktion nichts vorweg", () => {
    expect(zeile("sturz", "A", "B", false)).toBe("A und B Seite an Seite");
    expect(zeile("sturz", "A", "B", true)).toBe("A räumt B ab");
    expect(zeile("einbruch", "A", null, false)).not.toContain("bricht");
  });
});
