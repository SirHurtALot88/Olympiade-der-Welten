import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { berechneBildrate, BILDRATE_TASTE } from "@/app/foundation/battle-arena/ArenaBildrate";
import { ARENA_TASTEN } from "@/app/foundation/battle-arena/ArenaHudErlebnis";

// Bildraten-Anzeige (16.12.): Taste P frei und in der Tastenhilfe, Rechnung stimmt, Anzeige schaltet nur Darstellung.
const lies = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

function gleichmaessig(fps: number, sekunden: number, start = 0): number[] {
  const t: number[] = [];
  for (let x = start; x <= start + sekunden * 1000; x += 1000 / fps) t.push(x);
  return t;
}

describe("Bildraten-Anzeige", () => {
  it("P steht in der Tastenhilfe, genau einmal, und kein Motor-Modul belegt P", () => {
    expect(BILDRATE_TASTE).toBe("p");
    expect(ARENA_TASTEN.filter(([k]) => k === "P")).toHaveLength(1);
    const motor = lies("public/mockups/battle-mode.engine.js");
    expect(motor).not.toMatch(/key===["'][pP]["']/);
    expect(lies("app/foundation/battle-arena/ArenaHudErlebnis.tsx")).not.toMatch(/k === "p"/);
  });
  it("gleichmäßige 60 Bilder/s: alle drei Zahlen etwa 60", () => {
    const t = gleichmaessig(60, 6);
    const w = berechneBildrate(t, t[t.length - 1]!)!;
    expect(w.jetzt).toBeGreaterThan(58);
    expect(w.jetzt).toBeLessThan(62);
    expect(w.mittel).toBeGreaterThan(59);
    expect(w.mittel).toBeLessThan(61);
    expect(w.schlecht).toBeGreaterThan(59);
  });
  it("ein paar Ruckler senken den schlechtesten Wert, kaum den Durchschnitt", () => {
    const t = gleichmaessig(60, 6);
    for (let i = 100; i < t.length; i++) t[i]! += i % 50 === 0 ? 80 : 0; // alle 50 Bilder ein Ruckler (~ 2 %)
    const w = berechneBildrate(t, t[t.length - 1]!)!;
    expect(w.schlecht).toBeLessThan(20);
    expect(w.mittel).toBeGreaterThan(40);
  });
  it("zu wenig Bilder: keine Zahl", () => {
    expect(berechneBildrate([0, 16], 16)).toBeNull();
  });
  it("Standard aus, im Browser gemerkt, Text höchstens zweimal pro Sekunde", () => {
    const k = lies("app/foundation/battle-arena/ArenaBildrate.tsx");
    expect(k).toContain('=== "an"');
    expect(k).toContain("BILDRATE_TAKT_MS = 500");
    expect(k).toContain("if (!an) return null");
  });
});
