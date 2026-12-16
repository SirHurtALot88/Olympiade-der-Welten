import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { ACHSEN_FARBE_HEX } from "@/lib/market/disziplin-reihenfolge";

// Chris, 16.12.: Power immer rot, Speed grün, Mental blau, Social gold, überall derselbe Ton.
const WURZEL = process.cwd();
const GLOBAL = readFileSync(join(WURZEL, "app/globals.css"), "utf8");

function cssDateien(ordner: string, aus: string[] = []): string[] {
  for (const name of readdirSync(join(WURZEL, ordner))) {
    const rel = `${ordner}/${name}`;
    if (statSync(join(WURZEL, rel)).isDirectory()) cssDateien(rel, aus);
    else if (name.endsWith(".css")) aus.push(rel);
  }
  return aus;
}

describe("Bereichsfarben: eine Palette", () => {
  it("die vier Tokens liegen nur in globals.css: Power rot, Speed grün, Mental blau, Social gold", () => {
    expect(GLOBAL).toMatch(/--bereich-pow:\s*#e8695c/);
    expect(GLOBAL).toMatch(/--bereich-spe:\s*#5fcf8f/);
    expect(GLOBAL).toMatch(/--bereich-men:\s*#62a6ec/);
    expect(GLOBAL).toMatch(/--bereich-soc:\s*#f0c35a/);
  });

  it("keine Seiten-CSS legt eine eigene Hex-Farbe für pow/spe/men/soc fest", () => {
    const funde: string[] = [];
    for (const datei of [...cssDateien("app"), ...cssDateien("components")]) {
      const quelle = readFileSync(join(WURZEL, datei), "utf8");
      for (const m of quelle.matchAll(/(--(?:[a-z0-9]+-)*(?:pow|spe|men|soc))\s*:\s*(#[0-9a-fA-F]{3,8})/g)) {
        if (datei === "app/globals.css" && m[1]!.startsWith("--bereich-")) continue;
        funde.push(`${datei}: ${m[1]} ${m[2]}`);
      }
    }
    expect(funde).toEqual([]);
  });

  it("die Hex-Tabelle für Skripte und Canvas hat dieselben Töne", () => {
    expect(ACHSEN_FARBE_HEX).toEqual({ pow: "#e8695c", spe: "#5fcf8f", men: "#62a6ec", soc: "#f0c35a" });
  });
});
