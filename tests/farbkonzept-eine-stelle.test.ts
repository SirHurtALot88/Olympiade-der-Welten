import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import {
  ATTRIBUT_GRENZEN_7,
  STUFE7_ART,
  STUFE7_FARBE,
  kaestchenKlasse,
  ligaFeldAusKadern,
  stufe7GrenzenAusFeld,
  stufeFuer,
} from "@/lib/foundation/stufen-farbe";

// Farbkonzept (Chris, 19.12., docs/regeln/farbkonzept.md): sieben Stufen, drei Skalen, EINE Funktion.
const WURZEL = process.cwd();
const gleich100 = Array.from({ length: 100 }, (_, i) => i + 1); // 1..100

describe("stufeFuer: sieben Stufen", () => {
  it("fünf Farben, Halbstufen bei Grün und Orange, Art C (FM-Art)", () => {
    expect(STUFE7_FARBE).toEqual(["blau", "gruen", "gruen", "gelb", "orange", "orange", "rot"]);
    expect(STUFE7_ART).toEqual(["voll", "voll", "rahmen", "zahl", "rahmen", "voll", "voll"]);
  });

  it("relativ auf 100 gleichverteilten Werten: 10 / 10 / 10 / 40 / 10 / 10 / 10 Prozent", () => {
    const zaehl = [0, 0, 0, 0, 0, 0, 0];
    for (const w of gleich100) zaehl[stufeFuer({ wert: w, skala: "liga", feld: gleich100 })!.stufe - 1]!++;
    expect(zaehl).toEqual([10, 10, 10, 40, 10, 10, 10]);
  });

  it("fest (Attribute): 80 / 70 / 60 / 45 / 38 / 30 sind die Untergrenzen", () => {
    expect(ATTRIBUT_GRENZEN_7).toEqual([80, 70, 60, 45, 38, 30]);
    const stufen = [80, 79, 70, 69, 60, 59, 45, 44, 38, 37, 30, 29].map((w) => stufeFuer({ wert: w, skala: "fest" })!.stufe);
    expect(stufen).toEqual([1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7]);
  });

  it("vorgerechnete Grenzen geben dasselbe wie das Zählen im Feld (auch mit Gleichständen)", () => {
    const feld = [...gleich100, 50, 50, 50, 12, 12, 99, 99];
    const grenzen = stufe7GrenzenAusFeld(feld)!;
    for (const w of [1, 12, 13, 25, 30, 50, 51, 70, 71, 85, 99, 100]) {
      expect(stufeFuer({ wert: w, skala: "absolut", grenzen })!.stufe, `Wert ${w}`).toBe(stufeFuer({ wert: w, skala: "absolut", feld })!.stufe);
    }
  });

  it("weniger ist besser: das günstigste Team ist blau (20 Teams: 1-2 blau, 3-6 grün, 7-14 gelb, 15-18 orange, 19-20 rot)", () => {
    const kosten = Array.from({ length: 20 }, (_, i) => 50 + i * 3);
    const farben = kosten.map((k) => stufeFuer({ wert: k, skala: "liga", feld: kosten, wenigerIstBesser: true })!.farbe);
    expect(farben.slice(0, 2)).toEqual(["blau", "blau"]);
    expect(farben.slice(2, 6)).toEqual(["gruen", "gruen", "gruen", "gruen"]);
    expect(farben.slice(6, 14).every((f) => f === "gelb")).toBe(true);
    expect(farben.slice(14, 18).every((f) => f === "orange")).toBe(true);
    expect(farben.slice(18)).toEqual(["rot", "rot"]);
    expect(stufeFuer({ wert: kosten[0]!, skala: "liga", feld: kosten, wenigerIstBesser: true })!.rang).toBe(1);
  });

  it("kein Wert, zu kleines oder spreizungsloses Feld: keine Farbe, nichts erfunden", () => {
    expect(stufeFuer({ wert: null, skala: "fest" })).toBeNull();
    expect(stufeFuer({ wert: 50, skala: "liga", feld: [1, 2, 3, 4] })).toBeNull();
    expect(stufeFuer({ wert: 50, skala: "liga", feld: [50, 50, 50, 50, 50, 50] })).toBeNull();
    expect(stufeFuer({ wert: 50, skala: "absolut" })).toBeNull();
    expect(kaestchenKlasse(null)).toBe("wk-leer");
  });

  it("zwei Vergleichsgruppen: dieselbe Zahl kann absolut Mittelfeld und in der Liga sehr schwach sein", () => {
    const alleSpieler = Array.from({ length: 1000 }, (_, i) => i / 10); // 0..99,9
    const kader = Array.from({ length: 20 }, () => [70, 68, 66, 64, 62, 60, 30, 20]);
    const liga = ligaFeldAusKadern(kader);
    expect(liga.length).toBe(120);
    expect(stufeFuer({ wert: 55, skala: "absolut", feld: alleSpieler })!.farbe).toBe("gelb");
    expect(stufeFuer({ wert: 55, skala: "liga", feld: liga })!.farbe).toBe("rot");
  });
});

function dateien(ordner: string, endung: RegExp, aus: string[] = []): string[] {
  for (const name of readdirSync(join(WURZEL, ordner))) {
    if (name === "node_modules" || name === "mockups") continue;
    const rel = `${ordner}/${name}`;
    if (statSync(join(WURZEL, rel)).isDirectory()) dateien(rel, endung, aus);
    else if (endung.test(name)) aus.push(rel);
  }
  return aus;
}

describe("Wächter Farbkonzept: eine Stelle", () => {
  const GLOBAL = readFileSync(join(WURZEL, "app/globals.css"), "utf8");

  it("die fünf Töne und die Richtungs-Tokens stehen in globals.css", () => {
    expect(GLOBAL).toMatch(/--stufe-blau:\s*#5cd0ff/);
    expect(GLOBAL).toMatch(/--stufe-gelb:\s*#f0dc50/);
    expect(GLOBAL).toMatch(/--stufe-orange:\s*#f79a3e/);
    expect(GLOBAL).toMatch(/--stufe-rot:\s*#ee4540/);
    expect(GLOBAL).toMatch(/--richtung-gut:\s*var\(--stufe-gruen\)/);
    expect(GLOBAL).toMatch(/--richtung-schlecht:\s*var\(--stufe-rot\)/);
  });

  it("kein eigener Hex-Wert der neuen Stufentöne außerhalb von globals.css", () => {
    const funde: string[] = [];
    for (const d of [...dateien("app", /\.(css|tsx?)$/), ...dateien("components", /\.(css|tsx?)$/), ...dateien("lib", /\.(css|tsx?)$/)]) {
      if (d === "app/globals.css") continue;
      const q = readFileSync(join(WURZEL, d), "utf8");
      for (const m of q.matchAll(/#(5cd0ff|f0dc50|f79a3e|ee4540)\b/gi)) funde.push(`${d}: ${m[0]}`);
    }
    expect(funde).toEqual([]);
  });

  it("die Kästchen-Art (voll, Rahmen, Zahl) steht nur in der zentralen Stelle, keine Seite baut ein eigenes wk-Kästchen", () => {
    const erlaubt = new Set(["app/globals.css", "lib/foundation/stufen-farbe.ts", "components/foundation/broadcast/WertKaestchen.tsx", "tests/farbkonzept-eine-stelle.test.ts"]);
    const funde: string[] = [];
    for (const d of [...dateien("app", /\.(css|tsx?)$/), ...dateien("components", /\.(css|tsx?)$/), ...dateien("lib", /\.(css|tsx?)$/)]) {
      if (erlaubt.has(d)) continue;
      const q = readFileSync(join(WURZEL, d), "utf8");
      if (/\bwk-(voll|rahmen|zahl|nebel|balken)\b|STUFE7_ART/.test(q)) funde.push(d);
    }
    expect(funde).toEqual([]);
  });
});
