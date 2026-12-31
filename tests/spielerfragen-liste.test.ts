import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { BEKANNT, FRAGEN } from "../scripts/pruefe-spielerfragen";

const zeilen = fs.readFileSync("docs/regeln/spielerfragen.md", "utf8").split("\n").map((z) => z.split("|").map((t) => t.trim()));
const liste = zeilen.filter((z) => /^F\d\d$/.test(z[1] ?? ""));

describe("Spielerfragen: Liste und Prüfskript", () => {
  it("höchstens 40 Fragen", () => expect(liste.length).toBeLessThanOrEqual(40));
  it("jede auto-Frage wird geprüft, jede Prüfung steht in der Liste", () => {
    expect(FRAGEN.map((f) => f.id)).toEqual(liste.filter((z) => z[5] === "auto").map((z) => z[1]));
  });
  it("Bekannt-Einträge zeigen auf eine Prüfung", () => {
    const ids = new Set(FRAGEN.map((f) => f.id));
    expect(Object.keys(BEKANNT).filter((id) => !ids.has(id))).toEqual([]);
  });
});
