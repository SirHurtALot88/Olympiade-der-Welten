/**
 * Liga-Reiter im Saisonstand-Kopf (18.12., Chris): Reiter Liga 1 / Liga 2 im Stil der Marketing-Leiste statt
 * Auswahlfeld, „Gesamt“ entfällt, Vorauswahl ist die Liga des aktiven Teams. Am Quelltext abgesichert (kein jsdom).
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const lies = (pfad: string) => readFileSync(join(process.cwd(), pfad), "utf8");
const MODERN = lies("app/foundation/season-v2/SeasonStandingsModern.tsx");
const CSS = lies("app/foundation/season-v2/saisonstand-modern.css");

describe("Saisonstand-Kopf: Liga-Umschalter mit Top-Info (eine Reiterzeile)", () => {
  it("kein Auswahlfeld, keine zweite Reiterzeile aus Kacheln, keine Gesamt-Kachel", () => {
    expect(MODERN).not.toMatch(/<select\s/);
    expect(MODERN).not.toMatch(/<BcReiter/);
    expect(MODERN).not.toMatch(/id: "gesamt", eyebrow: "Alle 32"/);
  });
  it("ein Umschalter Liga 1 / Liga 2, gesteuert über aktiveLiga und setLiga", () => {
    expect(MODERN).toMatch(/<BcSeg\s[\s\S]*?ariaLabel="Liga wählen"/);
    expect(MODERN).toMatch(/onWahl=\{\(id\) => setLiga\(id\)\}/);
    expect(MODERN).toMatch(/optionen=\{ligaReiter\.map\(/);
  });
  it("Vorauswahl kommt aus der Liga des aktiven Teams, nicht aus teams[0]", () => {
    expect(MODERN).toMatch(/liga \?\? \(eigene\?\.leagueTier === "liga2" \? "liga2" : eigene\?\.leagueTier === "liga1" \? "liga1" : "liga1"\)/);
    expect(MODERN).not.toMatch(/teams\[0\]/);
  });
  it("die Info daneben zeigt Rang und Punkte, Erklärung nur als Hover", () => {
    expect(MODERN).toMatch(/Dein Rang \$\{mein\.rank \?\? "–"\} · \$\{zahl\(mein\.points\)\} Punkte/);
    expect(MODERN).toMatch(/titel: `\$\{r\.titel\}: /);
  });
  it("Stil für Umschalter und Info ist im Saisonstand-CSS hinterlegt", () => {
    expect(CSS).toContain(".ssm-liga-wahl {");
    expect(CSS).toContain(".ssm-liga-wahl__info {");
  });
});
