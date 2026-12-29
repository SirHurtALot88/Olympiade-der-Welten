import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { bewerte, kommando, liesCsv, RECHENPROBE, schreibeZeit } from "../scripts/tempo/zeiten-tabelle.mjs";

let ordner: string;
const pfad = (name: string) => path.join(ordner, name);
const csv = (name: string, zeilen: Array<[string, number]>) => {
  writeFileSync(pfad(name), "zeit;station;sekunden;hinweis\n" + zeilen.map(([s, w]) => `t;${s};${w};`).join("\n") + "\n");
  return pfad(name);
};
beforeEach(() => (ordner = mkdtempSync(path.join(os.tmpdir(), "oly-tempo-"))));
afterEach(() => rmSync(ordner, { recursive: true, force: true }));

describe("Tempo: Zeitentabelle", () => {
  it("Schwelle: mehr als 1,5-mal UND mindestens 3 s mehr", () => {
    expect(bewerte(15, 10).langsamer).toBe(false); // genau 1,5-mal
    expect(bewerte(15.1, 10).langsamer).toBe(true);
    expect(bewerte(3.9, 1).langsamer).toBe(false); // nur 2,9 s mehr
    expect(bewerte(4, 1).langsamer).toBe(true);
  });

  it("Eichung: ein halb so schneller Rechner macht nichts auffällig", () => {
    const soll = pfad("soll.json");
    kommando([csv("alt.csv", [[RECHENPROBE, 2], ["A", 10]]), "--soll-schreiben"], { sollDatei: soll, sage: () => {} });
    const lauf = (name: string, zeilen: Array<[string, number]>) => kommando([csv(name, zeilen)], { sollDatei: soll, sage: () => {} });
    expect(lauf("b.csv", [[RECHENPROBE, 4], ["A", 22]])).toBe(0);
    expect(lauf("c.csv", [[RECHENPROBE, 2], ["A", 22]])).toBe(1);
    const text: string[] = [];
    kommando([csv("d.csv", [["A", 11]])], { sollDatei: soll, sage: (t: string) => text.push(t) });
    expect(text.join("\n")).toContain("Ungeeicht");
  });

  it("fehlende Vergleichswerte: Code 0 mit Hinweis", () => {
    const text: string[] = [];
    const code = kommando([csv("a.csv", [["A", 100]])], { sollDatei: pfad("fehlt.json"), sage: (t: string) => text.push(t) });
    expect(code).toBe(0);
    expect(text.join("\n")).toContain("Noch kein Vergleichswert");
    expect(kommando([pfad("a.csv"), "--gegen", csv("alt.csv", [["B", 1]])], { sage: () => {} })).toBe(0);
  });

  it("Anhängen: Kopfzeile einmal, Meldung sofort", () => {
    const soll = pfad("soll.json");
    writeFileSync(soll, JSON.stringify({ rechenprobeMs: null, stationen: { "A, B": 2 } }));
    const datei = pfad("neu.csv");
    const meldungen: string[] = [];
    const gib = (sekunden: number) => schreibeZeit({ station: "A; B", sekunden, datei, sollDatei: soll, melde: (t: string) => meldungen.push(t) });
    expect(gib(2).langsamer).toBe(false);
    expect(gib(9).langsamer).toBe(true);
    const zeilen = readFileSync(datei, "utf8").trim().split("\n");
    expect(zeilen).toHaveLength(3);
    expect(zeilen[0]).toBe("zeit;station;sekunden;hinweis");
    expect(zeilen[2]).toMatch(/;A, B;9\.0;LANGSAMER$/);
    expect(liesCsv(datei).stationen.get("A, B")).toEqual([2, 9]);
    expect(meldungen).toHaveLength(1);
  });
});
