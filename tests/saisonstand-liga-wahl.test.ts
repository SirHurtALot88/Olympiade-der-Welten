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

describe("Saisonstand-Kopf: Liga-Reiter statt Auswahlfeld", () => {
  it("kein Auswahlfeld mehr, keine Gesamt-Kachel", () => {
    expect(MODERN).not.toMatch(/<select\s/);
    expect(MODERN).not.toMatch(/id: "gesamt", eyebrow: "Alle 32"/);
    expect(CSS).not.toContain(".ssm-liga-wahl");
  });
  it("je Liga ein Reiter, der die ganze Ansicht über setLiga umstellt", () => {
    expect(MODERN).toMatch(/<BcReiter\s[\s\S]*?aktiv=\{aktiveLiga === r\.id\}/);
    expect(MODERN).toMatch(/onClick=\{\(\) => setLiga\(r\.id\)\}/);
    expect(MODERN).toMatch(/ligaReiter\.map\(\(r\) => \{/);
  });
  it("Vorauswahl kommt aus der Liga des aktiven Teams, nicht aus teams[0]", () => {
    expect(MODERN).toMatch(/liga \?\? \(eigene\?\.leagueTier === "liga2" \? "liga2" : eigene\?\.leagueTier === "liga1" \? "liga1" : "liga1"\)/);
    expect(MODERN).not.toMatch(/teams\[0\]/);
  });
  it("Top-Info im Reiter: eigener Rang und Führender, Erklärung nur als Hover", () => {
    expect(MODERN).toMatch(/Dein Rang \$\{mein\.rank \?\? "–"\}/);
    expect(MODERN).toMatch(/titelAttr=\{`\$\{r\.titel\}: /);
  });
});
