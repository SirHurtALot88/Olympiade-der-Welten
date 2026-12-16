import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { baue, figurenMitBild } from "../scripts/baue-pruefkader-mit-bild.mjs";
import { ZEITFAHREN_GAST, ZEITFAHREN_HEIM } from "../scripts/lib/pruefkader.mjs";

/**
 * PRUEFKADER MIT BILD (15.12., Chris): Gegner- und Demo-Kader der Aufnahmen und Abnahme-Pakete duerfen keine kahlen Standardfiguren zeigen.
 * Der Waechter haelt fest: (1) die eingecheckte Datei data/generated/kaderfamilie-mit-bild.json passt zum Bau, (2) jeder Spieler darin hat die volle
 * PixelLab-Figur, (3) die Zeitfahren-Namenslisten der Skripte haben ihre Figur (Tippfehler wie "Abu T" statt "Abu-T" fielen sonst nie auf).
 * Reine Aufnahmedaten, keine Wertung.
 */
const WURZEL = process.cwd();
const mitBild: Set<string> = figurenMitBild();

describe("Pruefkader mit Bild", () => {
  it("die eingecheckte Datei stimmt mit dem Bau ueberein", () => {
    const datei = readFileSync(path.join(WURZEL, "data/generated/kaderfamilie-mit-bild.json"), "utf8");
    expect(datei).toBe(JSON.stringify(baue(), null, 1) + "\n");
  });

  it("jeder Spieler jeder Paarung hat die volle PixelLab-Figur, keine Doppelten je Paarung", () => {
    const j = JSON.parse(readFileSync(path.join(WURZEL, "data/generated/kaderfamilie-mit-bild.json"), "utf8"));
    expect(j.varianten.length).toBeGreaterThanOrEqual(4);
    for (const v of j.varianten) {
      const namen: string[] = [...v.heim, ...v.gast].map((s: { n: string }) => s.n);
      expect(v.heim.length).toBeGreaterThanOrEqual(6);
      expect(v.gast.length).toBeGreaterThanOrEqual(6);
      expect(new Set(namen).size, v.label + ": doppelter Spieler").toBe(namen.length);
      expect(namen.filter((n) => !mitBild.has(n)), v.label + ": Spieler ohne Bild").toEqual([]);
    }
  });

  it("die Zeitfahren-Namen des Helfers haben ihre Figur", () => {
    expect([...ZEITFAHREN_HEIM, ...ZEITFAHREN_GAST].filter((n: string) => !mitBild.has(n))).toEqual([]);
  });

  it("jede testKader-Namensliste in den Aufnahme-Skripten hat ihre Figur", () => {
    const dir = path.join(WURZEL, "scripts");
    const schlecht: string[] = [];
    for (const f of readdirSync(dir).filter((x) => x.endsWith(".mjs"))) {
      const text = readFileSync(path.join(dir, f), "utf8");
      for (const m of text.matchAll(/testKader\(\{[^}]*?(?:heim|gast):\s*\[([^\]]*)\]/g)) {
        for (const n of m[1].matchAll(/"([^"]+)"/g)) if (!mitBild.has(n[1])) schlecht.push(f + ": " + n[1]);
      }
      for (const m of text.matchAll(/(?:heim|gast):\s*\[([^\]]*)\]/g)) {
        if (!/testKader/.test(text)) continue;
        for (const n of m[1].matchAll(/"([^"]+)"/g)) if (!mitBild.has(n[1])) schlecht.push(f + ": " + n[1]);
      }
    }
    expect([...new Set(schlecht)]).toEqual([]);
  });
});
