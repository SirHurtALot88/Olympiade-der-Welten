import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Chris, 16.12.: EINE Palette für alle Stufenfarben. Depth Chart, Legende und Listen lesen dieselben fünf Tokens.
const lies = (pfad: string) => readFileSync(join(process.cwd(), pfad), "utf8");
const GLOBAL = lies("app/globals.css");
const TEAM_CSS = lies("app/foundation/team-modern/team-modern.css");
const DEPTH = lies("app/foundation/team-modern/TeamDepthChart.tsx");

describe("Stufenfarben: eine Palette", () => {
  it("globals.css legt die fünf Tokens fest, die sf-Klassen lesen sie", () => {
    expect(GLOBAL).toMatch(/--stufe-blau:\s*#4da3ff/);
    for (const k of ["blau", "gruen", "gelb", "orange", "rot"]) {
      expect(GLOBAL).toContain(`.sf-${k} { --sf-farbe: var(--stufe-${k}); }`);
    }
  });

  it("Depth-Chart-Zellen färben mit den Tokens, auch das Mittelfeld (gelb)", () => {
    for (const [klasse, token] of [["e", "blau"], ["g", "gruen"], ["m", "gelb"], ["s", "orange"], ["r", "rot"]] as const) {
      expect(TEAM_CSS, klasse).toMatch(new RegExp(`\\.tsm-dz\\.${klasse} \\.w b \\{\\s*color: var\\(--stufe-${token}\\);`));
    }
    expect(DEPTH).toContain('z.farbe === "mittel" ? "m"');
  });

  it("Legende und Elite-Ton nutzen die Tokens, keine eigenen Hex-Werte", () => {
    const legende = DEPTH.slice(DEPTH.indexOf('className="tsm-leg"'));
    for (const k of ["blau", "gruen", "gelb", "orange", "rot"]) expect(legende).toContain(`var(--stufe-${k})`);
    expect(legende).not.toMatch(/#e8a255|#e8695c|#7fd8ff/);
    expect(TEAM_CSS).toMatch(/--tsm-elite:\s*var\(--stufe-blau\)/);
  });
});
