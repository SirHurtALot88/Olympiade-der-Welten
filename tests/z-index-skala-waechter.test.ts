import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// @ts-expect-error reines .mjs-Modul ohne Typen
import { ueberschreitungen, zaehleNackteZIndex } from "../scripts/lib/z-index-regeln.mjs";

const WURZEL = path.resolve(__dirname, "..");

/**
 * STAPELSKALA (19.12., Chris: Aufschlüsselung lag HINTER der Nachbarkarte). Alles, was sich überdecken kann, nimmt var(--z-...) aus
 * app/z-skala.css. Nackte Zahlen ab 11 sind nur als Altlast erlaubt (scripts/z-index-altlasten.json, nur abbauen, nie erhöhen).
 */
describe("Stapelskala", () => {
  it("keine Datei hat mehr nackte z-index-Werte ab 11 als in der Altlastenliste", () => {
    const altlasten = JSON.parse(readFileSync(path.join(WURZEL, "scripts/z-index-altlasten.json"), "utf8")) as Record<string, number>;
    const ist = zaehleNackteZIndex(WURZEL) as Record<string, number>;
    expect(ueberschreitungen(ist, altlasten)).toEqual([]);
  });

  it("die Skala definiert die sechs Stufen in aufsteigender Reihenfolge", () => {
    const css = readFileSync(path.join(WURZEL, "app/z-skala.css"), "utf8");
    const wert = (n: string) => Number(new RegExp(`--z-${n}:\\s*(\\d+)`).exec(css)?.[1]);
    const stufen = ["basis", "karte", "hover", "drawer", "dialog", "toast"].map(wert);
    expect(stufen.every(Number.isFinite)).toBe(true);
    expect([...stufen].sort((a, b) => a - b)).toEqual(stufen);
    expect(new Set(stufen).size).toBe(stufen.length);
  });

  it("die Aufschlüsselung der Arena-Vorstellung liegt über allen Karten (var(--z-hover))", () => {
    const css = readFileSync(path.join(WURZEL, "app/foundation/battle-arena/arena-vorstellung.css"), "utf8");
    expect(css).toMatch(/\.aw-pop\{[^}]*z-index:var\(--z-hover\)/);
    expect(css).toMatch(/\.zeile\.pop-an\{z-index:var\(--z-hover\)/);
    expect(css).not.toMatch(/:has\(\.spz\.pop-an\)/); // :has kostet in der Arena Bildrate (docs: arena-bildrate)
  });
});
