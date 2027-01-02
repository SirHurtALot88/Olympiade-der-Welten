/**
 * Liga-Reiter im Saisonstand-Kopf (18.12., Chris): Reiter Liga 1 / Liga 2 im Stil der Marketing-Leiste statt
 * Auswahlfeld, „Gesamt“ entfällt, Vorauswahl ist die Liga des aktiven Teams. Am Quelltext abgesichert (kein jsdom).
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const lies = (pfad: string) => readFileSync(join(process.cwd(), pfad), "utf8");
const MODERN = lies("app/foundation/season-v2/SeasonStandingsModern.tsx");
const KACHELN = lies("app/foundation/season-v2/saisonstand/Kacheln.tsx");

describe("Saisonstand-Kopf: Liga-Umschalter mit Top-Info (eine Reiterzeile)", () => {
  it("kein Auswahlfeld, genau eine Reiter-Zeile im Kopf, keine Gesamt-Kachel", () => {
    expect(MODERN).not.toMatch(/<select\s/);
    expect(MODERN.match(/<BcReiterZeile/g)?.length).toBe(1);
    expect(MODERN).not.toContain('className="bl-kopf"');
    expect(MODERN).not.toMatch(/id: "gesamt", eyebrow: "Alle 32"/);
  });
  it("ein Umschalter Liga 1 / Liga 2, gesteuert über aktiveLiga und setLiga", () => {
    expect(MODERN).toContain('data-testid="ssm-liga-wahl"');
    expect(MODERN).toContain('role="group" aria-label="Liga wählen"');
    expect(MODERN).toContain("ligaReiter.map((r) => (");
    expect(MODERN).toContain("setLiga(r.id)");
  });
  it("Vorauswahl kommt aus der Liga des aktiven Teams, nicht aus teams[0]", () => {
    expect(MODERN).toMatch(/liga \?\? \(eigene\?\.leagueTier === "liga2" \? "liga2" : eigene\?\.leagueTier === "liga1" \? "liga1" : "liga1"\)/);
    expect(MODERN).not.toMatch(/teams\[0\]/);
  });
  it("Rang und Punkte des eigenen Teams stehen am Reiter Tabelle, aus deiner Liga", () => {
    expect(MODERN).toContain("const eigenesKachel = useMemo(");
    expect(MODERN).toContain('eigene.leagueTier === "liga2" ? 2 : 1');
    expect(KACHELN).toMatch(/function eigenerWert/);
  });
});
