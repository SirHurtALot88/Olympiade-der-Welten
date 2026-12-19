import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { schreibeXlsx, zeilenAusObjekten } from "../scripts/wirtschafts-modell/xlsx";

function hatOpenpyxl(): boolean {
  try {
    execFileSync("python3", ["-I", "-c", "import openpyxl"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

function lies(datei: string): any {
  const py = `
import json, sys, openpyxl
wb = openpyxl.load_workbook(sys.argv[1])
out = {}
for ws in wb.worksheets:
    out[ws.title] = {
        "zeilen": [[c.value for c in row] for row in ws.iter_rows()],
        "fett": ws["A1"].font.b,
        "frost": ws.freeze_panes,
        "filter": ws.auto_filter.ref,
    }
print(json.dumps(out))
`;
  return JSON.parse(execFileSync("python3", ["-I", "-c", py, datei], { encoding: "utf8" }));
}

describe("wirtschafts-modell/xlsx", () => {
  it.skipIf(!hatOpenpyxl())("schreibt lesbare Datei (Namen, Kopf, Zahl, Sonderzeichen, Spalte AA)", () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), "oly-xlsx-"));
    try {
      const datei = path.join(dir, "t.xlsx");
      const breit = Array.from({ length: 30 }, (_, i) => `k${i}`);
      const breitZeile: Array<string | number> = breit.map((_, i) => i);
      schreibeXlsx(datei, [
        { name: "Liga/Übersicht:1", kopf: ["Name", "Wert"], zeilen: [["A & B <c>", 12.5], ["x\u0001y", true]] },
        { name: "Liga_Übersicht_1", kopf: ["Nur Kopf"], zeilen: [] },
        { name: "Ein sehr langer Blattname über einunddreißig Zeichen", kopf: breit, zeilen: [breitZeile] },
      ]);
      const r = lies(datei);
      const namen = Object.keys(r);
      expect(namen[0]).toBe("Liga_Übersicht_1");
      expect(namen[1]).toBe("Liga_Übersicht_1_2");
      expect(namen[2].length).toBeLessThanOrEqual(31);
      const a = r[namen[0]];
      expect(a.zeilen[0]).toEqual(["Name", "Wert"]);
      expect(a.zeilen[1]).toEqual(["A & B <c>", 12.5]);
      expect(a.zeilen[2][0]).toBe("xy");
      expect(a.zeilen[2][1]).toBe(true);
      expect(a.fett).toBe(true);
      expect(a.frost).toBe("A2");
      expect(a.filter).toBe("A1:B3");
      expect(r[namen[1]].zeilen[0]).toEqual(["Nur Kopf"]);
      const c = r[namen[2]];
      expect(c.zeilen[0][26]).toBe("k26");
      expect(c.zeilen[1][29]).toBe(29);
      expect(c.filter).toBe("A1:AD2");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("zeilenAusObjekten vereinigt Schlüssel", () => {
    const r = zeilenAusObjekten([{ a: 1, b: "x" }, { a: 2, c: { z: 1 } }]);
    expect(r.kopf).toEqual(["a", "b", "c"]);
    expect(r.zeilen[1]).toEqual([2, null, '{"z":1}']);
  });

  it("20.000 Zeilen in unter 2 s", () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), "oly-xlsx-"));
    try {
      const zeilen = Array.from({ length: 20000 }, (_, i) => [i, `Spieler ${i}`, i * 1.5, "Text"]);
      const t0 = Date.now();
      schreibeXlsx(path.join(dir, "g.xlsx"), [{ name: "Gross", kopf: ["a", "b", "c", "d"], zeilen }]);
      expect(Date.now() - t0).toBeLessThan(2000);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
