import { describe, expect, it } from "vitest";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

// Wächter für den Sound-Grundstock (13.12.): jede Datei hat einen Eintrag in quellen.json mit
// CC0-Lizenz und Freesound-Adresse, jeder Eintrag eine Datei, und jeder Verweis des Ton-Katalogs
// in der Arena-Engine zeigt auf eine vorhandene Datei. Keine Lizenz = keine Datei im Spiel.
const ordner = path.join(process.cwd(), "public", "sound", "grundstock");
const quellen = JSON.parse(readFileSync(path.join(ordner, "quellen.json"), "utf8")) as Record<
  string,
  { urheber?: string; lizenz?: string; url?: string; verwendung?: string }
>;
const eintraege = Object.entries(quellen).filter(([name]) => !name.startsWith("_"));
const dateien = readdirSync(ordner).filter((n) => n.endsWith(".mp3") || n.endsWith(".ogg"));

describe("Sound-Grundstock", () => {
  it("jede Audiodatei hat einen Quellen-Eintrag und umgekehrt", () => {
    expect(eintraege.map(([n]) => n).sort()).toEqual([...dateien].sort());
  });

  it("jeder Eintrag ist CC0 mit Urheber und Freesound-Adresse", () => {
    for (const [name, e] of eintraege) {
      expect(e.lizenz, name).toBe("CC0");
      expect(e.urheber, name).toBeTruthy();
      expect(e.url, name).toMatch(/^https:\/\/freesound\.org\/people\/[^/]+\/sounds\/\d+\/$/);
      expect(e.verwendung, name).toBeTruthy();
    }
  });

  it("Dateien sind nicht leer und der Ordner bleibt klein (unter 3 MB)", () => {
    let summe = 0;
    for (const n of dateien) {
      const g = statSync(path.join(ordner, n)).size;
      expect(g, n).toBeGreaterThan(1000);
      summe += g;
    }
    expect(summe).toBeLessThan(3 * 1024 * 1024);
  });

  it("jeder Verweis G+\"...\" im Ton-Katalog der Engine zeigt auf eine vorhandene Datei", () => {
    const quelle = readFileSync(
      path.join(process.cwd(), "arena-engine", "61-01-kern-boden-kulisse-ton.js"),
      "utf8",
    );
    const verweise = [...quelle.matchAll(/G\+"([a-z0-9_]+\.(?:mp3|ogg))"/g)].map((m) => m[1]);
    expect(verweise.length).toBeGreaterThan(10);
    for (const v of verweise) expect(existsSync(path.join(ordner, v)), v).toBe(true);
  });
});
