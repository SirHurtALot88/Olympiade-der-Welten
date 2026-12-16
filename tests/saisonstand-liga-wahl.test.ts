/**
 * Liga-Wahl im Saisonstand-Kopf (16.12., Chris): ein Auswahlfeld Liga 1 / Liga 2 statt drei Kacheln,
 * „Gesamt“ entfällt im Kopf. Vorauswahl ist die Liga des aktiven Teams. Am Quelltext abgesichert (kein jsdom).
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const lies = (pfad: string) => readFileSync(join(process.cwd(), pfad), "utf8");
const MODERN = lies("app/foundation/season-v2/SeasonStandingsModern.tsx");
const CSS = lies("app/foundation/season-v2/saisonstand-modern.css");

describe("Saisonstand-Kopf: Liga-Wahl als Auswahlfeld", () => {
  it("die Kopf-Kacheln enthalten keinen Gesamt-Reiter mehr", () => {
    expect(MODERN).not.toMatch(/id: "gesamt", eyebrow: "Alle 32"/);
    expect(MODERN).not.toMatch(/eyebrow=\{mein \? `\$\{r\.eyebrow\} · Dein Rang/);
  });
  it("ein Auswahlfeld mit Liga 1 und Liga 2, gesteuert über aktiveLiga und setLiga", () => {
    expect(MODERN).toMatch(/<select\s[\s\S]*?value=\{aktiveLiga\}/);
    expect(MODERN).toMatch(/onChange=\{\(e\) => setLiga\(e\.target\.value as LigaAnsicht\)\}/);
    expect(MODERN).toMatch(/\{ligaReiter\.map\(\(r\) => \(\s*<option key=\{r\.id\} value=\{r\.id\}>/);
  });
  it("Vorauswahl kommt aus der Liga des aktiven Teams, nicht aus teams[0]", () => {
    expect(MODERN).toMatch(/liga \?\? \(eigene\?\.leagueTier === "liga2" \? "liga2" : eigene\?\.leagueTier === "liga1" \? "liga1" : "liga1"\)/);
    expect(MODERN).not.toMatch(/teams\[0\]/);
  });
  it("die Info daneben zeigt Rang und Punkte in der gewählten Liga, Erklärung nur als Hover", () => {
    expect(MODERN).toMatch(/Dein Rang \$\{mein\.rank \?\? "–"\} · \$\{zahl\(mein\.points\)\} Punkte/);
    expect(MODERN).toMatch(/title="Liga 1: Spitze\. Liga 2: Aufstieg/);
  });
  it("Stil für Auswahl und Info ist im Saisonstand-CSS hinterlegt", () => {
    expect(CSS).toContain(".ssm-liga-wahl {");
    expect(CSS).toContain(".ssm-liga-wahl__auswahl {");
    expect(CSS).toContain(".ssm-liga-wahl__info {");
  });
});
